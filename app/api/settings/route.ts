import { NextResponse } from 'next/server'
import { dbSelect, dbUpsert } from '@/lib/server/supabase'
import { canWriteSettings, getAuthenticatedUser } from '@/lib/server/auth'
import { isDirector } from '@/lib/server/access'
import { fromDatabaseRecord, toDatabaseRecord } from '@/lib/server/transforms'

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const res = await dbSelect<any[]>('app_settings', { query: 'id=eq.default', limit: 1 })
  if (res.error) {
    return NextResponse.json({ error: res.error }, { status: res.status || 503 })
  }
  if (!res.data || res.data.length === 0) {
    return NextResponse.json({ data: null })
  }
  const settings = fromDatabaseRecord<Record<string, any>>(res.data[0])
  settings.rateCard = Array.isArray(settings.rateCard) ? settings.rateCard : []
  settings.districts = Array.isArray(settings.districts) ? settings.districts : []
  settings.circles = Array.isArray(settings.circles) ? settings.circles : []
  settings.divisions = Array.isArray(settings.divisions) ? settings.divisions : []
  if (user.ulaRole === 'IP (Installation Partner)' && !user.isAdmin) settings.rateCard = []
  settings.sla = settings.sla && typeof settings.sla === 'object' ? settings.sla : {}
  return NextResponse.json({ data: settings, syncedAt: new Date().toISOString() })
}

export async function PUT(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!canWriteSettings(user)) {
    return NextResponse.json(
      { error: 'Permission denied: you are not authorized to update settings.' },
      { status: 403 }
    )
  }

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid settings payload.' }, { status: 400 })
  }

  const raw = toDatabaseRecord(body)
  if (!isDirector(user)) {
    const cur = await dbSelect<any[]>('app_settings', { query: 'id=eq.default', limit: 1 })
    if (cur.error) return NextResponse.json({ error: cur.error }, { status: 503 })
    if (JSON.stringify(cur.data?.[0]?.rate_card ?? []) !== JSON.stringify(raw.rate_card ?? [])) {
      return NextResponse.json({ error: 'Permission denied: only the Director can change approved rates.' }, { status: 403 })
    }
  }
  const dbRecord: Record<string, any> = {
    id: 'default',
    rate_card: Array.isArray(raw.rate_card) ? raw.rate_card : [],
    sla: raw.sla && typeof raw.sla === 'object' ? raw.sla : {},
    districts: Array.isArray(raw.districts) ? raw.districts : [],
    circles: Array.isArray(raw.circles) ? raw.circles : [],
    divisions: Array.isArray(raw.divisions) ? raw.divisions : [],
    cmc_share_percent: Number(raw.cmc_share_percent) || 20,
    min_pr_commissioning: Number(raw.min_pr_commissioning) || 75,
    min_cuf_cmc: Number(raw.min_cuf_cmc) || 19,
    photo_policy: raw.photo_policy === 'standard' ? 'standard' : 'strict',
    updated_at: new Date().toISOString(),
  }

  const res = await dbUpsert<any[]>('app_settings', dbRecord, 'id')
  if (res.error) {
    return NextResponse.json({ error: res.error }, { status: res.status || 500 })
  }

  const saved = res.data?.[0] ? fromDatabaseRecord<Record<string, any>>(res.data[0]) : body
  return NextResponse.json({ success: true, data: saved, syncedAt: new Date().toISOString() })
}
