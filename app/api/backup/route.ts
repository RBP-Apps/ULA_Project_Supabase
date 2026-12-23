import { NextResponse } from 'next/server'
import { dbSelect, dbUpsert } from '@/lib/server/supabase'
import { getAuthenticatedUser } from '@/lib/server/auth'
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
    ...BACKUP_KEYS.map((k) => dbSelect<any[]>(TABLE_MAP[k])),
  ])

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
  if (!user.isAdmin) {
    return NextResponse.json({ error: 'Only administrators can restore database backups.' }, { status: 403 })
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
  for (const key of BACKUP_KEYS) {
    const rows = Array.isArray(srcCollections[key]) ? srcCollections[key] : []
    if (!rows.length) continue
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

  if (errors.length > 0 && restored === 0) {
    return NextResponse.json({ error: errors.join('; ') }, { status: 500 })
  }

  return NextResponse.json({
    success: errors.length === 0,
    restored,
    errors: errors.length ? errors : undefined,
  })
}
