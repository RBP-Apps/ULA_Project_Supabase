// Pure rules shared with the server-side AI assistant (no 'use client').
import type { Beneficiary, BomTemplate, Dispatch, ItemMaster, Lot, PurchaseOrder, StockMinLevel, StockMove, StockReturn } from '@/lib/ula/types'
import type { Contract } from '@/lib/types'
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

export function openPoQty(pos: PurchaseOrder[], itemCode: string, lotId?: string): number {
  let n = 0
  for (const p of pos) {
    if (!isOpenPo(p)) continue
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
  stock: number
  onOrder: number
  shortfall: number
}

/** Lot BOM vs stock: uses imported beneficiaries, or falls back to D0 allotted capacityMix when no beneficiaries are imported yet. */
export function lotBomRows(
  lotId: string,
  bens: Beneficiary[],
  boms: BomTemplate[],
  moves: StockMove[],
  dispatches: Dispatch[],
  pos: PurchaseOrder[],
  warehouseId?: string,
  lot?: Lot
): { rows: BomRow[]; missingKw: number[]; sites: number; fromCapacityMix: boolean } {
  const sites = activeSites(bens, lotId)
  let bom: { lines: { itemCode: string; qty: number }[]; missingKw: number[] }
  let siteCount = sites.length
  let fromCapacityMix = false

  if (sites.length > 0) {
    bom = bomForSites(sites, boms)
  } else if (lot?.capacityMix && Object.values(lot.capacityMix).some((n) => Number(n) > 0)) {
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
  const rows = bom.lines.map((l) => {
    const dispatched = sent.get(l.itemCode) || 0
    const remaining = Math.max(0, l.qty - dispatched)
    const stock = Math.max(0, stockBalance(moves, l.itemCode, warehouseId || undefined))
    const onOrder = openPoQty(pos, l.itemCode, lotId)
    return { itemCode: l.itemCode, required: l.qty, dispatched, remaining, stock, onOrder, shortfall: Math.max(0, remaining - stock - onOrder) }
  })
  return { rows, missingKw: bom.missingKw, sites: siteCount, fromCapacityMix }
}

export function moduleQtyPerSite(kw: number, boms: BomTemplate[], items: ItemMaster[]): number {
  const t = boms.find((b) => b.kw === kw)
  if (!t) return 0
  return t.lines.filter((l) => items.find((i) => i.code === l.itemCode)?.category === 'Module').reduce((a, l) => a + l.qty, 0)
}

const REQUIRED_INSURANCE_COVERAGES = ['Transit', 'Storage', 'Erection', 'Third Party'] as const

export function contractDispatchGate(contract: Contract | undefined, today: string): string[] {
  if (!contract) return ['Lot is not linked to a contract package']
  const out: string[] = []

  // 1. GTP & Drawings approvals (Sec-5 cl. 12.11.4-12.11.5; PDF p.2 & p.5)
  if (contract.gtpStatus !== 'Approved') {
    out.push(`GTP not approved (status: ${contract.gtpStatus || 'Not Submitted'})`)
  }
  if (contract.drawingStatus !== 'Approved') {
    out.push(`Engineering drawings not approved (status: ${contract.drawingStatus || 'Not Submitted'})`)
  }

  // 2. PBG submitted & not expired (Sec-3 cl. 3.10)
  const bgs = Array.isArray(contract.bankGuarantees) && contract.bankGuarantees.length > 0
    ? contract.bankGuarantees
    : contract.pbgNumber || contract.pbgIssueDate || contract.pbgExpiryDate
    ? [{ bgType: 'PBG', status: contract.pbgStatus, expiryDate: contract.pbgExpiryDate }]
    : []
  const primaryPbg = bgs.find((bg) => bg.bgType === 'PBG') || bgs[0]
  if (!primaryPbg) {
    out.push('PBG (10%) not recorded yet')
  } else if (primaryPbg.expiryDate && primaryPbg.expiryDate < today) {
    out.push(`PBG expired on ${primaryPbg.expiryDate}`)
  } else if (!['Submitted', 'Approved', 'Active'].includes(String(primaryPbg.status || ''))) {
    out.push(`PBG not submitted/approved (status: ${primaryPbg.status || 'Pending'})`)
  }

  // 3. Valid non-expired Insurance covering all 4 mandatory coverages (Sec-1 cl. 2.0; Sec-4 cl. 11; Sec-5 cl. 12.2.7-12.2.8)
  const policies = Array.isArray(contract.insurancePolicies) && contract.insurancePolicies.length > 0
    ? contract.insurancePolicies
    : contract.insurancePolicyNumber || contract.insuranceProvider || contract.insuranceExpiryDate
    ? [{
        coverages: [...REQUIRED_INSURANCE_COVERAGES],
        status: contract.insuranceStatus,
        expiryDate: contract.insuranceExpiryDate,
      }]
    : []

  if (policies.length === 0) {
    out.push('Insurance policy missing (Transit, Storage, Erection, Third Party required)')
  } else {
    const activeCoverages = new Set<string>()
    for (const p of policies) {
      const isValid = p.status === 'Active' && (!p.expiryDate || p.expiryDate >= today)
      if (!isValid) continue
      for (const cov of p.coverages || []) activeCoverages.add(cov)
    }
    const missing = REQUIRED_INSURANCE_COVERAGES.filter((cov) => !activeCoverages.has(cov))
    if (missing.length > 0) {
      const anyExpired = policies.some((p) => p.expiryDate && p.expiryDate < today)
      if (anyExpired && activeCoverages.size === 0) {
        out.push('All insurance policies are expired — renew before dispatch')
      } else {
        out.push(`Active insurance missing coverage for: ${missing.join(', ')}`)
      }
    }
  }

  // 4. Pre-dispatch Inspection call submitted (Sec-5 cl. 12.11.4-12.11.5, 12.17.1)
  const inspDone = ['Submitted', 'Scheduled', 'Completed'].includes(String(contract.inspectionStatus || '')) &&
    Boolean(contract.inspectionSubmittedDate || contract.inspectionDate || contract.inspectionStatus === 'Completed')
  if (!inspDone) {
    out.push(`Pre-dispatch inspection call not submitted (status: ${contract.inspectionStatus || 'Pending'})`)
  }

  return out
}
