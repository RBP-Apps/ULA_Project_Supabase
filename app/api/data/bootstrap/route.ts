import { NextResponse } from 'next/server'
import { dbSelect, dbSelectAll } from '@/lib/server/supabase'
import { canReadCollection, getAuthenticatedUser } from '@/lib/server/auth'
import { scopeForUser } from '@/lib/server/access'
import { signFileLinks } from '@/lib/server/file-links'
import { TABLE_MAP, fromDatabaseRecord } from '@/lib/server/transforms'

const COLLECTION_KEYS = Object.keys(TABLE_MAP).filter((k) => k !== 'settings')

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const [settingsRes, ...collectionResults] = await Promise.all([
      dbSelect<any[]>('app_settings', { query: 'id=eq.default', limit: 1 }),
      ...COLLECTION_KEYS.map((c) => {
        const table = TABLE_MAP[c]
        // Keep activity logs bounded to recent 500 entries for fast bootstrap
        if (c === 'activity') {
          return dbSelect<any[]>(table, { order: 'at.desc', limit: 500 })
        }
        return dbSelectAll(table, c === 'items' ? 'code' : 'id')
      }),
    ])

    if (settingsRes.error) {
      return NextResponse.json(
        { error: `Failed to load settings from database: ${settingsRes.error}` },
        { status: 503 }
      )
    }

    let settings: Record<string, any> | null = null
    if (settingsRes.data && settingsRes.data.length > 0) {
      settings = fromDatabaseRecord<Record<string, any>>(settingsRes.data[0])
      settings.rateCard = Array.isArray(settings.rateCard) ? settings.rateCard : []
      settings.districts = Array.isArray(settings.districts) ? settings.districts : []
      settings.circles = Array.isArray(settings.circles) ? settings.circles : []
      settings.divisions = Array.isArray(settings.divisions) ? settings.divisions : []
      settings.subDivisions = Array.isArray(settings.subDivisions) ? settings.subDivisions : []
      settings.blocks = Array.isArray(settings.blocks) ? settings.blocks : []
      if (user.ulaRole === 'IP (Installation Partner)' && !user.isAdmin) settings.rateCard = []
      settings.sla = settings.sla && typeof settings.sla === 'object' ? settings.sla : {}
    }

    const collections: Record<string, any[]> = {}
    const errors: Record<string, string> = {}

    COLLECTION_KEYS.forEach((c, idx) => {
      const res = collectionResults[idx]
      if (res.error) {
        errors[c] = res.error
        collections[c] = []
        return
      }
      const mapped = (res.data || []).map((row) => {
        const rec = fromDatabaseRecord<Record<string, any>>(row)
        if (c === 'items' && rec.code && !rec.id) rec.id = rec.code
        return rec
      })
      if (c === 'beneficiaries') mapped.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      collections[c] = mapped
    })

    // Send only what this user's role may see
    const all = { ...collections }
    COLLECTION_KEYS.forEach((c) => {
      collections[c] = signFileLinks(user, scopeForUser(user, c, all[c], (x) => canReadCollection(user, x), all))
    })

    const hasCriticalFailure = Object.keys(errors).length === COLLECTION_KEYS.length
    if (hasCriticalFailure) {
      return NextResponse.json(
        { error: 'Unable to fetch data from database.', errors },
        { status: 503 }
      )
    }

    return NextResponse.json({
      settings,
      collections,
      errors: Object.keys(errors).length ? errors : undefined,
      syncedAt: new Date().toISOString(),
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Database bootstrap failed.' },
      { status: 503 }
    )
  }
}
