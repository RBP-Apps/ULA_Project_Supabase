import { NextResponse } from 'next/server'
import { dbSelect, dbUpsert } from '@/lib/server/supabase'
import { canWriteSettings, getAuthenticatedUser } from '@/lib/server/auth'
import { NEEDS_MIGRATION_2 } from '@/lib/server/rules'
import { isDirector } from '@/lib/server/access'
import { changeEntries, writeLog } from '@/lib/server/activity'
import { settingsError } from '@/lib/ula/rules'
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
  settings.subDivisions = Array.isArray(settings.subDivisions) ? settings.subDivisions : []
  settings.blocks = Array.isArray(settings.blocks) ? settings.blocks : []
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
  const cur = await dbSelect<any[]>('app_settings', { query: 'id=eq.default', limit: 1 })
  if (cur.error) return NextResponse.json({ error: cur.error }, { status: 503 })
  const before = cur.data?.[0]
  if (!isDirector(user) && JSON.stringify(before?.rate_card ?? []) !== JSON.stringify(raw.rate_card ?? [])) {
    return NextResponse.json({ error: 'Permission denied: only the Director can change approved rates.' }, { status: 403 })
  }
  // A figure left out keeps its saved value; a wrong one is refused instead of being replaced silently
  const figure = (key: string, fallback: number) => (raw[key] === undefined ? Number(before?.[key]) || fallback : Number(raw[key]))
  const areas = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.map((x) => String(x ?? '').trim()).filter(Boolean))] : [])
  const dbRecord: Record<string, any> = {
    id: 'default',
    rate_card: Array.isArray(raw.rate_card) ? raw.rate_card : [],
    sla: raw.sla && typeof raw.sla === 'object' ? raw.sla : {},
    districts: areas(raw.districts),
    circles: areas(raw.circles),
    divisions: areas(raw.divisions),
    ...(raw.sub_divisions === undefined ? {} : { sub_divisions: areas(raw.sub_divisions) }),
    ...(raw.blocks === undefined ? {} : { blocks: areas(raw.blocks) }),
    cmc_share_percent: figure('cmc_share_percent', 20),
    min_pr_commissioning: figure('min_pr_commissioning', 75),
    min_cuf_cmc: figure('min_cuf_cmc', 19),
    photo_policy: 'strict',
    updated_at: new Date().toISOString(),
  }

  const bad = settingsError(fromDatabaseRecord<any>(dbRecord))
  if (bad) return NextResponse.json({ error: `${bad}.` }, { status: 422 })

  let res = await dbUpsert<any[]>('app_settings', dbRecord, 'id')
  if (res.error && /sub_divisions|blocks/.test(res.error)) {
    if (dbRecord.sub_divisions?.length || dbRecord.blocks?.length) return NextResponse.json({ error: NEEDS_MIGRATION_2 }, { status: 400 })
    const { sub_divisions: _s, blocks: _b, ...rest } = dbRecord
    res = await dbUpsert<any[]>('app_settings', rest, 'id')
  }
  if (res.error) {
    return NextResponse.json({ error: res.error }, { status: res.status || 500 })
  }

  if (res.data?.[0]) await writeLog(user, changeEntries('settings', res.data, new Map(before ? [['default', before]] : [])))
  const saved = res.data?.[0] ? fromDatabaseRecord<Record<string, any>>(res.data[0]) : body
  return NextResponse.json({ success: true, data: saved, syncedAt: new Date().toISOString() })
}
