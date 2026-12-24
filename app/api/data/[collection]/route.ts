import { NextResponse } from 'next/server'
import { dbDelete, dbSelect, dbUpsert } from '@/lib/server/supabase'
import {
  canDeleteCollection,
  canWriteCollection,
  getAuthenticatedUser,
  scopeRecordsForUser,
} from '@/lib/server/auth'
import {
  ALLOWED_COLLECTIONS,
  TABLE_MAP,
  camelToSnake,
  fromDatabaseRecord,
  toDatabaseRecord,
} from '@/lib/server/transforms'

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
  return dbRecord
}

function normalizeRowFromDb(collection: string, row: Record<string, any>): Record<string, any> {
  const rec = fromDatabaseRecord<Record<string, any>>(row)
  if (collection === 'items' && rec.code && !rec.id) rec.id = rec.code
  return rec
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
  const scoped = scopeRecordsForUser(user, collection, rows)
  return NextResponse.json({
    data: scoped,
    count: res.count ?? scoped.length,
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

  if (!canWriteCollection(user, collection)) {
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

  // Enforce IP scoping on write when signed in as an Installation Partner
  if (user.ulaRole === 'IP (Installation Partner)' && user.ipId) {
    if (collection === 'workOrders' || collection === 'dispatches' || collection === 'ipBills') {
      const foreign = rawRecords.some((r) => r.ipId && r.ipId !== user.ipId)
      if (foreign) {
        return NextResponse.json(
          { error: 'Permission denied: cannot modify another partner’s records.' },
          { status: 403 }
        )
      }
    }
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
              error: `Duplicate PM Surya Ghar Application Number "${rawAppNo}" already exists on ${owner.label}. Application numbers must be unique across all lots.`,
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
            { error: `Duplicate Data Logger ID "${lidRaw}" is already registered on ${owner.label}. Each site must have a unique Data Logger ID.` },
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
            { error: `Duplicate M2M SIM number "${snoRaw}" is already registered on ${owner.label}. Each site must have a unique M2M SIM number.` },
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

  const dbRows = rawRecords.map((r) => normalizeRowForDb(collection, r))
  const onConflict = collection === 'items' ? 'code' : undefined

  let res = await dbUpsert<any[]>(table, isBatch ? dbRows : dbRows[0], onConflict)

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

  const saved = (res.data || []).map((row) => normalizeRowFromDb(collection, row))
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

  if (!canDeleteCollection(user, collection)) {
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

  const filterQuery = id
    ? `${idCol}=eq.${encodeURIComponent(id)}`
    : `${encodeURIComponent(camelToSnake(filterCol!))}=eq.${encodeURIComponent(filterVal!)}`

  const res = await dbDelete<any[]>(table, filterQuery)
  if (res.error) {
    return NextResponse.json({ error: res.error }, { status: res.status || 500 })
  }

  return NextResponse.json({
    success: true,
    deletedCount: res.data?.length ?? 0,
    syncedAt: new Date().toISOString(),
  })
}
