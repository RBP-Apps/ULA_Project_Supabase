import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/server/auth'
import { isDirector } from '@/lib/server/access'
import { uniqueIdError, validateBeneficiaries } from '@/lib/server/beneficiary-checks'
import { NEEDS_MIGRATION_3, applyRules } from '@/lib/server/rules'
import { dbRpc, dbSelect } from '@/lib/server/supabase'
import { fromDatabaseRecord, toDatabaseRecord } from '@/lib/server/transforms'
import { CORRECTION_FIELDS, ownRecordError } from '@/lib/ula/rules'
import { blankBeneficiary } from '@/lib/ula/workflow-core'
import type { Beneficiary, LotCorrectionRequest } from '@/lib/ula/types'

// Approves or rejects a correction request of a locked beneficiary list (N-03). The new values pass the
// same checks as a direct save; the site, the request and the activity log are then saved together.

type Row = Record<string, any>
const fail = (error: string, status: number) => NextResponse.json({ error }, { status })
const text = (v: unknown) => String(v ?? '').trim()

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return fail('Unauthorized', 401)
  if (!user.isAdmin && !isDirector(user) && user.ulaRole !== 'Project Head') return fail('Permission denied: only the Director or Project Head can decide a correction request.', 403)

  const body = await req.json().catch(() => null)
  const lotId = text(body?.lotId)
  const requestId = text(body?.requestId)
  if (!lotId || !requestId || typeof body?.approve !== 'boolean') return fail('Lot, request and decision are required.', 400)

  const lots = await dbSelect<Row[]>('lots', { query: `id=eq.${encodeURIComponent(lotId)}`, limit: 1 })
  if (lots.error) return fail(lots.error, 503)
  const lot = lots.data?.[0]
  const request: LotCorrectionRequest | undefined = (lot?.correction_requests || []).find((r: Row) => r.id === requestId)
  if (!lot || !request) return fail('Correction request not found. Refresh the page.', 404)
  if (request.status !== 'Pending') return fail(`This correction request is already ${request.status.toLowerCase()}.`, 409)

  let values: Row = {}
  if (body.approve) {
    // A request from before the ids were kept is compared by name
    const own = ownRecordError(request.requestedById || (request.requestedBy === user.name ? user.id : undefined), user.id, 'correction request')
    if (own) return fail(own, 422)

    const stored = new Map<string, Row>()
    if (request.type === 'edit') {
      const site = await dbSelect<Row[]>('beneficiaries', { query: `id=eq.${encodeURIComponent(text(request.beneficiaryId))}`, limit: 1 })
      if (site.error) return fail(site.error, 503)
      const row = site.data?.[0]
      if (!row || row.lot_id !== lotId) return fail('The site of this request is no longer in this lot.', 409)
      stored.set(String(row.id), row)
    }
    const before = [...stored.values()][0]
    const current = before && fromDatabaseRecord<Beneficiary>(before)
    const next = (current ? { ...current } : blankBeneficiary({ id: `BEN-${crypto.randomUUID()}`, lotId, district: lot.district, division: lot.division })) as unknown as Row
    const fields = (CORRECTION_FIELDS as string[]).filter((f) => request.fieldChanges?.[f])
    for (const f of fields) {
      const { oldValue, newValue } = request.fieldChanges[f]
      if (current && text(next[f]) !== text(oldValue)) return fail(`${request.beneficiaryLabel}: ${f} was changed after this request was made. Reject it and ask for a new one.`, 409)
      next[f] = f === 'sanctionedKw' ? Number(newValue) : text(newValue)
    }
    const blank = ['appNo', 'name', 'address'].find((f) => (!current || fields.includes(f)) && !text(next[f]))
    if (blank) return fail(`${request.beneficiaryLabel}: ${blank === 'appNo' ? 'application no.' : blank} is missing.`, 422)

    const taken = await uniqueIdError([next], false)
    if (taken) return fail(taken.error, taken.status)
    const row = { ...before, ...toDatabaseRecord(next) }
    if (!current) for (const k of ['reference_no', 'serial_no', 'created_at', 'updated_at']) if (!row[k]) delete row[k]
    const bad = (await validateBeneficiaries([row], stored, false)) || (await applyRules('beneficiaries', [row], stored, { id: user.id, name: user.name }))
    if (bad) return fail(bad, 422)
    values = current ? Object.fromEntries(Object.keys(toDatabaseRecord(Object.fromEntries(fields.map((f) => [f, next[f]])))).map((k) => [k, row[k]])) : row
  }

  const res = await dbRpc<Row>('lot_correction_review', { p: { lotId, requestId, approve: body.approve, by: user.name, byId: user.id, values } })
  if (res.error || !res.data) {
    if (/not find|does not exist|schema cache/i.test(res.error || '')) return fail(NEEDS_MIGRATION_3, 400)
    return fail(/duplicate key/i.test(res.error || '') ? 'This application number is already used by another site.' : res.error || 'The database did not confirm the save.', res.status >= 500 ? res.status : 422)
  }
  return NextResponse.json({ data: fromDatabaseRecord(res.data) })
}
