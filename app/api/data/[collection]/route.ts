import { NextResponse } from 'next/server'
import { dbDelete, dbRpc, dbSelect, dbSelectAll, dbUpsert } from '@/lib/server/supabase'
import {
  canReadCollection,
  getAuthenticatedUser,
} from '@/lib/server/auth'
import { uniqueIdError, validateBeneficiaries } from '@/lib/server/beneficiary-checks'
import { withPrivateFileLinks } from '@/lib/server/transforms'
import { isManualEntry } from '@/lib/permissions'
import { NEEDS_MIGRATION, NEEDS_MIGRATION_2, NEEDS_MIGRATION_3, NEEDS_MIGRATION_4, applyRules, deleteError, lockedListError } from '@/lib/server/rules'
import { changeEntries, removedEntries, writeLog } from '@/lib/server/activity'
import { stockDateError, wholeQtyError } from '@/lib/ula/rules'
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

/** Names what is repeated, from the unique rule the database refused (N-28). */
function duplicateMessage(error: string): string {
  if (/logger/i.test(error)) return 'This data logger ID is already registered on another site.'
  if (/sim_no/i.test(error)) return 'This M2M SIM number is already registered on another site.'
  if (/challan_code/i.test(error)) return 'This challan code is already used by another godown.'
  if (/challan_no/i.test(error)) return 'This challan number is already used. Save again to get the next one.'
  if (/lot_no/i.test(error)) return 'This lot number already exists.'
  if (/app_no/i.test(error)) return 'This application number already exists on another site.'
  if (/item_masters/i.test(error)) return 'This item code already exists.'
  if (/invoice/i.test(error)) return 'This invoice number is already used.'
  return 'This record already exists. Refresh the page and check before saving it again.'
}

/** Field logins see only their own sites, so another site's consumer is not named to them. */
const hidesOwner = (role?: string) => role === 'IP (Installation Partner)' || role === 'Godown Incharge'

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
  // and the activity log is written only by the server itself
  if (READ_ONLY.has(collection) || collection === 'roles' || collection === 'activity' || !writableColumns(user, collection)) {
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

  if (collection === 'beneficiaries') {
    const taken = await uniqueIdError(rawRecords, hidesOwner(user.ulaRole))
    if (taken) return NextResponse.json({ error: taken.error }, { status: taken.status })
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
        const item = await dbSelect<any[]>('item_masters', { query: `code=eq.${encodeURIComponent(String(next.item_code))}`, limit: 1 })
        const badQty = Number(posted.qty) !== Number(next.qty) ? wholeQtyError(Number(next.qty), item.data?.[0]) : null
        if (badQty) return NextResponse.json({ error: `${badQty}.` }, { status: 422 })
        edits.push({ id: posted.id, by: user.name, wasQty: Number(posted.qty), qty: next.qty, remarks: next.remarks ?? '', ...(manual ? { date: next.date, itemCode: next.item_code, warehouseId: next.warehouse_id, refType: next.ref_type } : {}) })
        continue
      }
      repeated.push(posted)
      continue
    }
    // A partial record is completed with what is stored, so that a check never misses a column left out
    dbRows.push({ ...stored.get(String(rec[keyCol] || '')), ...checked.row })
  }
  if (collection === 'beneficiaries') {
    const locked = await lockedListError(dbRows, stored)
    if (locked) return NextResponse.json({ error: locked }, { status: 403 })
  }
  const invalid = collection === 'beneficiaries' ? await validateBeneficiaries(dbRows, stored, hidesOwner(user.ulaRole)) : null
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
    if (collection === 'ips' && /schema cache|column/i.test(res.error)) return NextResponse.json({ error: NEEDS_MIGRATION_4 }, { status: 400 })
    if (/collector_consent|gtp_number|drawing_number|challan_code/.test(res.error)) return NextResponse.json({ error: NEEDS_MIGRATION }, { status: 400 })
    if (/maker_ids/.test(res.error)) return NextResponse.json({ error: NEEDS_MIGRATION_3 }, { status: 400 })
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
    if (/23505|duplicate key/i.test(res.error)) return NextResponse.json({ error: duplicateMessage(res.error) }, { status: 409 })
    if (/schema cache|column .*(does not exist|not find)/i.test(res.error)) {
      console.error('[api/data] column missing', collection, res.error)
      return NextResponse.json({ error: 'Not saved: the database does not have a field that this record uses. Ask the administrator to check that all database updates have been run.' }, { status: 400 })
    }
    return NextResponse.json({ error: res.error }, { status: res.status || 500 })
  }

  const activity = await writeLog(user, changeEntries(collection, res.data || [], stored))
  const saved = signFileLinks(user, [...(res.data || []), ...repeated].map((row) => normalizeRowFromDb(collection, row)))
  return NextResponse.json({
    success: true,
    ...(canReadCollection(user, 'activity') ? { activity } : {}),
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

  const filterQuery = id
    ? `${idCol}=eq.${encodeURIComponent(id)}`
    : `${encodeURIComponent(camelToSnake(filterCol!))}=eq.${encodeURIComponent(filterVal!)}`

  // Records that must stay, whether one or several are deleted
  if (['beneficiaries', 'lots', 'dockets', 'ipBills'].includes(collection)) {
    const cur = await dbSelect<any[]>(table, { query: filterQuery })
    if (cur.error) return NextResponse.json({ error: cur.error }, { status: 503 })
    const rows = cur.data || []
    if (collection === 'dockets' && rows.some((d) => d.status === 'Submitted')) return NextResponse.json({ error: 'A submitted docket cannot be deleted: its invoice is with CSPDCL.' }, { status: 409 })
    const bill = collection === 'ipBills' ? rows.find((b) => b.status !== 'Draft') : undefined
    if (bill) return NextResponse.json({ error: `IP bill ${bill.bill_no} is ${bill.status}. Only a draft bill can be deleted.` }, { status: 409 })
    if (collection === 'beneficiaries' || collection === 'lots') {
      const lots = collection === 'lots' ? { data: rows, error: null } : await dbSelect<any[]>('lots', { select: 'id,lot_no,list_locked' })
      if (lots.error) return NextResponse.json({ error: lots.error }, { status: 503 })
      const locked = (lots.data || []).find((l) => l.list_locked && (collection === 'lots' || rows.some((b) => b.lot_id === l.id)))
      if (locked) {
        return NextResponse.json(
          { error: collection === 'lots' ? `Lot ${locked.lot_no} cannot be deleted: its beneficiary list is locked.` : `The list of lot ${locked.lot_no} is locked, so its sites cannot be deleted (Sec-1 cl. 2.4).` },
          { status: 403 }
        )
      }
    }
  }

  const kept = await deleteError(collection, filterQuery)
  if (kept) return NextResponse.json({ error: kept }, { status: 409 })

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

  const activity = await writeLog(user, removedEntries(collection, res.data || []))
  return NextResponse.json({
    success: true,
    ...(canReadCollection(user, 'activity') ? { activity } : {}),
    deletedCount,
    syncedAt: new Date().toISOString(),
  })
}
