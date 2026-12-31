import { NextResponse } from 'next/server'
import { requireUser } from '@/lib/server/auth'
import { writableColumns } from '@/lib/server/access'
import { partnerLimitOf } from '@/lib/server/rules'
import { dbSelect } from '@/lib/server/supabase'

// Material already with the partner of a dispatch, and on this vehicle, against the partner's limit
// (test report point 19). The save itself runs the same check.

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

export async function GET(req: Request) {
  const user = await requireUser(req)
  if (user instanceof NextResponse) return user
  if (!writableColumns(user, 'dispatches') || !writableColumns(user, 'stockMoves')) return fail('Permission denied: your account does not dispatch material.', 403)

  const id = new URL(req.url).searchParams.get('dispatch') || ''
  const res = await dbSelect<Record<string, any>[]>('dispatches', { query: `id=eq.${encodeURIComponent(id)}`, limit: 1 })
  if (res.error) return fail(res.error, 503)
  const d = res.data?.[0]
  if (!d) return fail('The dispatch plan was not found.', 404)
  if (!user.isAdmin && user.ulaRole === 'Godown Incharge' && d.warehouse_id !== user.warehouseId) return fail('Permission denied: this dispatch belongs to another godown.', 403)

  const { data, error } = await partnerLimitOf(d)
  return error ? fail(error, 503) : NextResponse.json({ data })
}
