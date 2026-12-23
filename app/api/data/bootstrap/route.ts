import { NextResponse } from 'next/server'
import { dbSelect } from '@/lib/server/supabase'
import { getAuthenticatedUser, scopeRecordsForUser } from '@/lib/server/auth'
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
        if (c === 'beneficiaries') {
          return dbSelect<any[]>(table, { order: 'created_at.desc' })
        }
        return dbSelect<any[]>(table)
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
      collections[c] = scopeRecordsForUser(user, c, mapped)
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
