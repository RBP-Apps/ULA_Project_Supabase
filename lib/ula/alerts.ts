'use client'

// React hook over the shared work-item rules in ./alerts-core.

import { useMemo } from 'react'
import type {
  Beneficiary,
  Lot,
  WorkOrder,
  PurchaseOrder,
  Dispatch,
  Docket,
  PaymentFollowUp,
  IpBill,
  CmcVisit,
  ComplaintTicket,
  MonitoringRecord,
} from './types'
import { useCollection } from './storage'
import { useContracts, useStockCounts, useStockMinLevels, useStockMoves, useStockTransfers } from './data'
import { useSettings } from './workflow'
import { buildWorkItems, type WorkItem } from './alerts-core'

export * from './alerts-core'

export function useWorkItems(): WorkItem[] {
  const lots = useCollection<Lot>('lots')
  const bens = useCollection<Beneficiary>('beneficiaries')
  const wos = useCollection<WorkOrder>('workOrders')
  const pos = useCollection<PurchaseOrder>('purchaseOrders')
  const dispatches = useCollection<Dispatch>('dispatches')
  const dockets = useCollection<Docket>('dockets')
  const payments = useCollection<PaymentFollowUp>('payments')
  const ipBills = useCollection<IpBill>('ipBills')
  const visits = useCollection<CmcVisit>('cmcVisits')
  const tickets = useCollection<ComplaintTicket>('tickets')
  const monitoring = useCollection<MonitoringRecord>('monitoring')
  const contracts = useContracts()
  const moves = useStockMoves()
  const minLevels = useStockMinLevels()
  const transfers = useStockTransfers()
  const counts = useStockCounts()
  const settings = useSettings()
  return useMemo(
    () => buildWorkItems({ lots, bens, wos, pos, dispatches, dockets, payments, ipBills, visits, tickets, monitoring, contracts, settings, moves, minLevels, transfers, counts }),
    [lots, bens, wos, pos, dispatches, dockets, payments, ipBills, visits, tickets, monitoring, contracts, settings, moves, minLevels, transfers, counts]
  )
}
