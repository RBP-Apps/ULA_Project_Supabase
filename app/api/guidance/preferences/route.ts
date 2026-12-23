import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/server/auth'
import { dbSelect, dbUpsert } from '@/lib/server/supabase'

const DEFAULT_PREFS = {
  guidance_enabled: true,
  tour_completed_pages: [] as string[],
  tour_dismissed: false,
}

const isMissingTable = (err: string | null) =>
  Boolean(err && /PGRST205|does not exist|Could not find the table|schema cache/i.test(err))

const isMissingColumn = (err: string | null) =>
  Boolean(err && /guidance_enabled|tour_completed_pages|tour_dismissed/i.test(err))

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const res = await dbSelect<any[]>('ai_user_preferences', {
    query: `user_id=eq.${encodeURIComponent(user.id)}`,
    limit: 1,
  })
  if (res.error) {
    if (isMissingTable(res.error)) return NextResponse.json({ preferences: DEFAULT_PREFS })
    return NextResponse.json({ preferences: DEFAULT_PREFS })
  }

  const row = res.data?.[0]
  return NextResponse.json({
    preferences: row
      ? {
          guidance_enabled: row.guidance_enabled !== false,
          tour_completed_pages: Array.isArray(row.tour_completed_pages) ? row.tour_completed_pages : [],
          tour_dismissed: Boolean(row.tour_dismissed),
        }
      : DEFAULT_PREFS,
  })
}

export async function PUT(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null)
  const payload = {
    user_id: user.id,
    guidance_enabled: body?.guidance_enabled !== false,
    tour_completed_pages: Array.isArray(body?.tour_completed_pages)
      ? Array.from(new Set(body.tour_completed_pages.map((p: any) => String(p)).slice(0, 40)))
      : [],
    tour_dismissed: Boolean(body?.tour_dismissed),
    updated_at: new Date().toISOString(),
  }

  const res = await dbUpsert<any[]>('ai_user_preferences', payload, 'user_id')
  if (res.error && (isMissingTable(res.error) || isMissingColumn(res.error))) {
    return NextResponse.json({ preferences: payload })
  }
  if (res.error) {
    return NextResponse.json({ error: res.error }, { status: res.status || 500 })
  }
  return NextResponse.json({ preferences: res.data?.[0] || payload })
}
