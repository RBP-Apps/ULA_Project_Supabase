import { NextResponse } from 'next/server'
import { dbDelete, dbInsert, dbRpc, dbSelect, dbSelectAll, dbUpsert } from '@/lib/server/supabase'
import {
  canReadCollection,
  getAuthenticatedUser,
} from '@/lib/server/auth'
import { ALLOWED_KW, bpNumberError, sameDistrict, stageOrderError, surveyGate } from '@/lib/ula/workflow-core'
import type { Beneficiary } from '@/lib/ula/types'
import { withPrivateFileLinks } from '@/lib/server/transforms'
import { isManualEntry } from '@/lib/permissions'
import { NEEDS_MIGRATION, NEEDS_MIGRATION_2, applyRules } from '@/lib/server/rules'
import { stockDateError } from '@/lib/ula/rules'
import { hasForeignFile, signFileLinks, stripFileSignatures } from '@/lib/server/file-links'
import { authoriseWrite, scopeForUser, writableColumns } from '@/lib/server/access'
import {
  ALLOWED_COLLECTIONS,
  TABLE_MAP,
  camelToSnake,
  fromDatabaseRecord,
  toDatabaseRecord,
} from '@/lib/server/transforms'

/** Changed only through /api/stock, where every step is one database transaction. */
const READ_ONLY = new Set(['stockTransfers', 'stockReturns', 'stockCounts', 'stockMinLevels'])

const SERIAL_COLLECTIONS = new Set([
  'contracts',
  'lots',
  'beneficiaries',
  'workOrders',
  'purchaseOrders',
  'dispatches',
  'dockets',
  'payments',
  'ipBills',
  'cmcVisits',
  'tickets',
  'cmcBills',
  'ips',
  'warehouses',
])

function normalizeRowForDb(collection: string, record: Record<string, any>): Record<string, any> {
  const dbRecord = toDatabaseRecord(record)
  // Let database sequences generate permanent reference/serial values when blank.
  if (collection === 'beneficiaries' && !dbRecord.reference_no) delete dbRecord.reference_no
  if (SERIAL_COLLECTIONS.has(collection) && !dbRecord.serial_no) delete dbRecord.serial_no
  if (collection === 'items') {
    if (!dbRecord.code && record.id) dbRecord.code = record.id
    delete dbRecord.id
  }
  if (collection === 'purchaseOrders' && !dbRecord.raised_at) {
    dbRecord.raised_at = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10) // date in India
  }
  if (collection === 'stockMoves' && !dbRecord.ref_id && isManualEntry(String(dbRecord.ref_type))) {
    dbRecord.ref_id = dbRecord.ref_type === 'Opening' ? 'OPENING' : 'ADJUSTMENT'
  }
  return dbRecord
}

function normalizeRowFromDb(collection: string, row: Record<string, any>): Record<string, any> {
  const rec = fromDatabaseRecord<Record<string, any>>(row)
  if (collection === 'items' && rec.code && !rec.id) rec.id = rec.code
  return rec
}

/** Field logins see only their own sites, so another site's consumer is not named to them. */
const hidesOwner = (role?: string) => role === 'IP (Installation Partner)' || role === 'Godown Incharge'

/** Rules every save must pass, whichever screen or tool sent it. Returns the reason, or null. */
async function validateRows(collection: string, rows: Record<string, any>[], stored: Map<string, any>, hideOwner: boolean): Promise<string | null> {
  if (collection !== 'beneficiaries') return null

  for (const r of rows) {
    const status = r.survey?.status
    const before = stored.get(String(r.id))
    if ((status === 'Submitted' || status === 'Accepted') && before?.survey?.status !== status) {
      const missing = surveyGate(normalizeRowFromDb('beneficiaries', r) as Beneficiary)
      if (missing.length) return `The survey of ${r.name || r.app_no} is incomplete: ${missing.join(', ')}.`
    }
    const early = stageOrderError(before ? (normalizeRowFromDb('beneficiaries', before) as Beneficiary) : undefined, normalizeRowFromDb('beneficiaries', r) as Beneficiary)
    if (early) return `${r.name || r.app_no}: ${early}`
  }

  const lots = await dbSelect<any[]>('lots', { select: 'id,lot_no,district' })
  const others = await dbSelectAll('beneficiaries')
  if (lots.error || others.error) return lots.error || others.error
  const lotById = new Map((lots.data || []).map((l) => [String(l.id), l]))
  const incomingIds = new Set(rows.map((r) => String(r.id)))
  const bpOwner = new Map<string, string>()
  const serialOwner = new Map<string, string>()
  const shown = (owner?: string) => (hideOwner ? 'another site' : owner)
  const label = (r: any) => `${r.name || 'site'} (${r.app_no || r.id})`
  const serials = (r: any): string[] => [...(r.module_serials || []), r.inverter_serial].map((x) => String(x || '').trim().toUpperCase()).filter(Boolean)
  for (const o of others.data || []) {
    if (incomingIds.has(String(o.id))) continue
    if (o.consumer_no) bpOwner.set(String(o.consumer_no).trim().toUpperCase(), label(o))
    for (const x of serials(o)) serialOwner.set(x, label(o))
  }

  for (const r of rows) {
    const before = stored.get(String(r.id))
    const bp = String(r.consumer_no || '').trim()
    // Old records with wrong values stay editable; a new or changed value must be right
    if (!before || bp !== String(before.consumer_no || '').trim()) {
      const bad = bpNumberError(bp)
      if (bad) return `${label(r)}: ${bad}`
      const owner = bpOwner.get(bp.toUpperCase())
      if (owner) return `Duplicate consumer (BP) number "${bp}" already exists on ${shown(owner)}.`
    }
    if (bp) bpOwner.set(bp.toUpperCase(), label(r))
    if ((!before || Number(r.sanctioned_kw) !== Number(before.sanctioned_kw)) && !ALLOWED_KW.includes(Number(r.sanctioned_kw))) {
      return `${label(r)}: only ${ALLOWED_KW.join(' kW and ')} kW systems are allowed in this project.`
    }
    const lot = lotById.get(String(r.lot_id))
    if (lot && (!before || r.district !== before.district || r.lot_id !== before.lot_id) && !sameDistrict(r.district, lot.district)) {
      return `${label(r)}: district "${r.district}" is not the district of lot ${lot.lot_no} (${lot.district}).`
    }
    const old = new Set(before ? serials(before) : [])
    const own = serials(r)
    for (const x of own) {
      if (!old.has(x) && serialOwner.has(x)) return `Duplicate serial "${x}" is already registered on ${shown(serialOwner.get(x))}. Module and inverter serials cannot repeat.`
      serialOwner.set(x, label(r))
    }
    if (new Set(own).size !== own.length && own.some((x) => !old.has(x))) return `${label(r)}: the same serial is entered twice.`
  }
  return null
}

export async function GET(
  req: Request,
  context: { params: Promise<{ collection: string }> }
) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { collection } = await context.params
  if (!ALLOWED_COLLECTIONS.has(collection) || collection === 'settings') {
    return NextResponse.json({ error: `Unknown collection: ${collection}` }, { status: 404 })
  }

  const url = new URL(req.url)
  const limitParam = url.searchParams.get('limit')
  const offsetParam = url.searchParams.get('offset')
  const limit = limitParam ? Math.min(Math.max(Number(limitParam), 1), 1000) : undefined
  const offset = offsetParam ? Math.max(Number(offsetParam), 0) : undefined

  const table = TABLE_MAP[collection]
  const res = await dbSelect<any[]>(table, {
    limit,
    offset,
    order:
      collection === 'activity'
        ? 'at.desc'
        : SERIAL_COLLECTIONS.has(collection)
        ? 'created_at.desc'
        : undefined,
    count: true,
  })
  if (res.error) {
    return NextResponse.json({ error: res.error }, { status: res.status || 503 })
  }

  const rows = (res.data || []).map((row) => normalizeRowFromDb(collection, row))
  const all: Record<string, any[]> = {}
  const related = user.isAdmin ? [] : collection === 'lots' ? ['beneficiaries', 'workOrders'] : collection === 'beneficiaries' ? ['dispatches'] : []
  for (const c of related) {
    const r = await dbSelectAll(TABLE_MAP[c])
    if (r.error) return NextResponse.json({ error: r.error }, { status: 503 })
    all[c] = (r.data || []).map((row) => normalizeRowFromDb(c, row))
  }
  const scoped = signFileLinks(user, scopeForUser(user, collection, rows, (c) => canReadCollection(user, c), all))
  return NextResponse.json({
    data: scoped,
    count: user.isAdmin ? res.count ?? scoped.length : scoped.length,
    syncedAt: new Date().toISOString(),
  })
}

export async function POST(
  req: Request,
  context: { params: Promise<{ collection: string }> }
) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { collection } = await context.params
  if (!ALLOWED_COLLECTIONS.has(collection) || collection === 'settings') {
    return NextResponse.json({ error: `Unknown collection: ${collection}` }, { status: 404 })
  }

  // Account roles are changed only through /api/users, which protects administrator accounts
  if (READ_ONLY.has(collection) || collection === 'roles' || (collection !== 'activity' && !writableColumns(user, collection))) {
    return NextResponse.json(
      { error: `Permission denied: you are not authorized to modify ${collection}.` },
      { status: 403 }
    )
  }

  const body = await req.json().catch(() => null)
  const isBatch = Array.isArray(body?.records)
  const rawRecords: Record<string, any>[] = isBatch
    ? body.records
    : body?.record
    ? [body.record]
    : body && typeof body === 'object' && !Array.isArray(body)
    ? [body]
    : []

  if (rawRecords.length === 0) {
    return NextResponse.json({ error: 'No record data provided.' }, { status: 400 })
  }

  const table = TABLE_MAP[collection]

  // The log is written by the server under the signed-in name, and entries are never overwritten
  if (collection === 'activity') {
    const entries = rawRecords.map((r) => ({
      id: String(r.id || ''),
      at: new Date().toISOString(),
      by_user: user.name,
      entity: String(r.entity || ''),
      entity_id: String(r.entityId || ''),
      action: String(r.action || ''),
    }))
    const ins = await dbInsert<any[]>(table, entries)
    if (ins.error) return NextResponse.json({ error: ins.error }, { status: ins.status || 500 })
    const saved = (ins.data || []).map((row) => normalizeRowFromDb(collection, row))
    return NextResponse.json({ data: isBatch ? saved : saved[0] })
  }

  // Server-side uniqueness validation for contract Package Code / Tender Ref
  if (collection === 'contracts') {
    const incomingWithCode = rawRecords.filter((r) => String(r.packageCode || '').trim())
    if (incomingWithCode.length > 0) {
      const existingRes = await dbSelect<any[]>('contracts', {
        select: 'id,package_code,contract_name,serial_no',
      })
      if (!existingRes.error && Array.isArray(existingRes.data)) {
        const owners = new Map<string, { id: string; label: string }>()
        for (const row of existingRes.data) {
          const code = String(row.package_code || '').trim().toUpperCase()
          if (code) {
            owners.set(code, {
              id: String(row.id),
              label: `${row.contract_name || row.package_code} (${row.serial_no || row.id})`,
            })
          }
        }
        const batchCodes = new Map<string, string>()
        for (const rec of incomingWithCode) {
          const recId = String(rec.id || '')
          const rawCode = String(rec.packageCode || '').trim()
          const code = rawCode.toUpperCase()
          const owner = owners.get(code)
          if (owner && owner.id !== recId) {
            return NextResponse.json(
              { error: `Duplicate Package Code "${rawCode}" already exists on ${owner.label}. Each contract package must have a unique Package Code.` },
              { status: 409 }
            )
          }
          if (batchCodes.has(code) && batchCodes.get(code) !== recId) {
            return NextResponse.json(
              { error: `Duplicate Package Code "${rawCode}" found in this batch. Each contract package must have a unique Package Code.` },
              { status: 409 }
            )
          }
          batchCodes.set(code, recId)
        }
      }
    }
  }

  // Server-side uniqueness validation for beneficiary PM Surya Ghar Application No., Data Logger ID & M2M SIM Number
  // + Locked beneficiary list protection (Sec-1 cl. 2.4)
  if (collection === 'beneficiaries') {
    const [existingRes, lotsRes] = await Promise.all([
      dbSelect<any[]>('beneficiaries', {
        select: 'id,lot_id,name,app_no,mobile,consumer_no,sanctioned_kw,address,installation',
      }),
      dbSelect<any[]>('lots', { select: 'id,lot_no,list_locked' }),
    ])

    const lockedLots = new Map<string, string>()
    if (!lotsRes.error && Array.isArray(lotsRes.data)) {
      for (const l of lotsRes.data) {
        if (l.list_locked) lockedLots.set(String(l.id), String(l.lot_no || l.id))
      }
    }

    const existingById = new Map<string, any>()
    const appNoOwners = new Map<string, { id: string; label: string; lotId: string }>()
    const ownLogger = new Map<string, string>()
    const ownSim = new Map<string, string>()
    const loggerOwners = new Map<string, { id: string; label: string }>()
    const simOwners = new Map<string, { id: string; label: string }>()

    if (!existingRes.error && Array.isArray(existingRes.data)) {
      for (const row of existingRes.data) {
        const rid = String(row.id)
        existingById.set(rid, row)
        const label = `${row.name || 'Beneficiary'} (${row.app_no || row.id})`
        const appNorm = String(row.app_no || '').trim().toLowerCase()
        if (appNorm) appNoOwners.set(appNorm, { id: rid, label, lotId: String(row.lot_id || '') })
        const lid = String(row.installation?.loggerId || '').trim().toUpperCase()
        const sno = String(row.installation?.simNo || '').trim().toUpperCase()
        if (lid) {
          ownLogger.set(rid, lid)
          loggerOwners.set(lid, { id: rid, label })
        }
        if (sno) {
          ownSim.set(rid, sno)
          simOwners.set(sno, { id: rid, label })
        }
      }
    }

    const batchAppNos = new Map<string, string>()
    const batchLoggers = new Map<string, string>()
    const batchSims = new Map<string, string>()

    for (const rec of rawRecords) {
      const recId = String(rec.id || '')
      const lotId = String(rec.lotId || '')
      const prevRow = existingById.get(recId)
      const lockedLotNo = lockedLots.get(lotId)

      // Block unauthorized additions or identity edits on a locked lot (Sec-1 cl. 2.4)
      if (lockedLotNo && !user.isAdmin) {
        if (!prevRow) {
          return NextResponse.json(
            {
              error: `Beneficiary list for lot "${lockedLotNo}" is locked (Sec-1 cl. 2.4). Submit a Correction Request for Director / Project Head approval.`,
            },
            { status: 403 }
          )
        }
        const identityChanged =
          String(rec.appNo || '').trim() !== String(prevRow.app_no || '').trim() ||
          String(rec.name || '').trim() !== String(prevRow.name || '').trim() ||
          String(rec.mobile || '').trim() !== String(prevRow.mobile || '').trim() ||
          String(rec.consumerNo || '').trim() !== String(prevRow.consumer_no || '').trim() ||
          Number(rec.sanctionedKw || 0) !== Number(prevRow.sanctioned_kw || 0) ||
          String(rec.address || '').trim() !== String(prevRow.address || '').trim()
        if (identityChanged) {
          return NextResponse.json(
            {
              error: `Identity fields of lot "${lockedLotNo}" are locked (Sec-1 cl. 2.4). Submit a Correction Request for Director / Project Head approval.`,
            },
            { status: 403 }
          )
        }
      }

      // Case-insensitive PM Surya Ghar Application Number uniqueness across ALL lots
      const rawAppNo = String(rec.appNo || '').trim()
      const normAppNo = rawAppNo.toLowerCase()
      if (normAppNo) {
        const owner = appNoOwners.get(normAppNo)
        if (owner && owner.id !== recId) {
          return NextResponse.json(
            {
              error: `Duplicate PM Surya Ghar Application Number "${rawAppNo}" already exists on ${hidesOwner(user.ulaRole) ? 'another site' : owner.label}. Application numbers must be unique across all lots.`,
            },
            { status: 409 }
          )
        }
        if (batchAppNos.has(normAppNo) && batchAppNos.get(normAppNo) !== recId) {
          return NextResponse.json(
            {
              error: `Duplicate PM Surya Ghar Application Number "${rawAppNo}" found in this import batch.`,
            },
            { status: 409 }
          )
        }
        batchAppNos.set(normAppNo, recId)
      }

      // Data Logger ID & M2M SIM uniqueness (only when newly entered or changed)
      const lidRaw = String(rec.installation?.loggerId || '').trim()
      const snoRaw = String(rec.installation?.simNo || '').trim()
      const lid = lidRaw.toUpperCase()
      const sno = snoRaw.toUpperCase()

      const loggerChanged = lid && ownLogger.get(recId) !== lid
      if (loggerChanged) {
        const owner = loggerOwners.get(lid)
        if (owner && owner.id !== recId) {
          return NextResponse.json(
            { error: `Duplicate Data Logger ID "${lidRaw}" is already registered on ${hidesOwner(user.ulaRole) ? 'another site' : owner.label}. Each site must have a unique Data Logger ID.` },
            { status: 409 }
          )
        }
        if (batchLoggers.has(lid) && batchLoggers.get(lid) !== recId) {
          return NextResponse.json(
            { error: `Duplicate Data Logger ID "${lidRaw}" found in this batch. Each site must have a unique Data Logger ID.` },
            { status: 409 }
          )
        }
        batchLoggers.set(lid, recId)
      }

      const simChanged = sno && ownSim.get(recId) !== sno
      if (simChanged) {
        const owner = simOwners.get(sno)
        if (owner && owner.id !== recId) {
          return NextResponse.json(
            { error: `Duplicate M2M SIM number "${snoRaw}" is already registered on ${hidesOwner(user.ulaRole) ? 'another site' : owner.label}. Each site must have a unique M2M SIM number.` },
            { status: 409 }
          )
        }
        if (batchSims.has(sno) && batchSims.get(sno) !== recId) {
          return NextResponse.json(
            { error: `Duplicate M2M SIM number "${snoRaw}" found in this batch. Each site must have a unique M2M SIM number.` },
            { status: 409 }
          )
        }
        batchSims.set(sno, recId)
      }
    }
  }

  const keyCol = collection === 'items' ? 'code' : 'id'
  const candidates = rawRecords.map((r) => normalizeRowForDb(collection, stripFileSignatures(r)))
  const keys = candidates.map((r) => String(r[keyCol] || '')).filter(Boolean)
  const stored = new Map<string, any>()
  for (let i = 0; i < keys.length; i += 100) {
    const list = keys.slice(i, i + 100).map((k) => `"${k.replace(/["\\]/g, '\\$&')}"`).join(',')
    const cur = await dbSelect<any[]>(table, { query: `${keyCol}=in.(${encodeURIComponent(list)})` })
    if (cur.error) return NextResponse.json({ error: cur.error }, { status: cur.status || 503 })
    for (const row of cur.data || []) stored.set(String(row[keyCol]), withPrivateFileLinks(row))
  }
  if (rawRecords.some((r, i) => hasForeignFile(user, r, stored.get(String(candidates[i][keyCol] || ''))))) {
    return NextResponse.json({ error: 'Permission denied: an attached file was uploaded by another user. Upload the file again.' }, { status: 403 })
  }
  const dbRows: Record<string, any>[] = []
  const repeated: Record<string, any>[] = []
  const edits: Record<string, any>[] = []
  for (const rec of candidates) {
    const checked = authoriseWrite(user, collection, rec, stored.get(String(rec[keyCol] || '')))
    if (checked.error || !checked.row) return NextResponse.json({ error: checked.error }, { status: 403 })
    const posted = collection === 'stockMoves' ? stored.get(String(rec.id || '')) : undefined
    if (posted) {
      // The same entry posted again (a retry) is kept once. A different one is an edit of that entry.
      const next = checked.row
      const changed = ['item_code', 'warehouse_id', 'ref_type'].some((k) => posted[k] !== next[k]) || Number(posted.qty) !== Number(next.qty)
      if (changed) {
        const manual = isManualEntry(posted.ref_type) && isManualEntry(String(next.ref_type))
        if (!manual && (posted.ref_id !== next.ref_id || ['item_code', 'warehouse_id', 'ref_type'].some((k) => posted[k] !== next[k]))) {
          return NextResponse.json({ error: `This stock entry is already recorded for ${posted.item_code}. Delete it on the Stock page and enter it again.` }, { status: 409 })
        }
        const badDate = manual && String(next.date || '').slice(0, 10) !== String(posted.date || '').slice(0, 10) ? stockDateError(String(next.date || '')) : null
        if (badDate) return NextResponse.json({ error: badDate }, { status: 422 })
        edits.push({ id: posted.id, by: user.name, wasQty: Number(posted.qty), qty: next.qty, remarks: next.remarks ?? '', ...(manual ? { date: next.date, itemCode: next.item_code, warehouseId: next.warehouse_id, refType: next.ref_type } : {}) })
        continue
      }
      repeated.push(posted)
      continue
    }
    dbRows.push(checked.row)
  }
  const invalid = await validateRows(collection, dbRows, stored, hidesOwner(user.ulaRole))
  if (invalid) return NextResponse.json({ error: invalid }, { status: 422 })
  const refused = await applyRules(collection, dbRows, stored, { id: user.id, name: user.name }, keyCol)
  if (refused) return NextResponse.json({ error: refused }, { status: 422 })

  const onConflict = collection === 'items' ? 'code' : undefined

  for (const p of edits) {
    const done = await dbRpc<Record<string, any>>('stock_entry_update', { p })
    if (done.error || !done.data) return NextResponse.json({ error: done.error || 'The database did not confirm the save.' }, { status: done.status >= 500 ? done.status : 422 })
    repeated.push(done.data)
  }

  let res: Awaited<ReturnType<typeof dbUpsert<any[]>>> = dbRows.length
    ? await dbUpsert<any[]>(table, isBatch ? dbRows : dbRows[0], onConflict)
    : { data: [], error: null, status: 200 }

  // Compatibility retry if optional allowed_pages or serial_no column is absent
  if (res.error && res.error.includes('allowed_pages')) {
    const cleaned = dbRows.map(({ allowed_pages, ...rest }) => rest)
    res = await dbUpsert<any[]>(table, isBatch ? cleaned : cleaned[0], onConflict)
  }
  if (res.error && res.error.includes('serial_no')) {
    const cleaned = dbRows.map(({ serial_no, ...rest }) => rest)
    res = await dbUpsert<any[]>(table, isBatch ? cleaned : cleaned[0], onConflict)
  }

  if (res.error) {
    if (/collector_consent|gtp_number|drawing_number|challan_code/.test(res.error)) return NextResponse.json({ error: NEEDS_MIGRATION }, { status: 400 })
    if (/site_values|'block' column|"block"/.test(res.error)) return NextResponse.json({ error: NEEDS_MIGRATION_2 }, { status: 400 })
    if (
      collection === 'contracts' &&
      /bank_guarantees|insurance_policies|pbg_submitted_date|pbg_claim_expiry_date|inspection_submitted_date|rate_1kw|rate_2kw/i.test(
        res.error
      )
    ) {
      return NextResponse.json(
        {
          error:
            'Database schema update required for Contract & Compliance Register. Please run supabase/migrations/20261224_contract_compliance_pdf.sql in Supabase SQL Editor and retry.',
        },
        { status: 400 }
      )
    }
    if (
      (collection === 'lots' || collection === 'beneficiaries') &&
      /capacity_mix|correction_requests|district_share/i.test(res.error)
    ) {
      return NextResponse.json(
        {
          error:
            'Database schema update required for Lots & Beneficiaries. Please run supabase/migrations/20261224_lots_beneficiaries_pdf.sql in Supabase SQL Editor and retry.',
        },
        { status: 400 }
      )
    }
    if (/uq_beneficiaries_app_no_ci/i.test(res.error)) {
      return NextResponse.json(
        { error: 'Duplicate PM Surya Ghar Application Number already exists across lots.' },
        { status: 409 }
      )
    }
    if (/uq_contracts_package_code/i.test(res.error)) {
      return NextResponse.json(
        { error: 'Duplicate Package Code already exists in the database. Each contract package must have a unique Package Code.' },
        { status: 409 }
      )
    }
    if (/23505|duplicate key|uq_beneficiaries_logger_id|uq_beneficiaries_sim_no/i.test(res.error)) {
      return NextResponse.json(
        {
          error:
            collection === 'contracts'
              ? 'Duplicate contract identifier or Package Code already exists in the database.'
              : 'Duplicate M2M SIM number or Data Logger ID already exists in the database. Each value must be unique.',
        },
        { status: 409 }
      )
    }
    return NextResponse.json({ error: res.error }, { status: res.status || 500 })
  }

  const saved = signFileLinks(user, [...(res.data || []), ...repeated].map((row) => normalizeRowFromDb(collection, row)))
  return NextResponse.json({
    success: true,
    data: isBatch ? saved : saved[0] ?? rawRecords[0],
    savedCount: saved.length || rawRecords.length,
    syncedAt: new Date().toISOString(),
  })
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ collection: string }> }
) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { collection } = await context.params
  if (!ALLOWED_COLLECTIONS.has(collection) || collection === 'settings') {
    return NextResponse.json({ error: `Unknown collection: ${collection}` }, { status: 404 })
  }

  // Teams delete only what they fully own; the activity log stays complete. Stock entries are deleted
  // through /api/stock, which also updates the linked record
  if (READ_ONLY.has(collection) || collection === 'roles' || collection === 'activity' || writableColumns(user, collection) !== '*' || collection === 'stockMoves') {
    return NextResponse.json(
      { error: `Permission denied: you are not authorized to delete from ${collection}.` },
      { status: 403 }
    )
  }

  const url = new URL(req.url)
  const id = url.searchParams.get('id')
  const filterCol = url.searchParams.get('filterCol')
  const filterVal = url.searchParams.get('filterVal')

  if (!id && !(filterCol && filterVal)) {
    return NextResponse.json({ error: 'Missing id or filter parameter.' }, { status: 400 })
  }

  if (!id && !user.isAdmin) {
    return NextResponse.json({ error: 'Permission denied: only an administrator can delete several records at once.' }, { status: 403 })
  }

  const table = TABLE_MAP[collection]
  const idCol = collection === 'items' ? 'code' : 'id'

  // Block direct deletion of beneficiaries inside a locked lot (Sec-1 cl. 2.4)
  if (collection === 'beneficiaries' && id) {
    const benRes = await dbSelect<any[]>('beneficiaries', {
      query: `id=eq.${encodeURIComponent(id)}`,
      select: 'id,lot_id,name,app_no',
      limit: 1,
    })
    const lotId = benRes.data?.[0]?.lot_id
    if (lotId) {
      const lotRes = await dbSelect<any[]>('lots', {
        query: `id=eq.${encodeURIComponent(String(lotId))}`,
        select: 'id,lot_no,list_locked',
        limit: 1,
      })
      if (lotRes.data?.[0]?.list_locked) {
        return NextResponse.json(
          {
            error: `Cannot delete beneficiary from locked lot "${lotRes.data[0].lot_no || lotId}" (Sec-1 cl. 2.4). Official beneficiary list is frozen.`,
          },
          { status: 403 }
        )
      }
    }
  }

  if (collection === 'dockets') {
    const cur = await dbSelect<any[]>('dockets', { query: id ? `id=eq.${encodeURIComponent(id)}` : `${encodeURIComponent(camelToSnake(filterCol!))}=eq.${encodeURIComponent(filterVal!)}` })
    if (cur.error) return NextResponse.json({ error: cur.error }, { status: 503 })
    if (cur.data?.some((d) => d.status === 'Submitted')) return NextResponse.json({ error: 'A submitted docket cannot be deleted: its invoice is with CSPDCL.' }, { status: 409 })
  }

  const filterQuery = id
    ? `${idCol}=eq.${encodeURIComponent(id)}`
    : `${encodeURIComponent(camelToSnake(filterCol!))}=eq.${encodeURIComponent(filterVal!)}`

  const res = await dbDelete<any[]>(table, filterQuery)
  if (res.error) {
    if (/23503|foreign key constraint/i.test(res.error)) {
      return NextResponse.json(
        {
          error:
            collection === 'items'
              ? `Item "${id}" cannot be deleted because it is still referenced in Stock Moves or Purchase Orders.`
              : `This record cannot be deleted because other records are linked to it.`,
        },
        { status: 409 }
      )
    }
    return NextResponse.json({ error: res.error }, { status: res.status || 500 })
  }

  const deletedCount = Array.isArray(res.data) ? res.data.length : 0
  if (deletedCount === 0) {
    return NextResponse.json(
      {
        error: `Delete failed: no row was removed from "${table}" for "${id}". This usually means Row Level Security (RLS) blocked deletion or the record no longer exists.`,
      },
      { status: 404 }
    )
  }

  return NextResponse.json({
    success: true,
    deletedCount,
    syncedAt: new Date().toISOString(),
  })
}
