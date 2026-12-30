import { NextResponse } from 'next/server'
import { dbRpc, dbSelect, dbSelectAll, dbUpsert } from '@/lib/server/supabase'
import { getAuthenticatedUser } from '@/lib/server/auth'
import { isManualEntry } from '@/lib/permissions'
import { isDirector } from '@/lib/server/access'
import { writeLog } from '@/lib/server/activity'
import { TABLE_MAP, fromDatabaseRecord, toDatabaseRecord } from '@/lib/server/transforms'

const BACKUP_KEYS = Object.keys(TABLE_MAP).filter((k) => k !== 'settings')

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!user.isAdmin) {
    return NextResponse.json({ error: 'Only administrators can export database backups.' }, { status: 403 })
  }

  const [settingsRes, ...results] = await Promise.all([
    dbSelect<any[]>('app_settings', { query: 'id=eq.default', limit: 1 }),
    ...BACKUP_KEYS.map((k) => dbSelectAll(TABLE_MAP[k], k === 'items' ? 'code' : 'id')),
  ])

  const unread = BACKUP_KEYS.filter((_, i) => results[i].error)
  if (settingsRes.error || unread.length) {
    return NextResponse.json({ error: `Backup not created: could not read ${unread.join(', ') || 'settings'}.` }, { status: 503 })
  }

  const collections: Record<string, any[]> = {}
  BACKUP_KEYS.forEach((k, i) => {
    collections[k] = (results[i].data || []).map((row) => fromDatabaseRecord(row))
  })

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    exportedBy: user.name,
    settings: settingsRes.data?.[0] ? fromDatabaseRecord(settingsRes.data[0]) : null,
    collections,
    contracts: collections.contracts || [],
  })
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isDirector(user)) {
    return NextResponse.json({ error: 'Only the Director can restore database backups.' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid backup JSON file.' }, { status: 400 })
  }

  let restored = 0
  const errors: string[] = []

  if (body.settings && typeof body.settings === 'object') {
    const dbSettings = toDatabaseRecord({ ...body.settings, id: 'default' })
    const sRes = await dbUpsert('app_settings', dbSettings, 'id')
    if (sRes.error) errors.push(`settings: ${sRes.error}`)
    else restored++
  }

  const srcCollections = body.collections && typeof body.collections === 'object' ? body.collections : {}
  // Stock comes last, after its source records. Missing entries are added in their original order and
  // changed ones are set back; increases first, so that the stock never drops below zero on the way.
  const existing = await dbSelectAll('stock_moves')
  if (existing.error) return NextResponse.json({ error: `Backup not restored: ${existing.error}` }, { status: 503 })
  const posted = new Map((existing.data || []).map((m) => [String(m.id), m]))
  const resetEntries = async (rows: any[]) => {
    for (const r of rows) {
      const m = toDatabaseRecord(r)
      const manual = isManualEntry(String(m.ref_type))
      const res = await dbRpc('stock_entry_update', {
        p: { id: m.id, by: user.name, reason: 'Backup restored', qty: m.qty, remarks: m.remarks ?? '', ...(manual ? { date: m.date, itemCode: m.item_code, warehouseId: m.warehouse_id, refType: m.ref_type } : {}) },
      })
      if (res.error) errors.push(`stockMoves ${m.id}: ${res.error}`)
      else restored++
    }
  }
  for (const key of [...BACKUP_KEYS.filter((k) => k !== 'stockMoves'), 'stockMoves']) {
    let rows: any[] = Array.isArray(srcCollections[key]) ? srcCollections[key] : []
    let lowered: any[] = []
    if (key === 'stockMoves') {
      const at = (r: any) => String(r?.createdAt || r?.date || '')
      const differs = rows.filter((r) => {
        const cur = posted.get(String(r?.id))
        const m = cur && toDatabaseRecord(r)
        return m && (Number(cur.qty) !== Number(m.qty) || ['date', 'item_code', 'warehouse_id', 'ref_type', 'remarks'].some((k) => String(cur[k] ?? '') !== String(m[k] ?? '')))
      })
      const raises = (r: any) => Number(r.qty) >= Number(posted.get(String(r.id))?.qty)
      lowered = differs.filter((r) => !raises(r))
      await resetEntries(differs.filter(raises))
      rows = rows.filter((r) => !posted.has(String(r?.id))).sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0))
    }
    if (rows.length) {
      const dbRows = rows.map((r: Record<string, any>) => {
        const rec = toDatabaseRecord(r)
        if (key === 'items') {
          if (!rec.code && r.id) rec.code = r.id
          delete rec.id
        }
        return rec
      })
      const res = await dbUpsert(TABLE_MAP[key], dbRows, key === 'items' ? 'code' : undefined)
      if (res.error) errors.push(`${key}: ${res.error}`)
      else restored += rows.length
    }
    await resetEntries(lowered)
  }

  if (restored) await writeLog(user, [{ entity: 'Settings', entityId: 'data', action: `Database backup restored (${restored} records${errors.length ? `, ${errors.length} errors` : ''})` }])
  if (errors.length > 0 && restored === 0) {
    return NextResponse.json({ error: errors.join('; ') }, { status: 500 })
  }

  return NextResponse.json({
    success: errors.length === 0,
    restored,
    errors: errors.length ? errors : undefined,
  })
}
