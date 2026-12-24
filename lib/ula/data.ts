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
  Dispatch,
} from './types'
import { useCollection, patch, patchMany, patchManyAsync, logActivity, getById, getAll } from './storage'
import { nowIso, summarizeLot, useSettings, type LotSummary } from './workflow'

// ---- contracts (served from database via /api/data/contracts) ----

export function useContracts(): Contract[] {
  return useCollection<Contract>('contracts')
}

export function getContracts(): Contract[] {
  return typeof window === 'undefined' ? [] : getAll<Contract>('contracts')
}

// ---- collections ----

export const useLots = () => useCollection<Lot>('lots')
export const useBeneficiaries = () => useCollection<Beneficiary>('beneficiaries')
export const useIps = () => useCollection<InstallationPartner>('ips')
export const useWarehouses = () => useCollection<Warehouse>('warehouses')
export const useItems = () => useCollection<ItemMaster & { id: string }>('items')
export const useBomTemplates = () => useCollection<BomTemplate>('bomTemplates')
export const useWorkOrders = () => useCollection<WorkOrder>('workOrders')
export const usePurchaseOrders = () => useCollection<PurchaseOrder>('purchaseOrders')
export const useStockMoves = () => useCollection<StockMove>('stockMoves')
export const useDispatches = () => useCollection<Dispatch>('dispatches')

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
