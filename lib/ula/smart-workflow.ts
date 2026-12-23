'use client'

// Rule-based Smart Workflow Guidance engine driven strictly by live database records,
// existing business rules (complianceItems, stageOf, contractDispatchGate, lotBilling),
// and the logged-in user's backend-verified role and page permissions.

import { useMemo } from 'react'
import { useAuth } from '@/lib/auth-context'
import { useMyRole } from '@/components/ula/users/roles'
import { complianceItems } from '@/lib/contracts-store'
import {
  useBeneficiaries,
  useBomTemplates,
  useContracts,
  useDispatches,
  useIps,
  useItems,
  useLots,
  useLotSummaries,
  usePurchaseOrders,
  useWarehouses,
  useWorkOrders,
} from '@/lib/ula/data'
import { useCollection, useDbStatus } from '@/lib/ula/storage'
import { isCommissioned, stageOf, today, daysBetween, hoursSince, useSettings } from '@/lib/ula/workflow'
import { contractDispatchGate } from '@/components/ula/material/stock'
import { lotBilling } from '@/components/ula/billing/docket-logic'
import { paymentStats } from '@/components/ula/payments/payment-logic'
import type { Docket, PaymentFollowUp, UlaRole } from '@/lib/ula/types'

export type WorkflowStageStatus = 'completed' | 'current' | 'pending' | 'blocked' | 'upcoming'

export interface WorkflowStageState {
  id: string
  stepNumber: number
  label: string
  shortLabel: string
  href: string
  ownerRole: UlaRole
  status: WorkflowStageStatus
  authorized: boolean
  done: number
  total: number
  pct: number
  actionTitle: string
  whyRequired: string
  howToComplete: string[]
  missing: string[]
  blockers: string[]
  targetSelector: string
  targetHint: string
}

export interface NextActionRecord {
  refNo: string
  recordTitle: string
  currentStage: string
  nextStage: string
  requiredAction: string
  ownerRole: UlaRole
  authorized: boolean
  pendingDuration: string
  requiredDocs: string[]
  href: string
  targetSelector: string
  tabHint?: string
  status: WorkflowStageStatus
}

export interface TourStep {
  id: string
  title: string
  body: string
  selector: string
}

export interface SmartWorkflowSnapshot {
  stages: WorkflowStageState[]
  progressPct: number
  completedCount: number
  blockedCount: number
  pendingCount: number
  currentStage: WorkflowStageState | null
  recommendedStage: WorkflowStageState | null
  nextActionRecord: NextActionRecord | null
  allCompleted: boolean
  isLoading: boolean
  dbError: string | null
  userRoleLabel: string
  isAdmin: boolean
  activePageStage: WorkflowStageState | null
}

// ---------------- Lightweight in-memory Guide Me event bus ----------------

export type GuideCommand =
  | { type: 'open-card' }
  | { type: 'start-spotlight'; stageId?: string }
  | { type: 'highlight-element'; selector: string; title: string; text: string; route?: string; actionLabel?: string }
  | { type: 'start-tour'; route?: string }
  | { type: 'toggle-guidance'; enabled: boolean }
  | { type: 'restart' }

type GuideListener = (cmd: GuideCommand) => void
const guideListeners = new Set<GuideListener>()

export function subscribeGuideCommands(fn: GuideListener) {
  guideListeners.add(fn)
  return () => {
    guideListeners.delete(fn)
  }
}

export function emitGuideCommand(cmd: GuideCommand) {
  guideListeners.forEach((fn) => fn(cmd))
}

// ---------------- Authorization helper ----------------

function isPathAllowed(path: string, allowedPages: string[] | undefined, isAdmin: boolean): boolean {
  if (isAdmin) return true
  if (!allowedPages || allowedPages.length === 0 || allowedPages.includes('*')) return true
  if (path === '/dashboard' || path === '/guidance') return true
  return allowedPages.some((p) => path === p || path.startsWith(`${p}/`))
}

function clampPct(done: number, total: number): number {
  if (total <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)))
}

// ---------------- Module-level helpers ----------------

function formatPendingDuration(dateStr?: string): string {
  if (!dateStr) return 'Active now'
  if (dateStr.includes('T')) {
    const hrs = Math.max(0, Math.round(hoursSince(dateStr)))
    if (hrs < 24) return `${hrs}h pending`
    return `${Math.floor(hrs / 24)}d pending`
  }
  const d = Math.max(0, daysBetween(dateStr, today()))
  if (d === 0) return 'Today'
  return `${d}d pending`
}

/** Build role-aware interactive Guided Tour steps for the current page. */
export function getPageTourSteps(
  pathname: string,
  activeStage: WorkflowStageState | null,
  recommendedStage: WorkflowStageState | null
): TourStep[] {
  const stageName = activeStage?.label || recommendedStage?.label || 'Workflow Overview'
  const steps: TourStep[] = [
    {
      id: 'stepper',
      title: '1. Dynamic Workflow Stepper',
      body: 'Shows every stage from Master Setup to Payment in order. Green ✓ = Completed, Blue = Current, Orange = Pending, Red = Blocked, Grey = Upcoming. Click any stage to jump straight there.',
      selector: '.swg-stepper-wrap',
    },
    {
      id: 'next-action',
      title: '2. Next Action Required',
      body: 'Highlights the exact priority record waiting right now, with its permanent Reference Number, current → next stage, responsible role, pending duration, and required documents.',
      selector: '.swg-next-card',
    },
  ]

  if (pathname !== '/dashboard' && pathname !== '/') {
    steps.push({
      id: 'tabs',
      title: `3. ${stageName} Tabs & Pending Counts`,
      body: 'Tabs are arranged in workflow order. Tabs with orange badges have pending records waiting for action. Look for the "Next →" indicator to know which tab to open next.',
      selector: 'main .tab-bar',
    })
  }

  steps.push(
    {
      id: 'stats',
      title: 'Quick Status Counters',
      body: 'Click any stat card to jump directly to matching records and see overdue or pending counts at a glance.',
      selector: 'main .mini-stats, main .kpi-grid',
    },
    {
      id: 'action',
      title: 'Primary Action Button',
      body: `Use this button on ${stageName} to add, issue, submit, or process records. Missing mandatory fields are highlighted automatically if anything is incomplete.`,
      selector: 'main .heading-actions .primary-btn, main .primary-btn',
    },
    {
      id: 'table',
      title: 'Live Records & Tracking',
      body: 'Every row uses a permanent Contract Serial Number across all stages. Use search/filters above the table, or click a row action to open its complete timeline and next step.',
      selector: 'main .table-card',
    }
  )

  return steps
}

// ---------------- Main hook ----------------

export function useSmartWorkflow(pathname?: string): SmartWorkflowSnapshot {
  const { user } = useAuth()
  const myRole = useMyRole()
  const dbStatus = useDbStatus()
  const settings = useSettings()
  const contracts = useContracts()
  const lots = useLots()
  const lotSummaries = useLotSummaries()
  const bens = useBeneficiaries()
  const wos = useWorkOrders()
  const pos = usePurchaseOrders()
  const dispatches = useDispatches()
  const ips = useIps()
  const warehouses = useWarehouses()
  const items = useItems()
  const boms = useBomTemplates()
  const dockets = useCollection<Docket>('dockets')
  const payments = useCollection<PaymentFollowUp>('payments')

  const allowedPages = myRole?.allowedPages || user?.allowedPages
  const ulaRole = myRole?.role || user?.ulaRole
  const isAdmin = Boolean(
    user?.isAdmin ||
      ulaRole === 'Director / Management' ||
      ulaRole === 'Project Head' ||
      /admin|director/i.test(user?.role || '')
  )
  const userRoleLabel = ulaRole || user?.role || 'User'

  return useMemo(() => {
    const canDo = (href: string) => isPathAllowed(href, allowedPages, isAdmin)
    const activeBens = bens.filter((b) => stageOf(b) !== 'Dropped')
    const now = today()

    // Stage 1: Master Setup (Settings)
    const settingsMissing: string[] = []
    if (items.length === 0) settingsMissing.push('Add at least one item in Settings → Items & BOM')
    if (boms.length === 0) settingsMissing.push('Create BOM templates per kW size (e.g. 1 kW, 2 kW)')
    if (warehouses.length === 0) settingsMissing.push('Add at least one warehouse in Settings → Warehouses')
    if (ips.length === 0) settingsMissing.push('Onboard at least one Installation Partner (IP)')
    const settingsDone = (items.length > 0 ? 1 : 0) + (boms.length > 0 ? 1 : 0) + (warehouses.length > 0 ? 1 : 0) + (ips.length > 0 ? 1 : 0)

    // Stage 2: Contract & Compliance
    const contractMissing: string[] = []
    const contractBlockers: string[] = []
    let contractMilestonesDone = 0
    let contractMilestonesTotal = 0
    if (contracts.length === 0) {
      contractMissing.push('Create at least one contract package with LOA, PBG, Agreement, GTP, and Insurance details')
    } else {
      for (const c of contracts) {
        const ms = complianceItems(c)
        contractMilestonesDone += ms.filter((m) => m.done).length
        contractMilestonesTotal += ms.length
        const gate = contractDispatchGate(c, now)
        if (gate.length > 0) {
          contractBlockers.push(`${c.packageCode || c.contractName}: ${gate.join(', ')}`)
        }
        const pendingLabels = ms.filter((m) => !m.done).map((m) => m.label)
        if (pendingLabels.length > 0 && contractMissing.length < 4) {
          contractMissing.push(`${c.packageCode || c.contractName}: ${pendingLabels.slice(0, 3).join(', ')} pending`)
        }
      }
    }

    // Stage 3: Lots & Beneficiaries
    const unlockedLots = lots.filter((l) => !l.listLocked)
    const emptyLots = lotSummaries.filter((s) => s.activeSites === 0)
    const lotsMissing: string[] = []
    if (lots.length === 0) {
      lotsMissing.push('Register your first lot using an allotment letter (starts the 30-day clock)')
    } else {
      if (emptyLots.length > 0) {
        lotsMissing.push(`${emptyLots.length} lot(s) have no beneficiary records imported yet`)
      }
      if (unlockedLots.length > 0) {
        lotsMissing.push(`${unlockedLots.length} lot(s) need their beneficiary list locked: ${unlockedLots.slice(0, 2).map((l) => l.lotNo).join(', ')}`)
      }
    }
    const lockedLotsCount = lots.filter((l) => l.listLocked).length

    // Stage 4: Work Orders
    const unassignedSites = activeBens.filter((b) => lots.find((l) => l.id === b.lotId)?.listLocked && !b.ipId)
    const unacceptedWos = wos.filter((w) => w.status === 'Issued')
    const woMissing: string[] = []
    if (unassignedSites.length > 0) woMissing.push(`${unassignedSites.length} site(s) in locked lots are not assigned to any IP work order`)
    if (unacceptedWos.length > 0) woMissing.push(`${unacceptedWos.length} work order(s) waiting for IP acceptance`)
    const assignedSitesCount = activeBens.filter((b) => Boolean(b.ipId)).length

    // Stage 5: Survey
    const surveyPending = activeBens.filter((b) => stageOf(b) === 'Survey')
    const cspdclReviewPending = activeBens.filter((b) => stageOf(b) === 'CSPDCL Review')
    const feasibilityPendingLots = lotSummaries.filter((s) => s.lot.listLocked && s.activeSites > 0 && !s.lot.feasibilityReportDate)
    const surveyMissing: string[] = []
    if (surveyPending.length > 0) surveyMissing.push(`${surveyPending.length} site survey(s) pending or awaiting review`)
    if (cspdclReviewPending.length > 0) surveyMissing.push(`${cspdclReviewPending.length} site(s) awaiting CSPDCL feasibility decision`)
    if (feasibilityPendingLots.length > 0) surveyMissing.push(`D5 feasibility report not sent for ${feasibilityPendingLots.length} lot(s)`)
    const surveyDoneCount = activeBens.filter((b) => !['Survey', 'CSPDCL Review'].includes(stageOf(b))).length

    // Stage 6: Design & Simulation
    const designPending = activeBens.filter((b) => stageOf(b) === 'Design')
    const designDone = activeBens.filter((b) =>
      ['Awaiting Dispatch', 'In Transit', 'Installation', 'QC', 'Portal Update', 'Inspection', 'Commissioning', 'Commissioned'].includes(stageOf(b))
    ).length
    const designMissing: string[] = []
    if (designPending.length > 0) designMissing.push(`${designPending.length} surveyed site(s) need design upload/approval`)

    // Stage 7: Material & Purchase
    const notMaterialReady = lotSummaries.filter((s) => s.lot.listLocked && s.activeSites > 0 && !s.lot.materialReadyAt && !s.allCommissioned)
    const openPos = pos.filter((p) => p.status !== 'Received' && p.status !== 'Cancelled')
    const missingBomKw = Array.from(new Set(activeBens.map((b) => b.sanctionedKw).filter((kw) => kw > 0 && !boms.some((t) => t.kw === kw))))
    const materialMissing: string[] = []
    const materialBlockers: string[] = []
    if (missingBomKw.length > 0) materialBlockers.push(`No BOM template configured for: ${missingBomKw.map((k) => `${k} kW`).join(', ')}`)
    if (openPos.length > 0) materialMissing.push(`${openPos.length} purchase request/PO(s) still open`)
    if (notMaterialReady.length > 0) materialMissing.push(`Material Ready not issued for ${notMaterialReady.length} lot(s): ${notMaterialReady.slice(0, 2).map((s) => s.lot.lotNo).join(', ')}`)
    const readyLotsCount = lots.length - notMaterialReady.length

    // Stage 8: Dispatch & Receiving
    const awaitingDispatch = activeBens.filter((b) => stageOf(b) === 'Awaiting Dispatch')
    const inTransit = activeBens.filter((b) => stageOf(b) === 'In Transit')
    const plannedDispatches = dispatches.filter((d) => d.status === 'Planned')
    const dispatchMissing: string[] = []
    const dispatchBlockers: string[] = []
    if (awaitingDispatch.length > 0 && contractBlockers.length > 0 && notMaterialReady.length > 0) {
      dispatchBlockers.push('Dispatch gate blocked until Material Ready and GTP/Insurance compliance are cleared')
    }
    if (plannedDispatches.length > 0) dispatchMissing.push(`${plannedDispatches.length} dispatch plan(s) waiting for Project Head approval`)
    if (awaitingDispatch.length > 0) dispatchMissing.push(`${awaitingDispatch.length} site(s) awaiting vehicle dispatch`)
    if (inTransit.length > 0) dispatchMissing.push(`${inTransit.length} site(s) in transit awaiting IP receiving confirmation`)
    const dispatchedOrLater = activeBens.filter((b) =>
      ['Installation', 'QC', 'Portal Update', 'Inspection', 'Commissioning', 'Commissioned'].includes(stageOf(b))
    ).length

    // Stage 9: Installation
    const installQueue = activeBens.filter((b) => stageOf(b) === 'Installation')
    const qcRedo = installQueue.filter((b) => b.qc.status === 'Rejected')
    const installDone = activeBens.filter((b) =>
      ['QC', 'Portal Update', 'Inspection', 'Commissioning', 'Commissioned'].includes(stageOf(b))
    ).length
    const installMissing: string[] = []
    if (qcRedo.length > 0) installMissing.push(`${qcRedo.length} site(s) rejected by QC need rework and resubmission`)
    if (installQueue.length > 0) installMissing.push(`${installQueue.length} site(s) need installation checklist, serials & photos`)

    // Stage 10: QC
    const qcQueue = activeBens.filter((b) => stageOf(b) === 'QC')
    const qcDone = activeBens.filter((b) =>
      ['Portal Update', 'Inspection', 'Commissioning', 'Commissioned'].includes(stageOf(b))
    ).length
    const qcMissing: string[] = []
    if (qcQueue.length > 0) qcMissing.push(`${qcQueue.length} installed site(s) waiting for QC inspection`)

    // Stage 11: Portal Update
    const portalQueue = activeBens.filter((b) => stageOf(b) === 'Portal Update')
    const portalDone = activeBens.filter((b) =>
      ['Inspection', 'Commissioning', 'Commissioned'].includes(stageOf(b))
    ).length
    const portalMissing: string[] = []
    if (portalQueue.length > 0) portalMissing.push(`${portalQueue.length} QC-passed site(s) need CSPDCL portal upload`)

    // Stage 12: JCR Status (Inspection)
    const inspectionQueue = activeBens.filter((b) => stageOf(b) === 'Inspection')
    const inspectionDone = activeBens.filter((b) => ['Commissioning', 'Commissioned'].includes(stageOf(b))).length
    const jcrMissing: string[] = []
    if (inspectionQueue.length > 0) jcrMissing.push(`${inspectionQueue.length} site(s) awaiting CSPDCL inspection & JCR update`)

    // Stage 13: Commissioning
    const commissioningQueue = activeBens.filter((b) => stageOf(b) === 'Commissioning')
    const commissionedCount = activeBens.filter((b) => isCommissioned(b, settings)).length
    const commMissing: string[] = []
    if (commissioningQueue.length > 0) commMissing.push(`${commissioningQueue.length} site(s) awaiting meter installation & commissioning certificate`)

    // Stage 14: Lot Docket & Billing
    const billingStates = lots.map((lot) => {
      const docket = dockets.find((d) => d.lotId === lot.id)
      return { lot, docket, billing: lotBilling(lot, bens, pos, dispatches, settings, docket) }
    })
    const readyToBill = billingStates.filter((x) => x.billing.gateOpen && x.docket?.status !== 'Submitted')
    const submittedDockets = billingStates.filter((x) => x.docket?.status === 'Submitted')
    const billingMissing: string[] = []
    if (readyToBill.length > 0) billingMissing.push(`${readyToBill.length} commissioned lot(s) are ready for docket & invoice submission`)
    else if (lots.length > 0 && submittedDockets.length < lots.length) {
      billingMissing.push(`${lots.length - submittedDockets.length} lot(s) have not yet cleared the commissioning & 22-item checklist gate`)
    }

    // Stage 15: Payment Tracker
    const openPayments = payments.filter((p) => !p.closed)
    const closedPayments = payments.filter((p) => p.closed)
    const idlePayments = openPayments.filter((p) => {
      const docket = dockets.find((d) => d.lotId === p.lotId)
      return paymentStats(p, docket, settings.sla.paymentIdleDays).idle
    })
    const payMissing: string[] = []
    if (idlePayments.length > 0) payMissing.push(`${idlePayments.length} payment file(s) idle beyond ${settings.sla.paymentIdleDays} days`)
    if (openPayments.length > 0) payMissing.push(`${openPayments.length} open payment file(s) awaiting MNRE/CSPDCL receipts`)

    const rawStages: Omit<WorkflowStageState, 'status'>[] = [
      {
        id: 'settings',
        stepNumber: 1,
        label: 'Master Setup',
        shortLabel: 'Setup',
        href: '/settings',
        ownerRole: 'Director / Management',
        authorized: canDo('/settings'),
        done: settingsDone,
        total: 4,
        pct: clampPct(settingsDone, 4),
        actionTitle: 'Complete master configuration',
        whyRequired: 'Items, kW BOM templates, warehouses, and Installation Partners drive material planning, work orders, and dispatch checks.',
        howToComplete: [
          'Open Settings from the sidebar.',
          'Add standard items and BOM templates for each kW size under Items & BOM.',
          'Add at least one warehouse under Warehouses.',
          'Onboard active partners under Installation Partners.',
        ],
        missing: settingsMissing,
        blockers: [],
        targetSelector: '.tab-bar, .primary-btn',
        targetHint: 'Configure your master tabs here before executing lots.',
      },
      {
        id: 'contract',
        stepNumber: 2,
        label: 'Contract & Compliance',
        shortLabel: 'Contract',
        href: '/contract-compliance',
        ownerRole: 'Project Head',
        authorized: canDo('/contract-compliance'),
        done: contracts.length > 0 ? contractMilestonesDone : 0,
        total: contracts.length > 0 ? contractMilestonesTotal : 1,
        pct: contracts.length > 0 ? clampPct(contractMilestonesDone, contractMilestonesTotal) : 0,
        actionTitle: contracts.length === 0 ? 'Add your first contract package' : 'Finish pending compliance approvals',
        whyRequired: 'Every lot belongs to a contract package, and approved GTP plus active Insurance are mandatory gates before dispatch.',
        howToComplete: [
          'Open Contract & Compliance.',
          'Click Add New Contract Package (or Edit an existing package).',
          'Fill LOA, PBG, Agreement, GTP, Drawings, and Insurance details with dates.',
          'Save the package and verify overall status updates.',
        ],
        missing: contractMissing,
        blockers: contractBlockers,
        targetSelector: '.primary-btn',
        targetHint: 'Click here to create or manage contract packages.',
      },
      {
        id: 'lots',
        stepNumber: 3,
        label: 'Lots & Beneficiaries',
        shortLabel: 'Lots',
        href: '/lots',
        ownerRole: 'Project Coordinator',
        authorized: canDo('/lots'),
        done: lockedLotsCount,
        total: Math.max(1, lots.length),
        pct: lots.length ? clampPct(lockedLotsCount, lots.length) : 0,
        actionTitle: lots.length === 0 ? 'Register your first lot' : 'Import & lock beneficiary lists',
        whyRequired: 'Registering a lot starts the 30-day execution clock. Locking the beneficiary list unlocks Work Orders and Surveys.',
        howToComplete: [
          'Open Lots & Beneficiaries.',
          'Click Register lot and link it to a contract package.',
          'Open the lot to add or import beneficiaries from Excel/CSV.',
          'Verify counts and click Lock list.',
        ],
        missing: lotsMissing,
        blockers: contracts.length === 0 ? ['Requires at least one contract package first'] : [],
        targetSelector: '.primary-btn',
        targetHint: 'Register a lot or open an unlocked lot to lock its list.',
      },
      {
        id: 'work-orders',
        stepNumber: 4,
        label: 'Work Orders',
        shortLabel: 'Work Orders',
        href: '/work-orders',
        ownerRole: 'Project Coordinator',
        authorized: canDo('/work-orders'),
        done: assignedSitesCount,
        total: Math.max(1, activeBens.length),
        pct: activeBens.length ? clampPct(assignedSitesCount, activeBens.length) : 0,
        actionTitle: unassignedSites.length > 0 ? 'Issue IP work orders for unassigned sites' : 'Follow up pending IP acceptances',
        whyRequired: 'Sites cannot be surveyed or installed until they are assigned to an Installation Partner via a work order.',
        howToComplete: [
          'Open Work Orders.',
          'Click Issue work order.',
          'Select a locked lot, an IP, due date, and target sites.',
          'Save so the IP can review and accept the work order.',
        ],
        missing: woMissing,
        blockers: lockedLotsCount === 0 ? ['Lock at least one lot beneficiary list first'] : [],
        targetSelector: '.primary-btn',
        targetHint: 'Click here to issue a work order to an Installation Partner.',
      },
      {
        id: 'survey',
        stepNumber: 5,
        label: 'Site Survey',
        shortLabel: 'Survey',
        href: '/survey',
        ownerRole: 'Survey team / IP surveyor',
        authorized: canDo('/survey'),
        done: surveyDoneCount,
        total: Math.max(1, activeBens.length),
        pct: activeBens.length ? clampPct(surveyDoneCount, activeBens.length) : 0,
        actionTitle: 'Complete site surveys & submit feasibility report',
        whyRequired: 'Verified roof/electrical data and D5 feasibility reports confirm site viability before engineering design begins.',
        howToComplete: [
          'Open Survey.',
          'Click Start survey / Review on pending sites.',
          'Fill roof measurements, GPS details, feasibility status, and photos.',
          'Accept valid surveys and send the lot D5 feasibility report.',
        ],
        missing: surveyMissing,
        blockers: assignedSitesCount === 0 && activeBens.length > 0 ? ['Assign sites to IP work orders first'] : [],
        targetSelector: '.tab-bar, .table-card',
        targetHint: 'Work through pending surveys and review queues here.',
      },
      {
        id: 'design',
        stepNumber: 6,
        label: 'Design & Simulation',
        shortLabel: 'Design',
        href: '/design',
        ownerRole: 'Engineering',
        authorized: canDo('/design'),
        done: designDone,
        total: Math.max(1, activeBens.length),
        pct: activeBens.length ? clampPct(designDone, activeBens.length) : 0,
        actionTitle: 'Prepare & approve system designs',
        whyRequired: 'Approved designs are mandatory before sites become eligible for dispatch planning.',
        howToComplete: [
          'Open Design & Simulation.',
          'Select sites under To design (or apply standard design in bulk).',
          'Move to Awaiting approval and approve verified designs.',
        ],
        missing: designMissing,
        blockers: [],
        targetSelector: '.tab-bar, .table-card',
        targetHint: 'Select surveyed sites to apply and approve designs.',
      },
      {
        id: 'material',
        stepNumber: 7,
        label: 'Material & Purchase',
        shortLabel: 'Material',
        href: '/material-purchase',
        ownerRole: 'Purchase / Stores',
        authorized: canDo('/material-purchase'),
        done: Math.max(0, readyLotsCount),
        total: Math.max(1, lots.length),
        pct: lots.length ? clampPct(Math.max(0, readyLotsCount), lots.length) : 0,
        actionTitle: missingBomKw.length > 0 ? 'Add missing BOM template(s) in Settings' : 'Clear stock shortfalls & mark Material Ready',
        whyRequired: 'Dispatch plans require Material Ready confirmation so vehicles are never loaded short of modules or inverters.',
        howToComplete: [
          'Open Material Planning & Purchase.',
          'Check Lot BOM shortfall against warehouse stock.',
          'Raise POs / record GRNs for missing quantities.',
          'Issue Material Ready once all required stock is available.',
        ],
        missing: materialMissing,
        blockers: materialBlockers,
        targetSelector: '.tab-bar, .table-card',
        targetHint: 'Check BOM shortfalls, open POs, and stock balances here.',
      },
      {
        id: 'dispatch',
        stepNumber: 8,
        label: 'Dispatch & Receiving',
        shortLabel: 'Dispatch',
        href: '/dispatch',
        ownerRole: 'Dispatch team',
        authorized: canDo('/dispatch'),
        done: dispatchedOrLater,
        total: Math.max(1, activeBens.length),
        pct: activeBens.length ? clampPct(dispatchedOrLater, activeBens.length) : 0,
        actionTitle: 'Plan, approve, load & receive site dispatches',
        whyRequired: 'Equipment serials, challan, invoice, and e-way bill tracking unlock on-site installation.',
        howToComplete: [
          'Open Dispatch & Receiving.',
          'Create a dispatch plan under Planning.',
          'Get Project Head approval, then load vehicle & scan serials under Dispatch.',
          'Confirm receipt under Receiving once delivered to the IP.',
        ],
        missing: dispatchMissing,
        blockers: dispatchBlockers,
        targetSelector: '.tab-bar, .primary-btn',
        targetHint: 'Move dispatch plans from Planning → Dispatch → Receiving.',
      },
      {
        id: 'installation',
        stepNumber: 9,
        label: 'Installation',
        shortLabel: 'Install',
        href: '/installation',
        ownerRole: 'IP (Installation Partner)',
        authorized: canDo('/installation'),
        done: installDone,
        total: Math.max(1, activeBens.length),
        pct: activeBens.length ? clampPct(installDone, activeBens.length) : 0,
        actionTitle: qcRedo.length > 0 ? 'Fix QC-rejected installations' : 'Complete & submit site installations',
        whyRequired: 'Completed installation checklists, photos, and PR readings are required before QC review.',
        howToComplete: [
          'Open Installation.',
          'Click Start / Checklist on received sites.',
          'Complete serial verification, photos, and readings.',
          'Submit for QC inspection.',
        ],
        missing: installMissing,
        blockers: [],
        targetSelector: '.tab-bar, .table-card',
        targetHint: 'Open pending sites to record installation progress and evidence.',
      },
      {
        id: 'qc',
        stepNumber: 10,
        label: 'Quality Check (QC)',
        shortLabel: 'QC',
        href: '/qc',
        ownerRole: 'QC team',
        authorized: canDo('/qc'),
        done: qcDone,
        total: Math.max(1, activeBens.length),
        pct: activeBens.length ? clampPct(qcDone, activeBens.length) : 0,
        actionTitle: 'Review pending QC inspections',
        whyRequired: 'Only QC-passed sites advance to CSPDCL Portal Update.',
        howToComplete: [
          'Open QC.',
          'Inspect submitted photos, serials, and readings.',
          'Approve passing sites or reject with a clear rework reason.',
        ],
        missing: qcMissing,
        blockers: [],
        targetSelector: '.tab-bar, .table-card',
        targetHint: 'Review submitted installations and record QC decisions.',
      },
      {
        id: 'portal',
        stepNumber: 11,
        label: 'Portal Update',
        shortLabel: 'Portal',
        href: '/portal-update',
        ownerRole: 'Portal / Sync team',
        authorized: canDo('/portal-update'),
        done: portalDone,
        total: Math.max(1, activeBens.length),
        pct: activeBens.length ? clampPct(portalDone, activeBens.length) : 0,
        actionTitle: 'Upload QC-passed sites to CSPDCL portal',
        whyRequired: 'Portal submission triggers CSPDCL field inspection scheduling.',
        howToComplete: [
          'Open Portal Update.',
          'Select QC-passed sites and enter portal reference & submission date.',
          'Mark uploaded once confirmed.',
        ],
        missing: portalMissing,
        blockers: [],
        targetSelector: '.tab-bar, .table-card',
        targetHint: 'Record CSPDCL portal submission references here.',
      },
      {
        id: 'jcr',
        stepNumber: 12,
        label: 'JCR & Inspection',
        shortLabel: 'JCR',
        href: '/jcr-status',
        ownerRole: 'Liaison team (district)',
        authorized: canDo('/jcr-status'),
        done: inspectionDone,
        total: Math.max(1, activeBens.length),
        pct: activeBens.length ? clampPct(inspectionDone, activeBens.length) : 0,
        actionTitle: 'Update CSPDCL inspection & JCR status',
        whyRequired: 'CSPDCL inspection clearance enables net metering and final commissioning.',
        howToComplete: [
          'Open JCR Status.',
          'Record inspection dates, JCR references, and supporting status.',
        ],
        missing: jcrMissing,
        blockers: [],
        targetSelector: '.tab-bar, .table-card',
        targetHint: 'Update site inspection clearance and JCR references here.',
      },
      {
        id: 'commissioning',
        stepNumber: 13,
        label: 'Inspection & Commissioning',
        shortLabel: 'Commission',
        href: '/commissioning',
        ownerRole: 'Liaison team (district)',
        authorized: canDo('/commissioning'),
        done: commissionedCount,
        total: Math.max(1, activeBens.length),
        pct: activeBens.length ? clampPct(commissionedCount, activeBens.length) : 0,
        actionTitle: 'Complete net metering & commissioning certificates',
        whyRequired: 'Every site in a lot must be commissioned before the lot docket can be billed.',
        howToComplete: [
          'Open Inspection & Commissioning.',
          'Enter net-meter, JIR, and commissioning dates/certificates.',
        ],
        missing: commMissing,
        blockers: [],
        targetSelector: '.tab-bar, .table-card',
        targetHint: 'Record meter installation and commissioning completion here.',
      },
      {
        id: 'billing',
        stepNumber: 14,
        label: 'Lot Docket & Billing',
        shortLabel: 'Billing',
        href: '/invoicing',
        ownerRole: 'Billing / Accounts',
        authorized: canDo('/invoicing'),
        done: submittedDockets.length,
        total: Math.max(1, lots.length),
        pct: lots.length ? clampPct(submittedDockets.length, lots.length) : 0,
        actionTitle: 'Build & submit lot dockets and invoices',
        whyRequired: 'Submitting a lot docket opens the Payment Tracker file for MNRE/CSPDCL disbursements.',
        howToComplete: [
          'Open Lot Docket & Billing.',
          'Select a lot where the billing gate is Open.',
          'Enter invoice details, verify the 22-item checklist, and record submission.',
        ],
        missing: billingMissing,
        blockers: [],
        targetSelector: '.tab-bar, .table-card',
        targetHint: 'Open a ready lot to build its docket and invoice.',
      },
      {
        id: 'payment',
        stepNumber: 15,
        label: 'Payment Tracker',
        shortLabel: 'Payment',
        href: '/payment-tracker',
        ownerRole: 'Billing / Accounts',
        authorized: canDo('/payment-tracker'),
        done: closedPayments.length,
        total: Math.max(1, payments.length),
        pct: payments.length ? clampPct(closedPayments.length, payments.length) : 0,
        actionTitle: 'Follow up open payment files & record receipts',
        whyRequired: 'Tracking desk movement, queries, and TDS/LD deductions closes out each lot financially.',
        howToComplete: [
          'Open Payment Tracker.',
          'Click Open file on active lots.',
          'Log desk movements, query replies, and MNRE/CSPDCL receipts.',
        ],
        missing: payMissing,
        blockers: [],
        targetSelector: '.tab-bar, .table-card',
        targetHint: 'Open active payment files to track receipts and desk movement.',
      },
    ]

    // Assign statuses: completed / blocked / current / pending / upcoming
    let firstIncompleteIdx = -1
    const stages: WorkflowStageState[] = rawStages.map((s, idx) => {
      const hasData = s.id === 'settings' || s.id === 'contract' || s.id === 'lots' || activeBens.length > 0 || lots.length > 0
      const isComplete =
        (s.id === 'settings' && s.missing.length === 0) ||
        (s.id === 'contract' && contracts.length > 0 && s.missing.length === 0 && s.blockers.length === 0) ||
        (s.id === 'lots' && lots.length > 0 && s.missing.length === 0) ||
        (s.id === 'work-orders' && activeBens.length > 0 && s.missing.length === 0) ||
        (s.id === 'survey' && activeBens.length > 0 && s.missing.length === 0) ||
        (s.id === 'design' && activeBens.length > 0 && s.missing.length === 0) ||
        (s.id === 'material' && lots.length > 0 && s.missing.length === 0 && s.blockers.length === 0) ||
        (s.id === 'dispatch' && activeBens.length > 0 && s.missing.length === 0 && s.blockers.length === 0) ||
        (s.id === 'installation' && activeBens.length > 0 && s.missing.length === 0) ||
        (s.id === 'qc' && activeBens.length > 0 && s.missing.length === 0) ||
        (s.id === 'portal' && activeBens.length > 0 && s.missing.length === 0) ||
        (s.id === 'jcr' && activeBens.length > 0 && s.missing.length === 0) ||
        (s.id === 'commissioning' && activeBens.length > 0 && s.missing.length === 0) ||
        (s.id === 'billing' && lots.length > 0 && submittedDockets.length >= lots.length) ||
        (s.id === 'payment' && payments.length > 0 && openPayments.length === 0)

      if (isComplete) {
        return { ...s, status: 'completed' as const }
      }
      if (s.blockers.length > 0) {
        if (firstIncompleteIdx === -1) firstIncompleteIdx = idx
        return { ...s, status: 'blocked' as const }
      }
      if (firstIncompleteIdx === -1) {
        firstIncompleteIdx = idx
        return { ...s, status: 'current' as const }
      }
      if (hasData && s.missing.length > 0 && s.done > 0) {
        return { ...s, status: 'pending' as const }
      }
      return { ...s, status: s.missing.length > 0 && s.done > 0 ? 'pending' : 'upcoming' as const }
    })

    const completedCount = stages.filter((s) => s.status === 'completed').length
    const blockedCount = stages.filter((s) => s.status === 'blocked').length
    const pendingCount = stages.filter((s) => s.status === 'pending' || s.status === 'current').length
    const progressPct = clampPct(completedCount, stages.length)
    const currentStage =
      stages.find((s) => s.status === 'current') ||
      stages.find((s) => s.status === 'blocked') ||
      stages.find((s) => s.status === 'pending') ||
      null

    // Recommended stage: prefer the highest-priority incomplete stage this user is AUTHORIZED to do
    const recommendedStage =
      stages.find((s) => s.authorized && (s.status === 'current' || s.status === 'blocked')) ||
      stages.find((s) => s.authorized && s.status === 'pending') ||
      currentStage

    const activePageStage =
      pathname
        ? stages.find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`)) || null
        : null

    // Build concrete Next Action Required record from live database state
    const buildNextActionRecord = (): NextActionRecord | null => {
      const targetStage = activePageStage || recommendedStage || currentStage
      if (!targetStage || targetStage.status === 'completed') return null

      // Prefer a real record tied to the target stage
      if (targetStage.id === 'contract') {
        const c = contracts.find((x) => contractDispatchGate(x, now).length > 0) || contracts[0]
        if (c) {
          const gate = contractDispatchGate(c, now)
          return {
            refNo: c.packageCode || c.id,
            recordTitle: c.contractName,
            currentStage: 'Contract & Compliance',
            nextStage: 'Lots & Beneficiaries',
            requiredAction: gate.length ? `Clear compliance gate: ${gate.join(', ')}` : 'Verify milestones & proceed to Lots',
            ownerRole: targetStage.ownerRole,
            authorized: targetStage.authorized,
            pendingDuration: formatPendingDuration(c.updatedAt || c.loaDate),
            requiredDocs: gate.length ? gate : ['LOA', 'PBG', 'Agreement', 'GTP Approval', 'Insurance'],
            href: `/contract-compliance/${c.id}`,
            targetSelector: 'main .primary-btn, main .tab-bar',
            tabHint: 'Open compliance tab to update pending documents',
            status: targetStage.status,
          }
        }
      }

      if (targetStage.id === 'lots' && lots.length > 0) {
        const l = lots.find((x) => !x.listLocked) || lots[0]
        return {
          refNo: l.lotNo || l.id,
          recordTitle: `${l.district || 'Lot'} — ${l.allotmentLetterNo || ''}`.trim(),
          currentStage: 'Lots & Beneficiaries',
          nextStage: 'Work Orders',
          requiredAction: l.listLocked ? 'Proceed to issue IP Work Orders' : 'Import beneficiaries and click Lock list',
          ownerRole: targetStage.ownerRole,
          authorized: targetStage.authorized,
          pendingDuration: formatPendingDuration(l.allotmentDate),
          requiredDocs: ['Allotment Letter', 'Beneficiary Excel / CSV'],
          href: `/lots/${l.id}`,
          targetSelector: 'main .primary-btn, main .table-card',
          tabHint: 'Open lot details to lock the beneficiary list',
          status: targetStage.status,
        }
      }

      if (targetStage.id === 'material' && lots.length > 0) {
        const notReady = lotSummaries.find((s) => s.lot.listLocked && s.activeSites > 0 && !s.lot.materialReadyAt && !s.allCommissioned)
        if (notReady) {
          return {
            refNo: notReady.lot.lotNo || notReady.lot.id,
            recordTitle: `${notReady.activeSites} sites in ${notReady.lot.district || 'lot'}`,
            currentStage: 'Material & Purchase',
            nextStage: 'Dispatch & Receiving',
            requiredAction: missingBomKw.length
              ? `Add missing BOM template for ${missingBomKw.map((k) => `${k} kW`).join(', ')} in Settings`
              : 'Clear stock shortfalls, receive POs & issue Material Ready',
            ownerRole: missingBomKw.length ? 'Director / Management' : targetStage.ownerRole,
            authorized: missingBomKw.length ? canDo('/settings') : targetStage.authorized,
            pendingDuration: formatPendingDuration(notReady.lot.allotmentDate),
            requiredDocs: missingBomKw.length ? ['Approved BOM per kW'] : ['Purchase Order', 'GRN', 'Stock Check'],
            href: missingBomKw.length ? '/settings' : '/material-purchase',
            targetSelector: 'main .tab-bar button[data-next-tab="true"], main .tab-bar',
            tabHint: 'Check the highlighted tab for pending PO/stock actions',
            status: targetStage.status,
          }
        }
      }

      if (targetStage.id === 'dispatch' && dispatches.length > 0) {
        const d =
          dispatches.find((x) => x.status === 'Planned') ||
          dispatches.find((x) => x.status === 'Approved') ||
          dispatches.find((x) => x.status === 'Dispatched')
        if (d) {
          const nextTab = d.status === 'Planned' ? 'Dispatch Plan' : d.status === 'Approved' ? 'Dispatch' : 'Receiving'
          return {
            refNo: d.dispatchNo || d.id,
            recordTitle: `${d.beneficiaryIds?.length || 0} site(s) · ${d.status}`,
            currentStage: `Dispatch (${d.status})`,
            nextStage: d.status === 'Dispatched' ? 'Installation' : 'Dispatch & Receiving',
            requiredAction:
              d.status === 'Planned'
                ? 'Approve this dispatch plan'
                : d.status === 'Approved'
                ? 'Load vehicle, scan serials & mark dispatched'
                : 'Confirm IP material receipt & check damages',
            ownerRole: targetStage.ownerRole,
            authorized: targetStage.authorized,
            pendingDuration: formatPendingDuration(d.dispatchedAt || d.plannedDate),
            requiredDocs: ['Delivery Challan', 'Invoice', 'E-Way Bill', 'Serial Scan List'],
            href: '/dispatch',
            targetSelector: 'main .tab-bar button[data-next-tab="true"], main .tab-bar',
            tabHint: `Open "${nextTab}" tab to continue`,
            status: targetStage.status,
          }
        }
      }

      // Beneficiary-level live queues (Survey, Design, Installation, QC, Portal, JCR, Commissioning)
      const benStageMap: Record<string, { stage: string; next: string; action: string; docs: string[] }> = {
        survey: { stage: 'Survey', next: 'Design & Simulation', action: 'Complete survey measurements, GPS & photos, then submit', docs: ['Geotagged Roof Photos', 'Shade Check', 'Consumer Signature'] },
        design: { stage: 'Design', next: 'Dispatch & Receiving', action: 'Upload/apply system design and mark approved', docs: ['SLD / Layout Design', 'PVSyst / Simulation Report'] },
        installation: { stage: 'Installation', next: 'Quality Check (QC)', action: 'Record equipment serials, photos & readings and submit for QC', docs: ['Serial Photos', 'Installation Checklist', 'Earthing & PR Readings'] },
        qc: { stage: 'QC', next: 'Portal Update', action: 'Review submitted installation and accept or reject with reason', docs: ['QC Inspection Evidence', 'Defect Notes (if rejected)'] },
        portal: { stage: 'Portal Update', next: 'JCR & Inspection', action: 'Upload QC-passed site data to CSPDCL portal', docs: ['Portal Submission Ref', 'Uploaded Screenshot / Receipt'] },
        jcr: { stage: 'Inspection', next: 'Commissioning', action: 'Record CSPDCL inspection date & JCR approval status', docs: ['JCR Document', 'Inspection Report'] },
        commissioning: { stage: 'Commissioning', next: 'Lot Docket & Billing', action: 'Record net meter & commissioning certificate details', docs: ['Net Meter Receipt', 'JIR', 'Commissioning Certificate'] },
      }
      const benMeta = benStageMap[targetStage.id]
      if (benMeta) {
        const ben = activeBens.find((b) => stageOf(b) === benMeta.stage)
        if (ben) {
          return {
            refNo: ben.referenceNo || ben.appNo || ben.id,
            recordTitle: `${ben.name} (${ben.sanctionedKw} kW)`,
            currentStage: targetStage.label,
            nextStage: benMeta.next,
            requiredAction: benMeta.action,
            ownerRole: targetStage.ownerRole,
            authorized: targetStage.authorized,
            pendingDuration: formatPendingDuration(ben.updatedAt || ben.createdAt),
            requiredDocs: benMeta.docs,
            href: targetStage.href,
            targetSelector: 'main .tab-bar button[data-next-tab="true"], main .tab-bar',
            tabHint: 'Open the tab marked Next → to process pending records',
            status: targetStage.status,
          }
        }
      }

      if (targetStage.id === 'billing' && readyToBill.length > 0) {
        const rb = readyToBill[0]
        return {
          refNo: rb.lot.lotNo || rb.lot.id,
          recordTitle: `${rb.lot.district || 'Commissioned Lot'}`,
          currentStage: 'Lot Docket & Billing',
          nextStage: 'Payment Tracker',
          requiredAction: 'Prepare lot docket, verify 22-item checklist & submit invoice',
          ownerRole: targetStage.ownerRole,
          authorized: targetStage.authorized,
          pendingDuration: formatPendingDuration(rb.lot.allotmentDate),
          requiredDocs: ['Tax Invoice', '22-Item Docket Checklist', 'Commissioning Certificates'],
          href: '/invoicing',
          targetSelector: 'main .tab-bar button[data-next-tab="true"], main .tab-bar',
          status: targetStage.status,
        }
      }

      if (targetStage.id === 'payment' && openPayments.length > 0) {
        const p = openPayments[0]
        const lot = lots.find((l) => l.id === p.lotId)
        const lastMoveDate = p.movements?.[p.movements.length - 1]?.date || p.receipts?.[p.receipts.length - 1]?.date || lot?.allotmentDate
        return {
          refNo: lot?.lotNo || p.lotId || p.id,
          recordTitle: `Payment file open`,
          currentStage: 'Payment Tracker',
          nextStage: 'Closed / CMC',
          requiredAction: 'Update desk movement, resolve queries & record receipts',
          ownerRole: targetStage.ownerRole,
          authorized: targetStage.authorized,
          pendingDuration: formatPendingDuration(lastMoveDate),
          requiredDocs: ['Bank Receipt / UTR', 'TDS / Deduction Advice'],
          href: '/payment-tracker',
          targetSelector: 'main .tab-bar button[data-next-tab="true"], main .table-card',
          status: targetStage.status,
        }
      }

      return {
        refNo: `STEP-${String(targetStage.stepNumber).padStart(2, '0')}`,
        recordTitle: targetStage.label,
        currentStage: targetStage.label,
        nextStage: stages[targetStage.stepNumber]?.label || 'Reports / CMC',
        requiredAction: targetStage.actionTitle,
        ownerRole: targetStage.ownerRole,
        authorized: targetStage.authorized,
        pendingDuration: targetStage.blockers.length ? 'Blocked' : 'Pending',
        requiredDocs: targetStage.missing.slice(0, 3),
        href: targetStage.href,
        targetSelector: targetStage.targetSelector,
        tabHint: targetStage.targetHint,
        status: targetStage.status,
      }
    }

    return {
      stages,
      progressPct,
      completedCount,
      blockedCount,
      pendingCount,
      currentStage,
      recommendedStage,
      nextActionRecord: buildNextActionRecord(),
      allCompleted: completedCount === stages.length,
      isLoading: !dbStatus.isLoaded && dbStatus.isSyncing,
      dbError: dbStatus.error,
      userRoleLabel,
      isAdmin,
      activePageStage,
    }
  }, [
    allowedPages,
    activeBensCountKey(bens),
    bens,
    boms,
    contracts,
    dbStatus.error,
    dbStatus.isLoaded,
    dbStatus.isSyncing,
    dispatches,
    dockets,
    ips,
    isAdmin,
    items,
    lotSummaries,
    lots,
    pathname,
    payments,
    pos,
    settings,
    userRoleLabel,
    warehouses,
    wos,
  ])
}

function activeBensCountKey(bens: { length: number }) {
  return bens.length
}

/** Read-only scan of the currently open modal/form for empty mandatory fields or visible errors. */
export function inspectActiveFormValidation(): { field: string; reason: string; el: HTMLElement }[] {
  if (typeof document === 'undefined') return []
  const root =
    (document.querySelector('.drawer-panel form, .ula-modal, form.ula-modal, main form') as HTMLElement | null) ||
    document.querySelector('main')
  if (!root) return []

  const results: { field: string; reason: string; el: HTMLElement }[] = []
  const seen = new Set<HTMLElement>()

  // 1. Existing inline validation messages (.err)
  root.querySelectorAll('.field').forEach((wrap) => {
    const errEl = wrap.querySelector('.err')
    const labelText = (wrap.querySelector('span')?.textContent || 'Field').replace(/\s*\*\s*$/, '').trim()
    const input = wrap.querySelector('input, select, textarea') as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null
    if (errEl?.textContent?.trim() && input) {
      seen.add(input)
      results.push({ field: labelText, reason: errEl.textContent.trim(), el: input })
    } else if (input && !input.disabled && (input.required || /\*/.test(wrap.querySelector('span')?.textContent || ''))) {
      const val = (input.value || '').trim()
      if (!val) {
        seen.add(input)
        results.push({ field: labelText, reason: 'This required field is empty.', el: input })
      }
    }
  })

  // 2. Standalone required inputs not inside .field
  root.querySelectorAll('input[required], select[required], textarea[required]').forEach((node) => {
    const input = node as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    if (input.disabled || seen.has(input)) return
    if (!(input.value || '').trim()) {
      const label =
        (input.id && root.querySelector(`label[for="${input.id}"]`)?.textContent?.replace(/\*/g, '').trim()) ||
        input.getAttribute('aria-label') ||
        ('placeholder' in input ? input.placeholder : '') ||
        input.name ||
        'Required field'
      results.push({ field: label, reason: 'This required field is empty.', el: input })
    }
  })

  return results
}
