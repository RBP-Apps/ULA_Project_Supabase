// Centralized Pending, Overdue & Blocked Process Action Engine.
// Pure rules over live database records — zero hardcoded statuses, zero browser storage.

import type {
  Beneficiary,
  CmcVisit,
  ComplaintTicket,
  Dispatch,
  Docket,
  IpBill,
  Lot,
  MonitoringRecord,
  PaymentFollowUp,
  PurchaseOrder,
  Settings,
  UlaRole,
  WorkOrder,
} from './types'
import type { Contract } from '../types'
import { isPagePermitted, isTabPermitted } from '../permissions'
import { indiaDay,
  fmtDate,
  fmtDateTime,
  addDays,
  addWorkingDays,
  commissioningGate,
  daysBetween,
  designGate,
  hoursSince,
  installationGate,
  isCommissioned,
  jirGate,
  portalGate,
  stageOf,
  summarizeLot,
  surveyGate,
  today,
} from './workflow-core'

export type ProcessActionStatus = 'blocked' | 'overdue' | 'action-required' | 'pending'

export interface ProcessAction {
  id: string
  status: ProcessActionStatus
  /** 1 = blocked, 2 = overdue, 3 = action-required, 4 = pending */
  priority: 1 | 2 | 3 | 4
  label: string
  title: string
  reason: string
  responsibleRole: UlaRole
  dueDate?: string
  nextAction: string
  missingItems?: string[]
  basePath: string
  tab?: string
  recordId: string
  lotId?: string
  module: string
  href: string
}

export const PROCESS_ACTION_LABELS: Record<ProcessActionStatus, string> = {
  blocked: 'Resolve Blocked Process',
  overdue: 'Resolve Overdue Task',
  'action-required': 'Action Required',
  pending: 'Complete Pending Process',
}

export const PROCESS_PRIORITY: Record<ProcessActionStatus, 1 | 2 | 3 | 4> = {
  blocked: 1,
  overdue: 2,
  'action-required': 3,
  pending: 4,
}

export function buildProcessLink(
  basePath: string,
  opts?: { tab?: string; focus?: string; status?: ProcessActionStatus }
): string {
  const qs = new URLSearchParams()
  if (opts?.tab) qs.set('tab', opts.tab)
  if (opts?.focus) qs.set('focus', opts.focus)
  if (opts?.status) qs.set('pa', opts.status)
  const str = qs.toString()
  return str ? `${basePath}?${str}` : basePath
}

export function canActOnProcess(
  action: Pick<ProcessAction, 'basePath' | 'tab'>,
  allowedPages?: string[],
  isAdmin?: boolean
): boolean {
  if (!isPagePermitted(action.basePath, allowedPages, isAdmin)) return false
  if (action.tab && !isTabPermitted(action.basePath, action.tab, allowedPages, isAdmin)) return false
  return true
}

export interface ProcessActionInputs {
  contracts: Contract[]
  lots: Lot[]
  bens: Beneficiary[]
  wos: WorkOrder[]
  pos: PurchaseOrder[]
  dispatches: Dispatch[]
  dockets: Docket[]
  payments: PaymentFollowUp[]
  ipBills: IpBill[]
  visits: CmcVisit[]
  tickets: ComplaintTicket[]
  monitoring: MonitoringRecord[]
  settings: Settings
}

function mk(
  params: Omit<ProcessAction, 'priority' | 'label' | 'href'> & { href?: string }
): ProcessAction {
  const priority = PROCESS_PRIORITY[params.status]
  const label = PROCESS_ACTION_LABELS[params.status]
  const href =
    params.href ||
    buildProcessLink(params.basePath, {
      tab: params.tab,
      focus: params.recordId,
      status: params.status,
    })
  return { ...params, priority, label, href }
}

export function buildProcessActions(x: ProcessActionInputs, asOf = today()): ProcessAction[] {
  const out: ProcessAction[] = []
  const sla = x.settings.sla
  const lotMap = new Map(x.lots.map((l) => [l.id, l]))
  const contractMap = new Map(x.contracts.map((c) => [c.id, c]))
  const requiredCoverages = ['Transit', 'Storage', 'Erection', 'Third Party'] as const

  // ---------------- 1. Contracts & Compliance ----------------
  for (const c of x.contracts) {
    const labelRef = c.packageCode || c.contractName
    const missing: string[] = []
    let hasBlocked = false
    let hasOverdue = false
    let earliestDue = ''

    const trackDue = (d?: string) => {
      if (d && (!earliestDue || d < earliestDue)) earliestDue = d
    }

    if (c.loaDate && c.loaAcceptanceStatus !== 'Accepted') {
      const due = addDays(c.loaDate, 3)
      trackDue(due)
      missing.push('LOA Acceptance (within 3 days)')
      if (due < asOf) hasOverdue = true
    }

    const bgs = Array.isArray(c.bankGuarantees) && c.bankGuarantees.length
      ? c.bankGuarantees
      : c.pbgExpiryDate || c.pbgNumber
      ? [{ bgType: 'PBG', bgNumber: c.pbgNumber, expiryDate: c.pbgExpiryDate, status: c.pbgStatus }]
      : []
    const primaryPbg = bgs.find((b) => b.bgType === 'PBG') || bgs[0]
    if (!primaryPbg) {
      missing.push('PBG (10% · 5 yr + 1 yr claim)')
      if (c.loaDate) {
        const due = addDays(c.loaDate, 10)
        trackDue(due)
        if (due < asOf) hasOverdue = true
      }
    } else if (primaryPbg.expiryDate && primaryPbg.expiryDate < asOf) {
      hasBlocked = true
      trackDue(primaryPbg.expiryDate)
      missing.push(`PBG expired on ${fmtDate(primaryPbg.expiryDate)}`)
    } else if (!['Submitted', 'Approved', 'Active'].includes(String(primaryPbg.status || ''))) {
      missing.push('PBG submission pending')
      if (c.loaDate) {
        const due = addDays(c.loaDate, 10)
        trackDue(due)
        if (due < asOf) hasOverdue = true
      }
    }

    if (c.gtpStatus !== 'Approved') {
      hasBlocked = true
      missing.push(`GTP approval (${c.gtpStatus || 'Not Submitted'})`)
    }
    if (c.drawingStatus !== 'Approved') {
      hasBlocked = true
      missing.push(`Engineering drawings approval (${c.drawingStatus || 'Not Submitted'})`)
    }

    const policies = Array.isArray(c.insurancePolicies) && c.insurancePolicies.length
      ? c.insurancePolicies
      : c.insuranceExpiryDate || c.insurancePolicyNumber
      ? [{ coverages: [...requiredCoverages], status: c.insuranceStatus, expiryDate: c.insuranceExpiryDate }]
      : []
    const covered = new Set<string>()
    for (const p of policies) {
      if (p.status === 'Active' && (!p.expiryDate || p.expiryDate >= asOf)) {
        for (const cov of p.coverages || []) covered.add(cov)
      }
    }
    const missingCov = requiredCoverages.filter((cov) => !covered.has(cov))
    if (missingCov.length > 0) {
      hasBlocked = true
      missing.push(`Insurance missing: ${missingCov.join(', ')}`)
    }

    const inspDone =
      ['Submitted', 'Scheduled', 'Completed'].includes(String(c.inspectionStatus || '')) &&
      Boolean(c.inspectionSubmittedDate || c.inspectionDate || c.inspectionStatus === 'Completed')
    if (!inspDone && c.loaDate) {
      const due = c.inspectionDueDate || addDays(c.loaDate, 21)
      trackDue(due)
      missing.push('Pre-dispatch inspection call (15-day notice)')
      if (due < asOf) hasOverdue = true
    }

    if (missing.length > 0) {
      const status: ProcessActionStatus = hasBlocked ? 'blocked' : hasOverdue ? 'overdue' : 'pending'
      out.push(
        mk({
          id: `ctr-${c.id}`,
          status,
          module: 'Contract & Compliance',
          recordId: c.id,
          basePath: `/contract-compliance/${c.id}`,
          title: `Contract ${labelRef}`,
          reason: missing[0],
          responsibleRole: 'Project Head',
          dueDate: earliestDue,
          nextAction: `Open contract record and complete ${missing.length} pending compliance item(s).`,
          missingItems: missing,
        })
      )
    }
  }

  // ---------------- 2. Lots ----------------
  for (const lot of x.lots) {
    const s = summarizeLot(lot, x.bens, x.settings, asOf, contractMap.get(lot.contractId))
    if (!lot.listLocked) {
      out.push(
        mk({
          id: `lot-lock-${lot.id}`,
          status: s.sites === 0 ? 'blocked' : 'action-required',
          module: 'Lots & Beneficiaries',
          recordId: lot.id,
          lotId: lot.id,
          basePath: `/lots/${lot.id}`,
          title: `Lot ${lot.lotNo}`,
          reason: s.sites === 0 ? 'No beneficiaries imported yet' : 'Beneficiary list imported but not locked',
          responsibleRole: 'Project Coordinator',
          dueDate: lot.allotmentDate,
          nextAction: s.sites === 0 ? 'Import the CSPDCL Excel/CSV beneficiary list and lock it.' : 'Verify list against allotment letter and click Lock list.',
          missingItems: [s.sites === 0 ? 'Beneficiary Excel/CSV import' : 'Lock beneficiary list (Sec-1 cl. 2.4)'],
        })
      )
      continue
    }

    const pendingCorr = (lot.correctionRequests || []).filter((r) => r.status === 'Pending')
    if (pendingCorr.length > 0) {
      out.push(
        mk({
          id: `lot-corr-${lot.id}`,
          status: 'action-required',
          module: 'Lots & Beneficiaries',
          recordId: lot.id,
          lotId: lot.id,
          basePath: `/lots/${lot.id}`,
          title: `Lot ${lot.lotNo} correction requests`,
          reason: `${pendingCorr.length} locked-list correction request(s) awaiting approval`,
          responsibleRole: 'Project Head',
          dueDate: asOf,
          nextAction: 'Review field diff and approve or reject each correction request.',
          missingItems: pendingCorr.map((r) => `${r.type}: ${r.beneficiaryLabel}`),
        })
      )
    }

    const unassigned = x.bens.filter((b) => b.lotId === lot.id && !b.workOrderId && stageOf(b) !== 'Dropped').length
    if (unassigned > 0) {
      out.push(
        mk({
          id: `lot-wo-${lot.id}`,
          status: 'blocked',
          module: 'Work Orders',
          recordId: lot.id,
          lotId: lot.id,
          basePath: '/work-orders',
          title: `Lot ${lot.lotNo}: unassigned sites`,
          reason: `${unassigned} site(s) blocked without an IP work order`,
          responsibleRole: 'Project Coordinator',
          dueDate: addDays(lot.allotmentDate, 1),
          nextAction: 'Issue Work Order(s) to assign all remaining sites to Installation Partners.',
          missingItems: [`${unassigned} site(s) have no work order or installation partner`],
        })
      )
    }

    if (!lot.feasibilityReportDate && s.activeSites > 0) {
      const overdue = asOf > s.d5
      out.push(
        mk({
          id: `lot-feas-${lot.id}`,
          status: overdue ? 'overdue' : 'pending',
          module: 'Survey',
          recordId: lot.id,
          lotId: lot.id,
          basePath: '/survey',
          tab: 'Lot feasibility reports',
          title: `Feasibility report: Lot ${lot.lotNo}`,
          reason: overdue ? `D5 feasibility deadline (${fmtDate(s.d5)}) passed` : `${s.surveyPending} survey(s) pending for D5 report`,
          responsibleRole: 'Survey team / IP surveyor',
          dueDate: s.d5,
          nextAction: 'Complete surveys and record feasibility report submission to CSPDCL.',
          missingItems: s.surveyPending > 0 ? [`${s.surveyPending} beneficiary survey(s) pending`] : ['Submit D5 feasibility report date'],
        })
      )
    }

    if (!lot.materialReadyAt && !s.allCommissioned && s.activeSites > 0) {
      const target = addDays(lot.allotmentDate, sla.materialReadyTargetDay)
      out.push(
        mk({
          id: `lot-mat-${lot.id}`,
          status: asOf > target ? 'overdue' : 'pending',
          module: 'Material Planning & Purchase',
          recordId: lot.id,
          lotId: lot.id,
          basePath: '/material-purchase',
          tab: 'Material Ready',
          title: `Material Ready: Lot ${lot.lotNo}`,
          reason: asOf > target ? `Past D${sla.materialReadyTargetDay} target date` : 'Stock/PO readiness not confirmed yet',
          responsibleRole: 'Purchase / Stores',
          dueDate: target,
          nextAction: 'Resolve BOM shortfall via PO/GRN and send Material Ready.',
        })
      )
    }

    const docket = x.dockets.find((d) => d.lotId === lot.id)
    if (s.allCommissioned && docket?.status !== 'Submitted') {
      const lastComm =
        x.bens
          .filter((b) => b.lotId === lot.id && isCommissioned(b, x.settings))
          .map((b) => b.commissioning.commissionedDate)
          .sort()
          .pop() || asOf
      const due = addDays(lastComm, sla.docketDays)
      out.push(
        mk({
          id: `lot-docket-${lot.id}`,
          status: asOf > due ? 'overdue' : 'action-required',
          module: 'Lot Docket & Billing',
          recordId: lot.id,
          lotId: lot.id,
          basePath: '/invoicing',
          tab: asOf > due ? 'Docket late' : 'Ready to bill',
          title: `Lot ${lot.lotNo} docket`,
          reason: asOf > due ? 'All sites commissioned — docket submission overdue' : 'All sites commissioned — ready to bill',
          responsibleRole: 'Billing / Accounts',
          dueDate: due,
          nextAction: 'Build hard-bound docket, generate invoice, and record inward submission.',
        })
      )
    }
  }

  // ---------------- 3. Work Orders ----------------
  for (const w of x.wos) {
    if (w.status === 'Issued') {
      const hrs = hoursSince(w.issuedAt)
      const late = hrs > sla.workOrderAcceptHours
      out.push(
        mk({
          id: `wo-acc-${w.id}`,
          status: late ? 'overdue' : 'action-required',
          module: 'Work Orders',
          recordId: w.id,
          lotId: w.lotId,
          basePath: '/work-orders',
          title: `Work order ${w.woNo}`,
          reason: late ? `Unaccepted for ${Math.floor(hrs)}h (SLA ${sla.workOrderAcceptHours}h)` : 'Awaiting IP acceptance',
          responsibleRole: 'IP (Installation Partner)',
          dueDate: addDays(indiaDay(w.issuedAt), Math.ceil(sla.workOrderAcceptHours / 24)),
          nextAction: 'Accept or decline this work order so execution can begin.',
        })
      )
    }
  }

  // ---------------- 4. Beneficiary Workflow Stages ----------------
  for (const b of x.bens) {
    const lot = lotMap.get(b.lotId)
    if (!lot || !lot.listLocked) continue
    const st = stageOf(b)
    if (st === 'Commissioned' || st === 'Dropped') continue

    const D0 = lot.allotmentDate
    const noWo = !b.workOrderId || !b.ipId || !x.wos.some((w) => w.id === b.workOrderId && w.status !== 'Declined')

    switch (st) {
      case 'Survey': {
        const due = addDays(D0, sla.surveyDays)
        const missing = noWo ? ['Assign site to an IP Work Order first'] : surveyGate(b, lot)
        const status: ProcessActionStatus = noWo ? 'blocked' : asOf > due ? 'overdue' : 'pending'
        out.push(
          mk({
            id: `ben-srv-${b.id}`,
            status,
            module: 'Survey',
            recordId: b.id,
            lotId: lot.id,
            basePath: noWo ? '/work-orders' : '/survey',
            tab: noWo ? undefined : b.survey.status === 'Submitted' ? 'Awaiting review' : 'To survey',
            title: `${b.name} (${lot.lotNo})`,
            reason: noWo ? 'Blocked — no active IP Work Order' : asOf > due ? `Survey past D${sla.surveyDays} deadline` : b.survey.status === 'Returned' ? `Returned: ${b.survey.returnReason || 'correction needed'}` : 'Site survey pending',
            responsibleRole: noWo ? 'Project Coordinator' : 'Survey team / IP surveyor',
            dueDate: due,
            nextAction: noWo ? 'Issue a Work Order to assign this site.' : 'Complete survey details, photos, signature, and submit.',
            missingItems: missing,
          })
        )
        break
      }
      case 'CSPDCL Review':
        out.push(
          mk({
            id: `ben-rev-${b.id}`,
            status: 'action-required',
            module: 'Survey',
            recordId: b.id,
            lotId: lot.id,
            basePath: '/survey',
            tab: 'CSPDCL review',
            title: `${b.name} (Non-feasible)`,
            reason: 'Awaiting CSPDCL feasibility review decision',
            responsibleRole: 'Liaison team (district)',
            dueDate: '',
            nextAction: 'Record CSPDCL Approve or Reject decision.',
            missingItems: ['CSPDCL review status & date'],
          })
        )
        break
      case 'Design': {
        const due = addDays(D0, sla.designTargetDay)
        const missing = designGate(b)
        out.push(
          mk({
            id: `ben-des-${b.id}`,
            status: asOf > due ? 'overdue' : 'pending',
            module: 'Design & Simulation',
            recordId: b.id,
            lotId: lot.id,
            basePath: '/design',
            tab: b.design.status === 'Submitted' ? 'Awaiting approval' : 'To design',
            title: `${b.name} (${lot.lotNo})`,
            reason: asOf > due ? `Design past D${sla.designTargetDay} target` : b.design.status === 'Submitted' ? 'Design awaiting approval' : 'Design & simulation pending',
            responsibleRole: 'Engineering',
            dueDate: due,
            nextAction: b.design.status === 'Submitted' ? 'Approve or return the simulation report.' : 'Upload layout & PVsyst/Helioscope report.',
            missingItems: missing,
          })
        )
        break
      }
      case 'Awaiting Dispatch': {
        const due = addDays(D0, sla.materialReadyTargetDay + 1)
        const blocked = !lot.materialReadyAt
        out.push(
          mk({
            id: `ben-dsp-${b.id}`,
            status: blocked ? 'blocked' : asOf > due ? 'overdue' : 'pending',
            module: 'Dispatch & Receiving',
            recordId: b.id,
            lotId: lot.id,
            basePath: blocked ? '/material-purchase' : '/dispatch',
            tab: blocked ? 'Material Ready' : 'Dispatch Plan',
            title: `${b.name} (${lot.lotNo})`,
            reason: blocked ? 'Blocked — Material Ready not sent for this lot' : asOf > due ? 'Dispatch overdue' : 'Awaiting dispatch plan & loading',
            responsibleRole: blocked ? 'Purchase / Stores' : 'Dispatch team',
            dueDate: due,
            nextAction: blocked ? 'Send Material Ready after clearing stock/PO shortfall.' : 'Plan vehicle, scan serials, and dispatch.',
          })
        )
        break
      }
      case 'In Transit': {
        const hrs = b.dispatchedAt ? hoursSince(b.dispatchedAt) : 0
        const due = b.dispatchedAt ? addDays(indiaDay(b.dispatchedAt), Math.ceil(sla.vehicleReceiveHours / 24)) : ''
        const late = hrs > sla.vehicleReceiveHours
        out.push(
          mk({
            id: `ben-rcv-${b.id}`,
            status: late ? 'overdue' : 'pending',
            module: 'Dispatch & Receiving',
            recordId: b.id,
            lotId: lot.id,
            basePath: '/dispatch',
            tab: 'Receiving',
            title: `${b.name} (${lot.lotNo})`,
            reason: late ? `Vehicle not received after ${Math.floor(hrs)}h` : 'Material in transit to IP/store',
            responsibleRole: 'IP (Installation Partner)',
            dueDate: due,
            nextAction: 'Acknowledge material receipt and log any shortage/damage.',
          })
        )
        break
      }
      case 'Installation': {
        const due = addDays(D0, sla.installEndTargetDay)
        const rejected = b.qc.status === 'Rejected'
        const missing = installationGate(b, x.settings)
        out.push(
          mk({
            id: `ben-inst-${b.id}`,
            status: rejected || asOf > due ? 'overdue' : 'pending',
            module: 'Installation',
            recordId: b.id,
            lotId: lot.id,
            basePath: '/installation',
            tab: rejected ? 'Rejected by QC' : b.installation.status === 'In Progress' ? 'In progress' : 'To start',
            title: `${b.name} (${lot.lotNo})`,
            reason: rejected ? 'QC rejected — rework required' : asOf > due ? `Installation past D${sla.installEndTargetDay} target` : 'Installation incomplete',
            responsibleRole: 'IP (Installation Partner)',
            dueDate: due,
            nextAction: rejected ? 'Fix QC observations and resubmit installation.' : 'Complete checklist, serial re-scan, photos & signature.',
            missingItems: missing.slice(0, 6),
          })
        )
        break
      }
      case 'QC': {
        const due = b.installation.submittedAt ? addDays(indiaDay(b.installation.submittedAt), Math.ceil(sla.qcHours / 24)) : ''
        out.push(
          mk({
            id: `ben-qc-${b.id}`,
            status: due && asOf > due ? 'overdue' : 'action-required',
            module: 'QC',
            recordId: b.id,
            lotId: lot.id,
            basePath: '/qc',
            tab: 'Pending',
            title: `${b.name} (${lot.lotNo})`,
            reason: due && asOf > due ? 'QC review overdue (> 24h)' : 'Installation submitted — awaiting QC',
            responsibleRole: 'QC team',
            dueDate: due,
            nextAction: 'Inspect photos/checklist and mark Passed or Rejected.',
          })
        )
        break
      }
      case 'Portal Update': {
        const pass = [...b.qc.history].reverse().find((h) => h.result === 'Passed')
        const due = pass ? addWorkingDays(indiaDay(pass.at), sla.portalUploadWorkingDays) : ''
        out.push(
          mk({
            id: `ben-prt-${b.id}`,
            status: due && asOf > due ? 'overdue' : 'pending',
            module: 'Portal Update',
            recordId: b.id,
            lotId: lot.id,
            basePath: '/portal-update',
            tab: 'Pending',
            title: `${b.name} (${lot.lotNo})`,
            reason: due && asOf > due ? 'Portal sync overdue' : 'QC passed — portal upload pending',
            responsibleRole: 'Portal / Sync team',
            dueDate: due,
            nextAction: 'Upload site details, serials, DCR & bill on National Portal.',
            missingItems: portalGate(b),
          })
        )
        break
      }
      case 'Inspection': {
        const due = b.portal.uploadedAt ? addWorkingDays(indiaDay(b.portal.uploadedAt), sla.cspdclInspectDays) : ''
        out.push(
          mk({
            id: `ben-jcr-${b.id}`,
            status: due && asOf > due ? 'overdue' : 'pending',
            module: 'JCR Status',
            recordId: b.id,
            lotId: lot.id,
            basePath: '/jcr-status',
            tab: 'Pending inspection',
            title: `${b.name} (${lot.lotNo})`,
            reason: due && asOf > due ? 'CSPDCL inspection over Annex G days' : 'Inspection & signed JIR pending',
            responsibleRole: 'Liaison team (district)',
            dueDate: due,
            nextAction: 'Record inspection date, AE name, and upload signed JIR.',
            missingItems: jirGate(b),
          })
        )
        break
      }
      case 'Commissioning': {
        const due = b.commissioning.inspectionDate
          ? addWorkingDays(b.commissioning.inspectionDate, sla.cspdclMeterDays + sla.cspdclCommissionDays)
          : ''
        out.push(
          mk({
            id: `ben-com-${b.id}`,
            status: due && asOf > due ? 'overdue' : 'pending',
            module: 'Inspection & Commissioning',
            recordId: b.id,
            lotId: lot.id,
            basePath: '/commissioning',
            tab: 'Pending',
            title: `${b.name} (${lot.lotNo})`,
            reason: due && asOf > due ? 'Commissioning overdue (Annex G)' : 'Metering / certificate pending',
            responsibleRole: 'Liaison team (district)',
            dueDate: due,
            nextAction: 'Record net-meter date, PR >= 75%, and signed certificate.',
            missingItems: commissioningGate(b, x.settings),
          })
        )
        break
      }
    }
  }

  // ---------------- 5. Payments, IP Bills & CMC ----------------
  for (const p of x.payments) {
    if (p.closed) continue
    const dates = [...p.movements.map((m) => m.date), ...p.receipts.map((r) => r.date)].sort()
    const last = dates.pop()
    if (!last) continue
    const due = addDays(last, sla.paymentIdleDays)
    if (asOf > due) {
      out.push(
        mk({
          id: `pay-${p.id}`,
          status: 'overdue',
          module: 'Payment Tracker',
          recordId: p.id,
          lotId: p.lotId,
          basePath: '/payment-tracker',
          tab: 'Weekly follow-up',
          title: `Payment follow-up (${lotMap.get(p.lotId)?.lotNo || p.lotId})`,
          reason: `Idle since ${last} (> ${sla.paymentIdleDays} days)`,
          responsibleRole: 'Billing / Accounts',
          dueDate: due,
          nextAction: 'Log latest desk movement, query reply, or bank receipt.',
        })
      )
    }
  }

  for (const bill of x.ipBills) {
    if (bill.status !== 'Submitted') continue
    const at = indiaDay(bill.submittedAt || bill.billDate)
    const due = addDays(at, 7)
    out.push(
      mk({
        id: `ipb-${bill.id}`,
        status: asOf > due ? 'overdue' : 'action-required',
        module: 'IP Payment',
        recordId: bill.id,
        basePath: '/ip-payment',
        tab: 'Bills',
        title: `IP bill ${bill.billNo}`,
        reason: asOf > due ? 'Approval pending > 7 days' : 'Submitted bill awaiting approval',
        responsibleRole: 'Billing / Accounts',
        dueDate: due,
        nextAction: 'Verify commissioned sites and approve/reject bill.',
      })
    )
  }

  for (const t of x.tickets) {
    if (t.status === 'Closed') continue
    const due = addDays(indiaDay(t.openedAt), Math.ceil(sla.ticketCloseHours / 24))
    out.push(
      mk({
        id: `tkt-${t.id}`,
        status: asOf > due ? 'overdue' : 'action-required',
        module: 'CMC & Service',
        recordId: t.id,
        basePath: '/cmc',
        tab: 'Complaints',
        title: `Complaint ${t.ticketNo}`,
        reason: asOf > due ? `Open past ${sla.ticketCloseHours}h SLA` : t.description.slice(0, 80),
        responsibleRole: 'O&M team',
        dueDate: due,
        nextAction: 'Resolve complaint and log closing details.',
      })
    )
  }

  for (const m of x.monitoring) {
    if (m.lastDataAt && hoursSince(m.lastDataAt) > 24) {
      out.push(
        mk({
          id: `mon-${m.id}`,
          status: 'overdue',
          module: 'System Info',
          recordId: m.id,
          basePath: '/system-info',
          title: `Site not reporting`,
          reason: `No logger data for > 24h (last: ${fmtDateTime(m.lastDataAt)})`,
          responsibleRole: 'O&M team',
          dueDate: indiaDay(m.lastDataAt),
          nextAction: 'Check M2M SIM recharge and logger connectivity.',
        })
      )
    }
  }

  // Always sort Blocked -> Overdue -> Action Required -> Pending, then earliest due date
  return out.sort(
    (a, b) =>
      a.priority - b.priority ||
      (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99')
  )
}
