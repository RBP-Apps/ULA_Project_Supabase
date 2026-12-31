// Pure rules shared with the server-side AI assistant (no 'use client').
import type { Beneficiary, BomTemplate, Dispatch, ItemMaster, Lot, PurchaseOrder, StockMinLevel, StockMove, StockReturn } from '@/lib/ula/types'
import { stageOf } from '@/lib/ula/workflow-core'

export function stockBalance(moves: StockMove[], itemCode?: string, warehouseId?: string): number {
  let n = 0
  for (const m of moves) {
    if (itemCode && m.itemCode !== itemCode) continue
    if (warehouseId && m.warehouseId !== warehouseId) continue
    n += Number(m.qty) || 0
  }
  return n
}

export function balanceByItemWarehouse(moves: StockMove[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const m of moves) {
    const k = `${m.itemCode}|${m.warehouseId}`
    map.set(k, (map.get(k) || 0) + (Number(m.qty) || 0))
  }
  return map
}

export interface LowStock {
  itemCode: string
  warehouseId: string
  stock: number
  minQty: number
}

/** Materials below their minimum level, by godown. */
export function lowStock(moves: StockMove[], levels: StockMinLevel[]): LowStock[] {
  const bal = balanceByItemWarehouse(moves)
  return levels
    .map((l) => ({ itemCode: l.itemCode, warehouseId: l.warehouseId, minQty: Number(l.minQty) || 0, stock: bal.get(`${l.itemCode}|${l.warehouseId}`) || 0 }))
    .filter((l) => l.stock < l.minQty)
}

/** What was issued to the IP on one dispatch, what came back, and what can still come back. */
export function returnableFromIp(dispatchId: string, moves: StockMove[], returns: StockReturn[]) {
  const issued = new Map<string, number>()
  for (const m of moves) if (m.refType === 'Dispatch' && m.refId === dispatchId) issued.set(m.itemCode, (issued.get(m.itemCode) || 0) - (Number(m.qty) || 0))
  const back = new Map<string, number>()
  for (const r of returns) if (r.dispatchId === dispatchId) for (const l of r.lines) back.set(l.itemCode, (back.get(l.itemCode) || 0) + (Number(l.good) || 0) + (Number(l.damaged) || 0))
  return Array.from(issued, ([itemCode, qty]) => ({ itemCode, issued: qty, returned: back.get(itemCode) || 0, balance: qty - (back.get(itemCode) || 0) })).filter((r) => r.issued > 0)
}

/**
 * Material still with a partner: issued on its dispatches, less what came back, less what is fitted
 * on sites that passed QC.
 */
export function materialWithPartner(dispatches: Pick<Dispatch, 'id' | 'beneficiaryIds'>[], sites: Pick<Beneficiary, 'id' | 'sanctionedKw' | 'qc'>[], moves: StockMove[], returns: StockReturn[], boms: BomTemplate[]): Map<string, number> {
  const siteOf = new Map(sites.map((s) => [s.id, s]))
  const movesOf = new Map<string, StockMove[]>()
  for (const m of moves) if (m.refType === 'Dispatch') movesOf.set(m.refId, [...(movesOf.get(m.refId) || []), m])
  const returnsOf = new Map<string, StockReturn[]>()
  for (const r of returns) returnsOf.set(r.dispatchId, [...(returnsOf.get(r.dispatchId) || []), r])
  const held = new Map<string, number>()
  for (const d of dispatches) {
    const loaded = d.beneficiaryIds.flatMap((id) => siteOf.get(id) || [])
    const fitted = loaded.filter((s) => s.qc?.status === 'Passed')
    if (loaded.length && fitted.length === loaded.length) continue
    const need = new Map(bomForSites(fitted as Beneficiary[], boms).lines.map((l) => [l.itemCode, l.qty]))
    for (const r of returnableFromIp(d.id, movesOf.get(d.id) || [], returnsOf.get(d.id) || [])) {
      const left = r.balance - (need.get(r.itemCode) || 0)
      if (left > 0) held.set(r.itemCode, (held.get(r.itemCode) || 0) + left)
    }
  }
  return held
}

export function activeSites(bens: Beneficiary[], lotId?: string): Beneficiary[] {
  return bens.filter((b) => (!lotId || b.lotId === lotId) && stageOf(b) !== 'Dropped')
}

export function bomForSites(sites: Beneficiary[], boms: BomTemplate[]) {
  const qty = new Map<string, number>()
  const missing = new Set<number>()
  for (const s of sites) {
    const t = boms.find((b) => b.kw === s.sanctionedKw)
    if (!t) {
      missing.add(s.sanctionedKw)
      continue
    }
    for (const l of t.lines) qty.set(l.itemCode, (qty.get(l.itemCode) || 0) + l.qty)
  }
  return {
    lines: Array.from(qty.entries()).map(([itemCode, q]) => ({ itemCode, qty: q })),
    missingKw: Array.from(missing).sort((a, b) => a - b),
  }
}

export function dispatchedQtyForLot(moves: StockMove[], dispatches: Dispatch[], lotId: string): Map<string, number> {
  const ids = new Set(dispatches.filter((d) => d.lotId === lotId).map((d) => d.id))
  const map = new Map<string, number>()
  for (const m of moves) {
    if (m.refType === 'Dispatch' && ids.has(m.refId)) map.set(m.itemCode, (map.get(m.itemCode) || 0) - (Number(m.qty) || 0))
  }
  return map
}

export function isOpenPo(po: PurchaseOrder) {
  return po.status !== 'Received' && po.status !== 'Cancelled'
}

/** A purchase request is only a wish: goods are on order once the PO is raised (N-21). */
export const isOnOrder = (po: PurchaseOrder) => isOpenPo(po) && po.status !== 'Requested'

export function openPoQty(pos: PurchaseOrder[], itemCode: string, lotId?: string): number {
  let n = 0
  for (const p of pos) {
    if (!isOnOrder(p)) continue
    if (lotId !== undefined && p.lotId && p.lotId !== lotId) continue
    for (const l of p.lines) if (l.itemCode === itemCode) n += Number(l.qty) || 0
  }
  return n
}

export interface BomRow {
  itemCode: string
  required: number
  dispatched: number
  remaining: number
  /** Everything in the godown(s) */
  stock: number
  /** The part of the stock kept for this lot */
  reserved: number
  onOrder: number
  shortfall: number
}

export interface LotNeed {
  lot: Lot
  lines: { itemCode: string; required: number; dispatched: number; remaining: number }[]
  missingKw: number[]
  sites: number
  fromCapacityMix: boolean
}

/** What one lot still needs: imported beneficiaries, or the D0 allotted capacityMix while none are imported. */
export function lotNeed(lot: Lot, bens: Beneficiary[], boms: BomTemplate[], moves: StockMove[], dispatches: Dispatch[]): LotNeed {
  const lotId = lot.id
  const sites = activeSites(bens, lotId)
  let bom: { lines: { itemCode: string; qty: number }[]; missingKw: number[] }
  let siteCount = sites.length
  let fromCapacityMix = false

  if (sites.length > 0) {
    bom = bomForSites(sites, boms)
  } else if (lot.capacityMix && Object.values(lot.capacityMix).some((n) => Number(n) > 0)) {
    const qty = new Map<string, number>()
    const missing = new Set<number>()
    let mixSites = 0
    for (const [kwStr, countRaw] of Object.entries(lot.capacityMix)) {
      const kw = Number(kwStr)
      const count = Number(countRaw) || 0
      if (!kw || count <= 0) continue
      mixSites += count
      const t = boms.find((b) => b.kw === kw)
      if (!t) {
        missing.add(kw)
        continue
      }
      for (const l of t.lines) qty.set(l.itemCode, (qty.get(l.itemCode) || 0) + l.qty * count)
    }
    bom = {
      lines: Array.from(qty.entries()).map(([itemCode, q]) => ({ itemCode, qty: q })),
      missingKw: Array.from(missing).sort((a, b) => a - b),
    }
    siteCount = mixSites
    fromCapacityMix = true
  } else {
    bom = { lines: [], missingKw: [] }
  }

  const sent = dispatchedQtyForLot(moves, dispatches, lotId)
  const lines = bom.lines.map((l) => {
    const dispatched = sent.get(l.itemCode) || 0
    return { itemCode: l.itemCode, required: l.qty, dispatched, remaining: Math.max(0, l.qty - dispatched) }
  })
  return { lot, lines, missingKw: bom.missingKw, sites: siteCount, fromCapacityMix }
}

export interface LotPlan extends Omit<LotNeed, 'lines'> {
  rows: BomRow[]
}

/**
 * All lots against the same stock (N-20). Every piece is given to one lot only: first to lots whose
 * Material Ready is already sent, then by allotment date. Orders of a lot serve that lot; general
 * orders are shared in the same sequence.
 */
export function planLots(lots: Lot[], bens: Beneficiary[], boms: BomTemplate[], moves: StockMove[], dispatches: Dispatch[], pos: PurchaseOrder[], warehouseId?: string): Map<string, LotPlan> {
  const free = new Map<string, number>()
  for (const m of moves) if (!warehouseId || m.warehouseId === warehouseId) free.set(m.itemCode, (free.get(m.itemCode) || 0) + (Number(m.qty) || 0))
  const total = new Map(free)
  const general = new Map<string, number>()
  const own = new Map<string, number>()
  for (const p of pos) {
    if (!isOnOrder(p)) continue
    for (const l of p.lines) {
      const [map, key] = p.lotId ? [own, `${p.lotId}|${l.itemCode}`] : [general, l.itemCode]
      map.set(key, (map.get(key) || 0) + (Number(l.qty) || 0))
    }
  }
  const take = (map: Map<string, number>, key: string, want: number) => {
    const got = Math.min(Math.max(0, map.get(key) || 0), Math.max(0, want))
    if (got) map.set(key, (map.get(key) || 0) - got)
    return got
  }
  const order = [...lots].sort((a, b) => Number(!a.materialReadyAt) - Number(!b.materialReadyAt) || (a.allotmentDate || '9999').localeCompare(b.allotmentDate || '9999') || a.id.localeCompare(b.id))
  const out = new Map<string, LotPlan>()
  for (const lot of order) {
    const { lines, ...need } = lotNeed(lot, bens, boms, moves, dispatches)
    const rows = lines.map((l) => {
      const reserved = take(free, l.itemCode, l.remaining)
      const ordered = own.get(`${lot.id}|${l.itemCode}`) || 0
      const onOrder = ordered + take(general, l.itemCode, l.remaining - reserved - ordered)
      return { ...l, stock: Math.max(0, total.get(l.itemCode) || 0), reserved, onOrder, shortfall: Math.max(0, l.remaining - reserved - onOrder) }
    })
    out.set(lot.id, { ...need, rows })
  }
  return out
}

/** The plan of one lot among all others. */
export const lotBomRows = (lot: Lot, lots: Lot[], bens: Beneficiary[], boms: BomTemplate[], moves: StockMove[], dispatches: Dispatch[], pos: PurchaseOrder[], warehouseId?: string): LotPlan =>
  planLots(lots.some((l) => l.id === lot.id) ? lots : [...lots, lot], bens, boms, moves, dispatches, pos, warehouseId).get(lot.id)!

/** Not ready: something is short, or a size has no BOM so its need is unknown (N-21). */
export const isLotShort = (p: Pick<LotPlan, 'rows' | 'missingKw'>) => p.missingKw.length > 0 || p.rows.some((r) => r.shortfall > 0)

/** Sizes without a BOM; 0 stands for sites whose kW is not known yet. */
export const missingKwText = (kw: number[]) =>
  [kw.some(Boolean) && `No BOM template for ${kw.filter(Boolean).join(', ')} kW`, kw.some((k) => !k) && 'Some sites have no sanctioned kW yet'].filter(Boolean).join('; ')

export interface ReadyScope {
  sites: number
  short: { itemCode: string; qty: number; stock: number }[]
  missingKw: number[]
}

/** Stock for the undispatched sites of a lot, without what is already promised to other lots by their Material Ready. */
export function materialReadiness(lot: Lot, lots: Lot[], bens: Beneficiary[], boms: BomTemplate[], moves: StockMove[]): { full: ReadyScope; part: ReadyScope } {
  const waiting = (l: Lot, approvedOnly?: boolean) => activeSites(bens, l.id).filter((b) => !b.dispatchedAt && (!approvedOnly || stageOf(b) === 'Awaiting Dispatch'))
  const promised = new Map<string, number>()
  for (const l of lots) {
    if (l.id === lot.id || !l.materialReadyAt) continue
    for (const x of bomForSites(waiting(l, l.materialReadyPartial), boms).lines) promised.set(x.itemCode, (promised.get(x.itemCode) || 0) + x.qty)
  }
  const check = (sites: Beneficiary[]): ReadyScope => {
    const bom = bomForSites(sites, boms)
    const short = bom.lines.map((l) => ({ ...l, stock: Math.max(0, stockBalance(moves, l.itemCode) - (promised.get(l.itemCode) || 0)) })).filter((l) => l.stock < l.qty)
    return { sites: sites.length, short, missingKw: bom.missingKw }
  }
  return { full: check(waiting(lot)), part: check(waiting(lot, true)) }
}

/** Why Material Ready cannot be sent (N-15). The page and the server use the same list. */
export function materialReadyProblems(lot: Lot, partial: boolean, r: { full: ReadyScope; part: ReadyScope }): string[] {
  const scope = partial ? r.part : r.full
  return [
    ...(lot.listLocked ? [] : ['The beneficiary list of this lot is not locked yet']),
    ...(scope.sites === 0 ? [partial ? 'No design-approved undispatched sites yet' : 'No undispatched sites in this lot'] : []),
    ...(scope.missingKw.length ? [missingKwText(scope.missingKw)] : []),
    ...scope.short.map((s) => `${s.itemCode}: need ${s.qty}, free in stock ${s.stock}`),
  ]
}

export function moduleQtyPerSite(kw: number, boms: BomTemplate[], items: ItemMaster[]): number {
  const t = boms.find((b) => b.kw === kw)
  if (!t) return 0
  return t.lines.filter((l) => items.find((i) => i.code === l.itemCode)?.category === 'Module').reduce((a, l) => a + l.qty, 0)
}

export { contractDispatchGate } from '@/lib/ula/rules'
