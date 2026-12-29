'use client'

// Domain hooks and write helpers shared by the ULA pages.
// All data is served from the in-memory store synchronized live with the backend database APIs.

import { useMemo } from 'react'
import type { Contract } from '../types'
import type {
  Beneficiary,
  Lot,
  InstallationPartner,
  Warehouse,
  ItemMaster,
  BomTemplate,
  WorkOrder,
  PurchaseOrder,
  StockMove,
  StockTransfer,
  StockReturn,
  StockCount,
  StockMinLevel,
  Dispatch,
} from './types'
import { useCollection, patch, patchMany, patchManyAsync, logActivity, getById, getAll } from './storage'
import { computeContractStatus } from '../contracts-store'
import { withLiveStatuses } from './rules'
import { indiaToday, nowIso, summarizeLot, useSettings, type LotSummary } from './workflow'

function sortByLatest<T extends { id: string; createdAt?: string; updatedAt?: string; serialNo?: string }>(
  list: T[]
): T[] {
  return [...list].sort(
    (a, b) =>
      (b.createdAt || b.updatedAt || '').localeCompare(a.createdAt || a.updatedAt || '') ||
      (b.serialNo || b.id).localeCompare(a.serialNo || a.id)
  )
}

// ---- contracts (served from database via /api/data/contracts, latest first) ----

/** Statuses that depend on dates are worked out on every read, so they stay right without saving the contract again. */
const liveContract = (c: Contract): Contract => {
  const live = withLiveStatuses(c)
  return { ...live, overallStatus: computeContractStatus(live) }
}

export function useContracts(): Contract[] {
  const raw = useCollection<Contract>('contracts')
  const day = indiaToday()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => sortByLatest(raw.map(liveContract)), [raw, day])
}

export function getContracts(): Contract[] {
  return typeof window === 'undefined' ? [] : sortByLatest(getAll<Contract>('contracts').map(liveContract))
}

// ---- collections (entity lists sorted latest-first so every dropdown starts with newest record) ----

export function useLots(): Lot[] {
  const raw = useCollection<Lot>('lots')
  return useMemo(() => sortByLatest(raw), [raw])
}
export const useBeneficiaries = () => useCollection<Beneficiary>('beneficiaries')
export function useIps(): InstallationPartner[] {
  const raw = useCollection<InstallationPartner>('ips')
  return useMemo(() => sortByLatest(raw), [raw])
}
export function useWarehouses(): Warehouse[] {
  const raw = useCollection<Warehouse>('warehouses')
  return useMemo(() => sortByLatest(raw), [raw])
}
export const useItems = () => useCollection<ItemMaster & { id: string }>('items')
export const useBomTemplates = () => useCollection<BomTemplate>('bomTemplates')
export function useWorkOrders(): WorkOrder[] {
  const raw = useCollection<WorkOrder>('workOrders')
  return useMemo(() => sortByLatest(raw), [raw])
}
export function usePurchaseOrders(): PurchaseOrder[] {
  const raw = useCollection<PurchaseOrder>('purchaseOrders')
  return useMemo(() => sortByLatest(raw), [raw])
}
export const useStockMoves = () => useCollection<StockMove>('stockMoves')
export const useStockTransfers = () => useCollection<StockTransfer>('stockTransfers')
export const useStockReturns = () => useCollection<StockReturn>('stockReturns')
export const useStockCounts = () => useCollection<StockCount>('stockCounts')
export const useStockMinLevels = () => useCollection<StockMinLevel>('stockMinLevels')
export function useDispatches(): Dispatch[] {
  const raw = useCollection<Dispatch>('dispatches')
  return useMemo(() => sortByLatest(raw), [raw])
}

/** Lot summaries (clock, value, LD, stage counts) recomputed from live database records using contract rate card. */
export function useLotSummaries(): LotSummary[] {
  const lots = useLots()
  const bens = useBeneficiaries()
  const contracts = useContracts()
  const settings = useSettings()
  return useMemo(() => {
    const cMap = new Map(contracts.map((c) => [c.id, c]))
    return lots.map((l) => summarizeLot(l, bens, settings, undefined, cMap.get(l.contractId)))
  }, [lots, bens, contracts, settings])
}

export function useLotMap() {
  const lots = useLots()
  return useMemo(() => new Map(lots.map((l) => [l.id, l])), [lots])
}

export function useIpMap() {
  const ips = useIps()
  return useMemo(() => new Map(ips.map((i) => [i.id, i])), [ips])
}

export function useContractMap() {
  const contracts = useContracts()
  return useMemo(() => new Map(contracts.map((c) => [c.id, c])), [contracts])
}

/** Single unified Contract & Compliance serial number (e.g. CTR-2026-0001) across all stages. */
export function useContractSerial() {
  const contracts = useContracts()
  const lots = useLots()
  const contractMap = useMemo(() => new Map(contracts.map((c) => [c.id, c])), [contracts])
  const lotMap = useMemo(() => new Map(lots.map((l) => [l.id, l])), [lots])
  return useMemo(
    () => ({
      forContract: (contractId?: string): string | undefined => {
        if (!contractId) return undefined
        const c = contractMap.get(contractId)
        return c ? c.serialNo || c.id : undefined
      },
      forLot: (lotId?: string): string | undefined => {
        if (!lotId) return undefined
        const lot = lotMap.get(lotId)
        if (!lot) return undefined
        const c = contractMap.get(lot.contractId)
        return c ? c.serialNo || c.id : undefined
      },
    }),
    [contractMap, lotMap]
  )
}

/** Non-hook helper for pure filter functions (e.g. QueueFilters). */
export function getContractSerialForLot(lotId?: string): string {
  if (!lotId || typeof window === 'undefined') return ''
  const lot = getById<Lot>('lots', lotId)
  if (!lot) return ''
  const c = getById<Contract>('contracts', lot.contractId)
  return c ? c.serialNo || c.id : ''
}

/** Deep global search helper across all linked beneficiary, lot, contract, IP, WO & execution fields. */
export function matchesBeneficiaryGlobalSearch(b: Beneficiary, query: string): boolean {
  const t = (query || '').trim().toLowerCase()
  if (!t) return true
  const lot = typeof window !== 'undefined' ? getById<Lot>('lots', b.lotId) : undefined
  const contract = lot && typeof window !== 'undefined' ? getById<Contract>('contracts', lot.contractId) : undefined
  const ip = b.ipId && typeof window !== 'undefined' ? getById<InstallationPartner>('ips', b.ipId) : undefined
  const wo = b.workOrderId && typeof window !== 'undefined' ? getById<WorkOrder>('workOrders', b.workOrderId) : undefined

  const haystack: unknown[] = [
    contract?.serialNo,
    contract?.id,
    contract?.packageCode,
    contract?.contractName,
    lot?.serialNo,
    lot?.lotNo,
    lot?.allotmentLetterNo,
    lot?.circle,
    ip?.name,
    wo?.woNo,
    b.id,
    b.serialNo,
    b.referenceNo,
    b.appNo,
    b.name,
    b.consumerNo,
    b.mobile,
    b.address,
    b.district,
    b.division,
    b.subDivision,
    b.aeName,
    b.sanctionedKw ? `${b.sanctionedKw}kw` : '',
    b.sanctionedKw,
    b.moduleMake,
    b.almmModel,
    b.inverterMake,
    b.inverterSerial,
    ...(b.moduleSerials || []),
    b.installation?.loggerId,
    b.installation?.simNo,
    b.installation?.inverterSerialScanned,
    b.survey?.status,
    b.survey?.surveyor,
    b.survey?.feasible,
    b.survey?.feasibilityRemarks,
    b.survey?.cspdclReview,
    b.design?.status,
    b.qc?.status,
    b.commissioning?.aeName,
    b.districtShare?.referenceNo,
    b.districtShare?.status,
  ]
  return haystack.some((val) => val !== null && val !== undefined && String(val).toLowerCase().includes(t))
}

// ---- writes ----

/** Update one beneficiary (sets updatedAt, persists to DB, writes an activity entry). */
export function updateBeneficiary(id: string, fn: (b: Beneficiary) => Beneficiary, by: string, action?: string): boolean {
  const ok = patch<Beneficiary>('beneficiaries', id, (b) => ({ ...fn(b), updatedAt: nowIso() }))
  if (ok && action) logActivity(by, 'Beneficiary', id, action)
  return ok
}

/** Update several beneficiaries in one batch DB write. */
export function updateBeneficiaries(ids: string[], fn: (b: Beneficiary) => Beneficiary, by: string, action?: string): boolean {
  const now = nowIso()
  const ok = patchMany<Beneficiary>('beneficiaries', ids, (b) => ({ ...fn(b), updatedAt: now }))
  if (ok && action) ids.forEach((id) => logActivity(by, 'Beneficiary', id, action))
  return ok
}

/** Update several beneficiaries in one batch DB write and await database confirmation. */
export async function updateBeneficiariesAsync(
  ids: string[],
  fn: (b: Beneficiary) => Beneficiary,
  by: string,
  action?: string
): Promise<boolean> {
  if (!ids.length) return true
  const now = nowIso()
  const ok = await patchManyAsync<Beneficiary>('beneficiaries', ids, (b) => ({ ...fn(b), updatedAt: now }))
  if (ok && action) ids.forEach((id) => logActivity(by, 'Beneficiary', id, action))
  return ok
}

export function getBeneficiary(id: string) {
  return getById<Beneficiary>('beneficiaries', id)
}

export function getLot(id: string) {
  return getById<Lot>('lots', id)
}
