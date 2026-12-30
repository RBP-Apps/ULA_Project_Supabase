import { NextResponse } from 'next/server'
import { STOCK_ACTION_ROLES, STOCK_ENTRY_ROLES, isManualEntry } from '@/lib/permissions'
import { getAuthenticatedUser, type AuthenticatedUser } from '@/lib/server/auth'
import { writeLog } from '@/lib/server/activity'
import { dbDelete, dbRpc, dbSelect, dbUpsert } from '@/lib/server/supabase'
import { fromDatabaseRecord } from '@/lib/server/transforms'
import { normalVehicleNo, ownRecordError, stockDateError, vehicleNoError, wholeQtyError } from '@/lib/ula/rules'
import { NEEDS_MIGRATION_3 } from '@/lib/server/rules'

// Stock actions (test report point 6). Each one runs as a single database transaction, and the
// activity log is written only after the database has accepted it: here, or by the database itself
// for an edited or deleted stock entry.

type Row = Record<string, any>

const GODOWN = 'Godown Incharge'

const ACTIONS: Record<string, { fn?: string; collection: string }> = {
  transfer_send: { fn: 'stock_transfer_send', collection: 'stockTransfers' },
  transfer_receive: { fn: 'stock_transfer_receive', collection: 'stockTransfers' },
  return_post: { fn: 'stock_return_post', collection: 'stockReturns' },
  count_submit: { fn: 'stock_count_submit', collection: 'stockCounts' },
  count_decide: { fn: 'stock_count_decide', collection: 'stockCounts' },
  entry_update: { fn: 'stock_entry_update', collection: 'stockMoves' },
  entry_delete: { fn: 'stock_entry_delete', collection: 'stockMoves' },
  min_level: { collection: 'stockMinLevels' },
}

/** Records the database updates together with a stock entry, so the screen reloads them too. */
const LINKED: Record<string, string[]> = {
  GRN: ['purchaseOrders'],
  Dispatch: ['dispatches', 'beneficiaries'],
  'Transfer Out': ['stockTransfers'],
  'Transfer In': ['stockTransfers'],
  'IP Return': ['stockReturns'],
  'Stock Count': ['stockCounts'],
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })
const text = (v: unknown) => String(v ?? '').trim()

/** Godown the action takes stock from or puts it into; a godown login may act only on its own. */
async function godownOf(action: string, p: Row): Promise<string> {
  if (action === 'transfer_send') return text(p.fromWarehouseId)
  if (action === 'transfer_receive') {
    const r = await dbSelect<Row[]>('stock_transfers', { query: `id=eq.${encodeURIComponent(text(p.id))}`, limit: 1 })
    return text(r.data?.[0]?.to_warehouse_id)
  }
  return text(p.warehouseId)
}

function plain(error: string): string {
  if (/stock_(transfer|return|count|min|entry)|schema cache/i.test(error) && /not find|does not exist|schema cache/i.test(error)) {
    return 'Stock management is not set up in the database yet. Run supabase/migrations/20261225_1_stock_and_roles.sql.'
  }
  if (/duplicate key/i.test(error)) return 'This entry is already saved.'
  if (/foreign key/i.test(error)) return 'The selected godown, material or partner does not exist.'
  return error
}

function describe(action: string, p: Row, row: Row): { entity: string; action: string } {
  const lines = (k: string) => (row.lines || []).map((l: Row) => `${l.itemCode} ${l[k]}`).join(', ')
  if (action === 'transfer_send') return { entity: 'Stock transfer', action: `${row.transfer_no} sent: ${lines('qty')}` }
  if (action === 'transfer_receive') return { entity: 'Stock transfer', action: `${row.transfer_no} received: ${lines('received')}` }
  if (action === 'return_post') return { entity: 'IP return', action: `${row.return_no} received: ${(row.lines || []).map((l: Row) => `${l.itemCode} ${l.good || 0} good, ${l.damaged || 0} damaged`).join('; ')}` }
  if (action === 'count_submit') return { entity: 'Stock count', action: `${row.count_no} submitted for approval: ${lines('physical')}` }
  if (action === 'count_decide') return { entity: 'Stock count', action: `${row.count_no} ${text(row.status).toLowerCase()}${text(row.decision_remarks) ? `: ${row.decision_remarks}` : ''}` }
  return { entity: 'Stock', action: Number(p.minQty) > 0 ? `Minimum stock level of ${p.itemCode} set to ${p.minQty}` : `Minimum stock level of ${p.itemCode} removed` }
}

/** Pieces are counted in whole numbers (N-22). */
async function quantityError(lines: { itemCode: string; qty: unknown }[]): Promise<string | null> {
  const codes = [...new Set(lines.map((l) => text(l.itemCode)).filter(Boolean))]
  if (!codes.length) return null
  const items = await dbSelect<Row[]>('item_masters', { query: `code=in.(${encodeURIComponent(codes.map((c) => `"${c.replace(/["\\]/g, '\\$&')}"`).join(','))})` })
  if (items.error) return plain(items.error)
  for (const l of lines) {
    const bad = wholeQtyError(Number(l.qty), items.data?.find((i) => i.code === text(l.itemCode)) as any)
    if (bad) return `${bad}.`
  }
  return null
}

const mayAct = (user: AuthenticatedUser, roles: string[]) => user.isAdmin || roles.includes(user.ulaRole || '')

/** Edit or delete one stock entry. The database recalculates the stock, updates the linked record and writes the log. */
async function changeEntry(user: AuthenticatedUser, action: string, p: Row) {
  const cur = await dbSelect<Row[]>('stock_moves', { query: `id=eq.${encodeURIComponent(text(p.id))}`, limit: 1 })
  if (cur.error) return fail(plain(cur.error), cur.status || 503)
  const entry = cur.data?.[0]
  if (!entry) return fail('This stock entry no longer exists. Refresh the page.', 404)

  const types = STOCK_ENTRY_ROLES[user.ulaRole || ''] || []
  const refType = p.refType === undefined ? entry.ref_type : text(p.refType)
  if (!user.isAdmin && !(types.includes(entry.ref_type) && types.includes(refType))) {
    return fail(`Permission denied: ${user.ulaRole || 'your account'} cannot change a "${types.includes(entry.ref_type) ? refType : entry.ref_type}" stock entry.`, 403)
  }
  if (!user.isAdmin && user.ulaRole === GODOWN) {
    if (!user.warehouseId) return fail('Permission denied: this login is not linked to a godown.', 403)
    if (entry.warehouse_id !== user.warehouseId) return fail('Permission denied: this stock belongs to another godown.', 403)
  }

  const change: Row = { id: entry.id, by: user.name, reason: text(p.reason) }
  if (p.wasQty !== undefined) {
    if (!Number.isFinite(Number(p.wasQty))) return fail('The previous quantity is not valid.', 400)
    change.wasQty = Number(p.wasQty)
  }
  if (action === 'entry_update') {
    if (p.qty !== undefined) {
      const qty = typeof p.qty === 'number' || text(p.qty) ? Number(p.qty) : NaN
      if (!Number.isFinite(qty) || qty === 0) return fail('Enter a quantity other than zero.', 422)
      const badQty = qty !== Number(entry.qty) ? await quantityError([{ itemCode: p.itemCode ?? entry.item_code, qty }]) : null
      if (badQty) return fail(badQty, 422)
      change.qty = qty
    }
    if (p.remarks !== undefined) change.remarks = text(p.remarks)
    for (const k of ['date', 'itemCode', 'warehouseId', 'refType']) {
      if (p[k] === undefined) continue
      if (!text(p[k]) || (k === 'date' && !/^\d{4}-\d\d-\d\d$/.test(text(p[k])))) return fail('Fill in the date, material, godown and type.', 422)
      change[k] = text(p[k])
    }
    if (change.date && change.date !== text(entry.date).slice(0, 10)) {
      const badDate = stockDateError(change.date)
      if (badDate) return fail(badDate, 422)
    }
    if (isManualEntry(entry.ref_type) && change.remarks === '') return fail('Give a reason for the entry.', 422)
  }
  const res = await dbRpc<Row>(ACTIONS[action].fn!, { p: change })
  if (res.error || !res.data) return fail(plain(res.error || 'The database did not confirm the save.'), res.status >= 500 ? res.status : 422)
  return NextResponse.json({ data: fromDatabaseRecord(res.data), collection: 'stockMoves', linked: [...(LINKED[entry.ref_type] || []), 'activity'] })
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return fail('Unauthorized', 401)
  const body = await req.json().catch(() => null)
  const action = text(body?.action)
  const def = Object.prototype.hasOwnProperty.call(ACTIONS, action) ? ACTIONS[action] : undefined
  if (!def) return fail('Unknown stock action.', 400)
  const entryChange = action === 'entry_update' || action === 'entry_delete'
  if (!entryChange && !mayAct(user, STOCK_ACTION_ROLES[action])) return fail(`Permission denied: ${user.ulaRole || 'your account'} cannot do this.`, 403)

  const payload: Row = body?.payload && typeof body.payload === 'object' ? body.payload : {}
  if (action !== 'min_level' && !text(payload.id)) return fail('Missing record id.', 400)
  if (entryChange) return changeEntry(user, action, payload)
  if (user.ulaRole === GODOWN && !user.isAdmin) {
    if (!user.warehouseId) return fail('Permission denied: this login is not linked to a godown.', 403)
    if ((await godownOf(action, payload)) !== user.warehouseId) return fail('Permission denied: this stock belongs to another godown.', 403)
  }

  let row: Row = {}
  if (def.fn) {
    if (action !== 'count_decide' && !/^\d{4}-\d\d-\d\d$/.test(text(payload.date))) return fail('Enter the date.', 400)
    const badDate = action !== 'count_decide' ? stockDateError(text(payload.date)) : null
    if (badDate) return fail(badDate, 422)
    const lines: Row[] = Array.isArray(payload.lines) ? payload.lines : []
    const badQty = await quantityError(lines.flatMap((l) => ['qty', 'received', 'good', 'damaged', 'physical'].filter((k) => l[k] !== undefined && l[k] !== '').map((k) => ({ itemCode: l.itemCode, qty: l[k] }))))
    if (badQty) return fail(badQty, 422)
    if (action === 'transfer_send' && text(payload.vehicleNo)) {
      const badVehicle = vehicleNoError(text(payload.vehicleNo))
      if (badVehicle) return fail(badVehicle, 422)
      payload.vehicleNo = normalVehicleNo(text(payload.vehicleNo))
    }
    if (action === 'count_decide' && payload.approve) {
      const count = await dbSelect<Row[]>('stock_counts', { query: `id=eq.${encodeURIComponent(text(payload.id))}`, limit: 1 })
      if (count.error) return fail(plain(count.error), count.status || 503)
      const c = count.data?.[0]
      if (c && !('counted_by_id' in c)) return fail(NEEDS_MIGRATION_3, 400)
      // A count from before the ids were kept is compared by name; the database checks the same again
      const own = c && (ownRecordError(c.counted_by_id, user.id, 'stock count') || (!c.counted_by_id && c.counted_by === user.name ? ownRecordError(user.id, user.id, 'stock count') : null))
      if (own) return fail(own, 422)
    }
    const res = await dbRpc<Row>(def.fn, { p: { ...payload, by: user.name, byId: user.id } })
    if (res.error || !res.data) return fail(plain(res.error || 'The database did not confirm the save.'), res.status >= 500 ? res.status : 422)
    row = res.data
  } else {
    const itemCode = text(payload.itemCode)
    const warehouseId = text(payload.warehouseId)
    const minQty = Number(payload.minQty)
    if (!itemCode || !warehouseId || !Number.isFinite(minQty) || minQty < 0) return fail('Select the material and godown, and enter a quantity of zero or more.', 422)
    const badQty = await quantityError([{ itemCode, qty: minQty }])
    if (badQty) return fail(badQty, 422)
    const id = `MIN-${warehouseId}-${itemCode}`
    const res = minQty === 0
      ? await dbDelete<Row[]>('stock_min_levels', `id=eq.${encodeURIComponent(id)}`)
      : await dbUpsert<Row[]>('stock_min_levels', { id, item_code: itemCode, warehouse_id: warehouseId, min_qty: minQty, updated_by: user.name, updated_at: new Date().toISOString() }, 'id')
    if (res.error) return fail(plain(res.error), res.status >= 500 ? res.status : 422)
    row = res.data?.[0] || { id }
  }

  const log = describe(action, payload, row)
  await writeLog(user, [{ entity: log.entity, entityId: text(row.id), action: log.action }])
  return NextResponse.json({ data: fromDatabaseRecord(row), collection: def.collection, linked: ['activity'] })
}
