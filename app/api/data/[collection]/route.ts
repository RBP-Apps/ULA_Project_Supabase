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

  // Server-side uniqueness validation for beneficiary Data Logger ID & M2M SIM Number
  if (collection === 'beneficiaries') {
    const incomingWithIds = rawRecords.filter(
      (r) => (r.installation?.loggerId || '').trim() || (r.installation?.simNo || '').trim()
    )
    if (incomingWithIds.length > 0) {
      const existingRes = await dbSelect<any[]>('beneficiaries', {
        select: 'id,name,app_no,installation',
      })
      if (!existingRes.error && Array.isArray(existingRes.data)) {
        const ownLogger = new Map<string, string>()
        const ownSim = new Map<string, string>()
        const loggerOwners = new Map<string, { id: string; label: string }>()
        const simOwners = new Map<string, { id: string; label: string }>()
        for (const row of existingRes.data) {
          const rid = String(row.id)
          const label = `${row.name || 'Beneficiary'} (${row.app_no || row.id})`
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

        const batchLoggers = new Map<string, string>()
        const batchSims = new Map<string, string>()
        for (const rec of incomingWithIds) {
          const recId = String(rec.id || '')
          const lidRaw = String(rec.installation?.loggerId || '').trim()
          const snoRaw = String(rec.installation?.simNo || '').trim()
          const lid = lidRaw.toUpperCase()
          const sno = snoRaw.toUpperCase()

          // Validate only when the value is newly entered or changed on this site
          // (so unrelated updates like Work Order linking aren't blocked by legacy data).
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
    if (/23505|duplicate key|uq_beneficiaries_logger_id|uq_beneficiaries_sim_no/i.test(res.error)) {
      return NextResponse.json(
        { error: 'Duplicate M2M SIM number or Data Logger ID already exists in the database. Each value must be unique.' },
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
