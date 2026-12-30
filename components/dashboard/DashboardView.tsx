'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  Filter,
  HardHat,
  RefreshCw,
  Search,
  SolarPanel,
  Truck,
  WalletCards,
  X,
  XCircle,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { useAuth } from '@/lib/auth-context'
import { useAllowedPages, useMyRole } from '@/components/ula/users/roles'
import { isAdminTitle, isPagePermitted } from '@/lib/permissions'
import { complianceItems } from '@/lib/contracts-store'
import {
  useBeneficiaries,
  useContracts,
  useDispatches,
  useIps,
  useLots,
  useLotSummaries,
  usePurchaseOrders,
} from '@/lib/ula/data'
import { syncWithSupabase, useCollection, useDbStatus } from '@/lib/ula/storage'
import type { PaymentFollowUp, UlaRole } from '@/lib/ula/types'
import { indiaDay, toYmd,
  commissionedKw,
  isLotAtRisk,
  isLotPastDue,
  ldLabel,
  annexGSteps,
  fmtDate,
  fmtInrShort,
  packageLd,
  portfolioLdSummary,
  stageOf,
  today,
  useSettings,
  type Stage,
} from '@/lib/ula/workflow'
import { alertsFrom, ALL_ROLES, useWorkItems } from '@/lib/ula/alerts'
import { BeneficiaryDrawer } from '@/components/ula/BeneficiaryDrawer'
import { Chip, DaysChip, toast } from '@/components/ula/ui'
import {
  InteractiveBarChart,
  InteractiveLineChart,
  InteractivePieChart,
  InteractiveStackedBarChart,
  type ChartDatum,
  type LineDatum,
  type StackedDatum,
} from './DashboardCharts'
import { ContractBeneficiaryAnalytics } from './ContractBeneficiaryAnalytics'
import { DashboardProcessQueue } from '@/components/ula/ProcessAction'

type StatusBucket = 'completed' | 'inProgress' | 'pending' | 'delayed' | 'rejected'
type RecordKind = 'Site' | 'Contract' | 'Lot' | 'Alert' | 'Payment'

interface DashRecord {
  id: string
  kind: RecordKind
  refNo: string
  title: string
  subtitle: string
  stage: string
  statusLabel: string
  statusBucket: StatusBucket
  role: string
  owner: string
  district: string
  pkgId: string
  pkgCode: string
  kw: number
  value: number
  date: string
  href: string
  beneficiaryId?: string
  overdue?: boolean
}

const STAGE_OWNER_ROLE: Record<Stage, UlaRole> = {
  Survey: 'Survey team / IP surveyor',
  'CSPDCL Review': 'Liaison team (district)',
  Design: 'Engineering',
  'Awaiting Dispatch': 'Purchase / Stores',
  'In Transit': 'Dispatch team',
  Installation: 'IP (Installation Partner)',
  QC: 'QC team',
  'Portal Update': 'Portal / Sync team',
  Inspection: 'Liaison team (district)',
  Commissioning: 'Liaison team (district)',
  Commissioned: 'Billing / Accounts',
  Dropped: 'Project Coordinator',
}

const STAGE_HREF: Record<Stage, string> = {
  Survey: '/survey',
  'CSPDCL Review': '/survey',
  Design: '/design',
  'Awaiting Dispatch': '/dispatch',
  'In Transit': '/dispatch',
  Installation: '/installation',
  QC: '/qc',
  'Portal Update': '/portal-update',
  Inspection: '/jcr-status',
  Commissioning: '/commissioning',
  Commissioned: '/invoicing',
  Dropped: '/survey',
}

const BUCKET_META: Record<StatusBucket, { label: string; color: string; tone: 'good' | 'info' | 'warn' | 'bad' }> = {
  completed: { label: 'Completed', color: '#16a34a', tone: 'good' },
  inProgress: { label: 'In Progress', color: '#2563eb', tone: 'info' },
  pending: { label: 'Pending', color: '#ea580c', tone: 'warn' },
  delayed: { label: 'Delayed / Overdue', color: '#dc2626', tone: 'bad' },
  rejected: { label: 'Rejected / Dropped', color: '#7c3aed', tone: 'bad' },
}

const PAGE_SIZE = 15

function isoDate(v?: string): string {
  return indiaDay(v)
}

function getWeekKey(iso: string): string {
  if (!iso) return ''
  const d = new Date(`${iso}T00:00:00`)
  if (isNaN(d.getTime())) return ''
  const diff = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - diff)
  return toYmd(d)
}

function siteStatusBucket(
  stage: Stage,
  qcRejected: boolean,
  isOverdue: boolean
): StatusBucket {
  if (stage === 'Commissioned') return 'completed'
  if (stage === 'Dropped' || qcRejected) return 'rejected'
  if (isOverdue) return 'delayed'
  if (stage === 'Survey' || stage === 'Awaiting Dispatch' || stage === 'CSPDCL Review') return 'pending'
  return 'inProgress'
}

export function DashboardView() {
  const { user } = useAuth()
  const myRole = useMyRole()
  const dbStatus = useDbStatus()
  const contracts = useContracts()
  const lots = useLots()
  const summaries = useLotSummaries()
  const bens = useBeneficiaries()
  const pos = usePurchaseOrders()
  const dispatches = useDispatches()
  const ips = useIps()
  const payments = useCollection<PaymentFollowUp>('payments')
  const settings = useSettings()
  const workItems = useWorkItems()

  // ---------------- Unified Dashboard Filters ----------------
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('All')
  const [roleFilter, setRoleFilter] = useState<string>('All')
  const [userFilter, setUserFilter] = useState<string>('All')
  const [stageFilter, setStageFilter] = useState<string>('All')
  const [pkgFilter, setPkgFilter] = useState<string>('')
  const [districtFilter, setDistrictFilter] = useState<string>('')
  const [refSearch, setRefSearch] = useState<string>('')

  // Chart toggles
  const [barMode, setBarMode] = useState<'stage' | 'role' | 'user'>('stage')
  const [trendMode, setTrendMode] = useState<'daily' | 'weekly' | 'monthly'>('monthly')
  const [stackMode, setStackMode] = useState<'district' | 'package'>('district')

  // Active card / chart drill-down selection
  const [drill, setDrill] = useState<{
    id: string
    label: string
    predicate: (r: DashRecord) => boolean
  } | null>(null)
  const [selectedChartKey, setSelectedChartKey] = useState<string | null>(null)

  // Detailed table local state
  const [tableSearch, setTableSearch] = useState('')
  const [sortKey, setSortKey] = useState<'date' | 'refNo' | 'title' | 'stage' | 'statusLabel' | 'kw'>('date')
  const [sortDir, setSortDir] = useState<1 | -1>(-1)
  const [page, setPage] = useState(1)
  const [viewBenId, setViewBenId] = useState<string | null>(null)

  const allowedPages = useAllowedPages()
  const isAdmin = Boolean(user?.isAdmin || isAdminTitle(user?.role))
  const canOpen = (href: string) => {
    return isPagePermitted(href.split('?')[0], allowedPages, isAdmin)
  }

  const lotById = useMemo(() => new Map(lots.map((l) => [l.id, l])), [lots])
  const contractById = useMemo(() => new Map(contracts.map((c) => [c.id, c])), [contracts])
  const ipById = useMemo(() => new Map(ips.map((i) => [i.id, i])), [ips])
  const overdueRefSet = useMemo(() => {
    const s = new Set<string>()
    const todayStr = today()
    workItems.forEach((w) => {
      if (w.dueDate && w.dueDate < todayStr) {
        s.add(w.id)
        if (w.title) s.add(w.title)
      }
    })
    return s
  }, [workItems])

  // ---------------- Build Unified Live DB Record List ----------------
  const allSiteRecords = useMemo<DashRecord[]>(() => {
    const todayStr = today()
    return bens.map((b) => {
      const lot = lotById.get(b.lotId)
      const pkg = lot ? contractById.get(lot.contractId) : undefined
      const stage = stageOf(b)
      const ipName = b.ipId ? ipById.get(b.ipId)?.name || 'Assigned IP' : 'Unassigned'
      const qcRejected = b.qc?.status === 'Rejected' && stage === 'Installation'
      const lotSummary = summaries.find((s) => s.lot.id === b.lotId)
      const isDelayed =
        stage !== 'Commissioned' &&
        stage !== 'Dropped' &&
        Boolean(lotSummary?.overdue || (b.survey?.surveyDate && stage === 'Survey' && b.survey.surveyDate < todayStr && b.survey.status !== 'Accepted'))
      const bucket = siteStatusBucket(stage, qcRejected, isDelayed)
      const dateStr = isoDate(
        b.commissioning?.commissionedDate ||
          b.installation?.installedAt ||
          b.survey?.surveyDate ||
          lot?.allotmentDate ||
          b.createdAt
      )
      return {
        id: `SITE:${b.id}`,
        kind: 'Site',
        refNo: pkg?.serialNo || b.referenceNo || b.appNo || b.id,
        title: b.name,
        subtitle: `${b.sanctionedKw || 0} kW · ${lot?.lotNo || 'No Lot'}`,
        stage,
        statusLabel: qcRejected ? 'QC Rejected' : isDelayed ? 'Overdue' : BUCKET_META[bucket].label,
        statusBucket: bucket,
        role: STAGE_OWNER_ROLE[stage] || 'Project Coordinator',
        owner: ipName,
        district: b.district || lot?.district || 'Unassigned',
        pkgId: lot?.contractId || '',
        pkgCode: pkg?.packageCode || pkg?.contractName || 'No Package',
        kw: b.sanctionedKw || 0,
        value: 0,
        date: dateStr,
        href: STAGE_HREF[stage] || '/lots',
        beneficiaryId: b.id,
        overdue: isDelayed,
      }
    })
  }, [bens, lotById, contractById, ipById, summaries])

  const allContractRecords = useMemo<DashRecord[]>(() => {
    return contracts.map((c) => {
      const ms = complianceItems(c)
      const done = ms.filter((m) => m.done).length
      const bucket: StatusBucket =
        c.overallStatus === 'Compliant' || c.overallStatus === 'Completed'
          ? 'completed'
          : c.overallStatus === 'Overdue' || c.overallStatus === 'Expired'
          ? 'delayed'
          : c.overallStatus === 'At Risk'
          ? 'pending'
          : c.overallStatus === 'In Progress'
          ? 'inProgress'
          : 'pending'
      return {
        id: `CTR:${c.id}`,
        kind: 'Contract',
        refNo: c.serialNo || c.packageCode || c.id,
        title: c.contractName,
        subtitle: `${done}/${ms.length} milestones · ${c.entity}`,
        stage: 'Contract & Compliance',
        statusLabel: c.overallStatus || 'Not Started',
        statusBucket: bucket,
        role: 'Project Head',
        owner: c.entity || 'CSPDCL',
        district: c.circle || 'General',
        pkgId: c.id,
        pkgCode: c.packageCode || c.contractName,
        kw: c.kwp || 0,
        value: c.contractValue || 0,
        date: isoDate(c.createdAt || c.loaDate),
        href: `/contract-compliance/${c.id}`,
        overdue: bucket === 'delayed',
      }
    })
  }, [contracts])

  const allLotRecords = useMemo<DashRecord[]>(() => {
    return summaries.map((s) => {
      const pkg = contractById.get(s.lot.contractId)
      const bucket: StatusBucket = s.allCommissioned
        ? 'completed'
        : s.overdue
        ? 'delayed'
        : !s.lot.listLocked
        ? 'pending'
        : 'inProgress'
      return {
        id: `LOT:${s.lot.id}`,
        kind: 'Lot',
        refNo: pkg?.serialNo || s.lot.lotNo || s.lot.id,
        title: `Lot ${s.lot.lotNo}`,
        subtitle: `${s.commissioned}/${s.activeSites} sites done · ${s.kw} kW`,
        stage: s.allCommissioned ? 'Commissioned' : s.lot.materialReadyAt ? 'Dispatch & Execution' : 'Lots & Material',
        statusLabel: s.allCommissioned ? 'Completed' : s.overdue ? `${-s.daysLeft}d Overdue` : `${s.daysLeft}d left`,
        statusBucket: bucket,
        role: 'Project Coordinator',
        owner: pkg?.entity || 'Coordinator',
        district: s.lot.district || 'Unassigned',
        pkgId: s.lot.contractId || '',
        pkgCode: pkg?.packageCode || 'No Package',
        kw: s.kw || 0,
        value: s.ldAmount || 0,
        date: isoDate(s.lot.allotmentDate),
        href: `/lots/${s.lot.id}`,
        overdue: s.overdue,
      }
    })
  }, [summaries, contractById])

  const allPaymentRecords = useMemo<DashRecord[]>(() => {
    return payments.map((p) => {
      const lot = lotById.get(p.lotId)
      const pkg = lot ? contractById.get(lot.contractId) : undefined
      const expected = p.expected.reduce((a, e) => a + e.amount, 0)
      const received = p.receipts.reduce((a, r) => a + r.gross, 0)
      const outstanding = Math.max(0, expected - received - (p.writeOff?.amount || 0))
      const lastDesk = [...p.movements].sort((a, b) => a.date.localeCompare(b.date)).pop()
      return {
        id: `PAY:${p.id}`,
        kind: 'Payment',
        refNo: pkg?.serialNo || lot?.lotNo || p.lotId || p.id,
        title: `Payment File — ${lot?.lotNo || p.lotId}`,
        subtitle: lastDesk ? `Desk: ${lastDesk.desk}` : 'Not moved',
        stage: 'Payment Tracker',
        statusLabel: p.closed ? 'Closed' : outstanding > 0 ? 'Outstanding' : 'Open',
        statusBucket: p.closed ? 'completed' : 'pending',
        role: 'Billing / Accounts',
        owner: lastDesk?.desk || 'Accounts',
        district: lot?.district || 'Unassigned',
        pkgId: lot?.contractId || '',
        pkgCode: pkg?.packageCode || 'No Package',
        kw: 0,
        value: outstanding,
        date: isoDate(lastDesk?.date || lot?.allotmentDate),
        href: '/payment-tracker',
      }
    })
  }, [payments, lotById, contractById])

  const allRecords = useMemo<DashRecord[]>(
    () => [...allSiteRecords, ...allContractRecords, ...allLotRecords, ...allPaymentRecords],
    [allSiteRecords, allContractRecords, allLotRecords, allPaymentRecords]
  )

  // Dropdown options from live DB
  const districtOptions = useMemo(
    () => Array.from(new Set(allRecords.map((r) => r.district).filter((x) => x && x !== 'Unassigned'))).sort(),
    [allRecords]
  )
  const userOptions = useMemo(
    () => Array.from(new Set(allRecords.map((r) => r.owner).filter(Boolean))).sort(),
    [allRecords]
  )
  const stageOptions = useMemo(
    () => Array.from(new Set(allRecords.map((r) => r.stage).filter(Boolean))).sort(),
    [allRecords]
  )

  // Apply Global Filters simultaneously to ALL cards, charts, and table
  const filtered = useMemo(() => {
    const q = refSearch.trim().toLowerCase()
    return allRecords.filter((r) => {
      if (pkgFilter && r.pkgId !== pkgFilter) return false
      if (districtFilter && r.district !== districtFilter) return false
      if (statusFilter !== 'All' && r.statusBucket !== statusFilter) return false
      if (roleFilter !== 'All' && r.role !== roleFilter) return false
      if (userFilter !== 'All' && r.owner !== userFilter) return false
      if (stageFilter !== 'All' && r.stage !== stageFilter) return false
      if (fromDate && (!r.date || r.date < fromDate)) return false
      if (toDate && (!r.date || r.date > toDate)) return false
      if (q && ![r.refNo, r.title, r.subtitle, r.pkgCode, r.district, r.owner].some((x) => x.toLowerCase().includes(q))) {
        return false
      }
      return true
    })
  }, [allRecords, pkgFilter, districtFilter, statusFilter, roleFilter, userFilter, stageFilter, fromDate, toDate, refSearch])

  // Split slices for KPI counts (guaranteed synchronized with drill-down table!)
  const fSites = useMemo(() => filtered.filter((r) => r.kind === 'Site'), [filtered])
  const fContracts = useMemo(() => filtered.filter((r) => r.kind === 'Contract'), [filtered])
  const fLots = useMemo(() => filtered.filter((r) => r.kind === 'Lot'), [filtered])
  const fPayments = useMemo(() => filtered.filter((r) => r.kind === 'Payment'), [filtered])

  const fCompleted = useMemo(() => filtered.filter((r) => r.statusBucket === 'completed'), [filtered])
  const fInProgress = useMemo(() => filtered.filter((r) => r.statusBucket === 'inProgress'), [filtered])
  const fPending = useMemo(() => filtered.filter((r) => r.statusBucket === 'pending'), [filtered])
  const fDelayed = useMemo(() => filtered.filter((r) => r.statusBucket === 'delayed'), [filtered])
  const fRejected = useMemo(() => filtered.filter((r) => r.statusBucket === 'rejected'), [filtered])

  // By kW and without dropped sites, as in Reports
  const activeSiteCount = fSites.filter((r) => r.stage !== 'Dropped').length // same count as Lots & Beneficiaries (N-33)
  const { total: totalSiteKw, done: completedSiteKw, pct: siteCompletionPct } = commissionedKw(fSites.map((r) => ({ stage: r.stage as Stage, kw: r.kw })))
  const totalContractValue = fContracts.reduce((a, r) => a + r.value, 0)
  const totalOutstanding = fPayments.filter((r) => r.statusBucket !== 'completed').reduce((a, r) => a + r.value, 0)
  const alerts = useMemo(() => alertsFrom(workItems), [workItems])
  const riskLots = useMemo(
    () => summaries.filter(isLotAtRisk).sort((a, b) => a.daysLeft - b.daysLeft),
    [summaries]
  )
  const pastDueLots = useMemo(() => summaries.filter(isLotPastDue).length, [summaries])
  const ldPortfolio = useMemo(
    () => portfolioLdSummary(contracts, summaries, bens, settings),
    [contracts, summaries, bens, settings]
  )
  const totalLd = ldPortfolio.applied
  const notReadyLots = summaries.filter((s) => !s.lot.materialReadyAt && !s.allCommissioned && s.activeSites)
  const openPos = pos.filter((p) => p.status !== 'Received' && p.status !== 'Cancelled')
  const annexDelays = useMemo(
    () =>
      bens.flatMap((b) =>
        annexGSteps(b, settings.sla)
          .filter((s) => s.side === 'CSPDCL' && s.overBy > 0)
          .map((s) => ({ b, s }))
      ),
    [bens, settings.sla]
  )

  // ---------------- Chart Datasets ----------------
  const statusPieData = useMemo<ChartDatum[]>(
    () => [
      { key: 'completed', label: 'Completed', value: fCompleted.length, color: '#16a34a' },
      { key: 'inProgress', label: 'In Progress', value: fInProgress.length, color: '#2563eb' },
      { key: 'pending', label: 'Pending', value: fPending.length, color: '#ea580c' },
      { key: 'delayed', label: 'Delayed / Overdue', value: fDelayed.length, color: '#dc2626' },
      { key: 'rejected', label: 'Rejected / Dropped', value: fRejected.length, color: '#7c3aed' },
    ],
    [fCompleted.length, fInProgress.length, fPending.length, fDelayed.length, fRejected.length]
  )

  const completionDonutData = useMemo<ChartDatum[]>(() => {
    return [
      { key: 'site-done', label: 'Commissioned kW', value: completedSiteKw, color: '#0e7a6d' },
      { key: 'site-rem', label: 'Remaining kW', value: Math.max(0, totalSiteKw - completedSiteKw), color: '#cbd5e1' },
    ]
  }, [completedSiteKw, totalSiteKw])

  const barData = useMemo<ChartDatum[]>(() => {
    const palette = ['#0e7a6d', '#2563eb', '#ea580c', '#7c3aed', '#0891b2', '#65a30d', '#dc2626', '#475569']
    const counts = new Map<string, number>()
    filtered.forEach((r) => {
      const k = barMode === 'stage' ? r.stage : barMode === 'role' ? r.role : r.owner
      counts.set(k, (counts.get(k) || 0) + 1)
    })
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([label, value], i) => ({
        key: `${barMode}:${label}`,
        label,
        value,
        color: palette[i % palette.length],
      }))
  }, [filtered, barMode])

  const stackedData = useMemo<StackedDatum[]>(() => {
    const map = new Map<string, StackedDatum>()
    filtered.forEach((r) => {
      const key = stackMode === 'district' ? r.district : r.pkgCode
      const cur = map.get(key) || { key, label: key, completed: 0, inProgress: 0, pending: 0, delayed: 0 }
      if (r.statusBucket === 'completed') cur.completed++
      else if (r.statusBucket === 'inProgress') cur.inProgress++
      else if (r.statusBucket === 'pending') cur.pending++
      else cur.delayed++
      map.set(key, cur)
    })
    return Array.from(map.values())
      .sort((a, b) => b.completed + b.inProgress + b.pending + b.delayed - (a.completed + a.inProgress + a.pending + a.delayed))
      .slice(0, 8)
  }, [filtered, stackMode])

  const trendData = useMemo<LineDatum[]>(() => {
    const map = new Map<string, { label: string; total: number; completed: number }>()
    filtered.forEach((r) => {
      if (!r.date) return
      const key =
        trendMode === 'daily'
          ? r.date
          : trendMode === 'weekly'
          ? getWeekKey(r.date)
          : r.date.slice(0, 7)
      if (!key) return
      const label =
        trendMode === 'daily'
          ? r.date.slice(5)
          : trendMode === 'weekly'
          ? `Wk ${key.slice(5)}`
          : key
      const cur = map.get(key) || { label, total: 0, completed: 0 }
      cur.total++
      if (r.statusBucket === 'completed') cur.completed++
      map.set(key, cur)
    })
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([key, v]) => ({ key, ...v }))
  }, [filtered, trendMode])

  // ---------------- Drill-Down Helper ----------------
  const selectCard = (id: string, label: string, predicate: (r: DashRecord) => boolean) => {
    setPage(1)
    if (drill?.id === id) {
      setDrill(null)
      setSelectedChartKey(null)
    } else {
      setDrill({ id, label, predicate })
      setSelectedChartKey(null)
      setTimeout(() => {
        document.getElementById('db-records-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    }
  }

  const clearFilters = () => {
    setFromDate('')
    setToDate('')
    setStatusFilter('All')
    setRoleFilter('All')
    setUserFilter('All')
    setStageFilter('All')
    setPkgFilter('')
    setDistrictFilter('')
    setRefSearch('')
    setDrill(null)
    setSelectedChartKey(null)
    setTableSearch('')
    setPage(1)
  }

  const hasFilters = Boolean(
    fromDate || toDate || statusFilter !== 'All' || roleFilter !== 'All' || userFilter !== 'All' || stageFilter !== 'All' || pkgFilter || districtFilter || refSearch.trim()
  )

  // ---------------- Detailed Drill-Down Table Rows ----------------
  const tableRows = useMemo(() => {
    const base = drill ? filtered.filter(drill.predicate) : filtered
    const q = tableSearch.trim().toLowerCase()
    const searched = q
      ? base.filter((r) => [r.refNo, r.title, r.subtitle, r.kind, r.stage, r.role, r.owner, r.district, r.pkgCode].some((x) => x.toLowerCase().includes(q)))
      : base
    return [...searched].sort((a, b) => {
      const av = a[sortKey] ?? ''
      const bv = b[sortKey] ?? ''
      if (av < bv) return -1 * sortDir
      if (av > bv) return 1 * sortDir
      return 0
    })
  }, [filtered, drill, tableSearch, sortKey, sortDir])

  const totalPages = Math.max(1, Math.ceil(tableRows.length / PAGE_SIZE))
  const curPage = Math.min(page, totalPages)
  const pagedRows = tableRows.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE)

  const toggleSort = (k: typeof sortKey) => {
    if (sortKey === k) setSortDir((d) => (d === 1 ? -1 : 1))
    else {
      setSortKey(k)
      setSortDir(k === 'date' ? -1 : 1)
    }
  }

  // ---------------- Export CSV & Excel ----------------
  const exportRows = () =>
    tableRows.map((r) => ({
      'Reference No': r.refNo,
      Type: r.kind,
      Title: r.title,
      Details: r.subtitle,
      Stage: r.stage,
      Status: r.statusLabel,
      Department_Role: r.role,
      Owner_User: r.owner,
      District_Circle: r.district,
      Package: r.pkgCode,
      Capacity_kW: r.kw,
      Value_INR: r.value,
      Date: r.date,
    }))

  const handleExportCsv = () => {
    if (!tableRows.length) return toast('No rows to export', 'info')
    const ws = XLSX.utils.json_to_sheet(exportRows())
    const csv = XLSX.utils.sheet_to_csv(ws)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `suryasetu-dashboard-${today()}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast(`Exported ${tableRows.length} record(s) to CSV`, 'success')
  }

  const handleExportExcel = () => {
    if (!tableRows.length) return toast('No rows to export', 'info')
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(exportRows())
    XLSX.utils.book_append_sheet(wb, ws, 'Dashboard Records')
    XLSX.writeFile(wb, `suryasetu-dashboard-${today()}.xlsx`)
    toast(`Exported ${tableRows.length} record(s) to Excel`, 'success')
  }

  const copySummary = async () => {
    const lines = [
      `SuryaSetu ULA Dashboard Summary — ${fmtDate(today())}`,
      `Total filtered records: ${filtered.length} (${activeSiteCount} active sites, ${fSites.length - activeSiteCount} dropped sites, ${fContracts.length} contracts, ${fLots.length} lots)`,
      `Completed: ${fCompleted.length} · In Progress: ${fInProgress.length} · Pending: ${fPending.length} · Delayed: ${fDelayed.length} · Rejected: ${fRejected.length}`,
      `Active kW: ${totalSiteKw} · Commissioned kW: ${completedSiteKw} (${siteCompletionPct}%)`,
      `LD exposure: ${fmtInrShort(totalLd)} · Outstanding Receivable: ${fmtInrShort(totalOutstanding)}`,
      `Open POs: ${openPos.length} · Annex G CSPDCL delays: ${annexDelays.length}`,
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      toast('Daily summary copied to clipboard', 'success')
    } catch {
      toast('Clipboard unavailable in this browser', 'error')
    }
  }

  // Loading skeleton
  if (!dbStatus.isLoaded && dbStatus.isSyncing) {
    return (
      <div className="page-wrap">
        <div className="db-skeleton-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="db-skeleton-card" />
          ))}
        </div>
        <div className="db-skeleton-chart-grid">
          <div className="db-skeleton-chart" />
          <div className="db-skeleton-chart" />
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrap db-wrap">
      {/* Header */}
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            <span className="live-dot" />
            Live Monitoring &amp; Analytics
          </span>
          <h1>Control Room Dashboard</h1>
          <p>Click any KPI card or chart segment to immediately drill down into matching database records below.</p>
        </div>
        <div className="heading-actions">
          <button type="button" className="outline-btn" onClick={() => void syncWithSupabase(true)} title="Refresh live database data">
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
          <button type="button" className="outline-btn" onClick={copySummary}>
            <Copy className="w-4 h-4" />
            <span>Copy Summary</span>
          </button>
          <Link href="/lots" className="primary-btn">
            <BriefcaseBusiness className="w-4 h-4" />
            <span>Lot Register</span>
          </Link>
        </div>
      </div>

      {/* Priority Pending, Overdue & Blocked Process Queue */}
      <DashboardProcessQueue />

      {/* Database Error State */}
      {dbStatus.error && (
        <div className="db-error-banner" role="alert">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{dbStatus.error}</span>
          <button type="button" className="outline-btn btn-sm" onClick={() => void syncWithSupabase(true)}>
            Retry
          </button>
        </div>
      )}

      {/* Contract & Compliance Register Detailed Analytics */}
      <ContractBeneficiaryAnalytics />

      {/* Unified Global Filter Bar */}
      <section className="card db-filter-bar" aria-label="Dashboard global filters">
        <div className="db-filter-head">
          <span className="db-filter-title">
            <Filter className="w-3.5 h-3.5 text-teal-700" /> Global Filters
          </span>
          <span className="db-filter-count">
            Showing <strong>{filtered.length}</strong> of {allRecords.length} live records
          </span>
          {hasFilters && (
            <button type="button" className="outline-btn btn-sm" onClick={clearFilters}>
              <X className="w-3 h-3" /> Reset Filters
            </button>
          )}
        </div>
        <div className="db-filter-grid">
          <div className="db-filter-search">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Reference no., name, lot..."
              value={refSearch}
              onChange={(e) => {
                setRefSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1) }} aria-label="From date" title="From date" className="db-filter-input" />
          <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1) }} aria-label="To date" title="To date" className="db-filter-input" />
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }} aria-label="Status" className="db-filter-input">
            <option value="All">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="inProgress">In Progress</option>
            <option value="pending">Pending</option>
            <option value="delayed">Delayed / Overdue</option>
            <option value="rejected">Rejected / Dropped</option>
          </select>
          <select value={stageFilter} onChange={(e) => { setStageFilter(e.target.value); setPage(1) }} aria-label="Workflow Stage" className="db-filter-input">
            <option value="All">All Stages</option>
            {stageOptions.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1) }} aria-label="Department or Role" className="db-filter-input">
            <option value="All">All Departments / Roles</option>
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <select value={userFilter} onChange={(e) => { setUserFilter(e.target.value); setPage(1) }} aria-label="User or Owner" className="db-filter-input">
            <option value="All">All Users / Owners</option>
            {userOptions.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
          <select value={pkgFilter} onChange={(e) => { setPkgFilter(e.target.value); setPage(1) }} aria-label="Package" className="db-filter-input">
            <option value="">All Packages</option>
            {contracts.map((c) => (
              <option key={c.id} value={c.id}>{c.packageCode || c.contractName}</option>
            ))}
          </select>
          <select value={districtFilter} onChange={(e) => { setDistrictFilter(e.target.value); setPage(1) }} aria-label="District" className="db-filter-input">
            <option value="">All Districts / Circles</option>
            {districtOptions.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </section>

      {/* Interactive Clickable KPI Cards (8 compact enterprise cards) */}
      <div className="db-kpi-grid">
        <button
          type="button"
          className={`db-kpi-card ${drill?.id === 'all' ? 'active' : ''}`}
          onClick={() => selectCard('all', 'All Filtered Records', () => true)}
        >
          <div className="db-kpi-top">
            <span>Total Records</span>
            <BriefcaseBusiness className="w-4 h-4 text-teal-600" />
          </div>
          <strong>{filtered.length}</strong>
          <small>{activeSiteCount} active sites · {totalSiteKw} kW{fSites.length > activeSiteCount ? ` · ${fSites.length - activeSiteCount} dropped` : ''}</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card good ${drill?.id === 'completed' ? 'active' : ''}`}
          onClick={() => selectCard('completed', 'Completed Records', (r) => r.statusBucket === 'completed')}
        >
          <div className="db-kpi-top">
            <span>Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <strong>{fCompleted.length}</strong>
          <small>{completedSiteKw} kW commissioned ({siteCompletionPct}%)</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card info ${drill?.id === 'inProgress' ? 'active' : ''}`}
          onClick={() => selectCard('inProgress', 'In Progress Records', (r) => r.statusBucket === 'inProgress')}
        >
          <div className="db-kpi-top">
            <span>In Progress</span>
            <HardHat className="w-4 h-4 text-blue-600" />
          </div>
          <strong>{fInProgress.length}</strong>
          <small>Active execution stages</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card warn ${drill?.id === 'pending' ? 'active' : ''}`}
          onClick={() => selectCard('pending', 'Pending Action Records', (r) => r.statusBucket === 'pending')}
        >
          <div className="db-kpi-top">
            <span>Pending</span>
            <Clock3 className="w-4 h-4 text-orange-600" />
          </div>
          <strong>{fPending.length}</strong>
          <small>Awaiting action / approval</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card bad ${drill?.id === 'delayed' ? 'active' : ''}`}
          onClick={() => selectCard('delayed', 'Delayed / Overdue Records', (r) => r.statusBucket === 'delayed')}
        >
          <div className="db-kpi-top">
            <span>Delayed / Overdue</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <strong>{fDelayed.length}</strong>
          <small>{pastDueLots} lots past due · {riskLots.length} at risk (overdue or ≤ 7 days) · LD {fmtInrShort(totalLd)}</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card purple ${drill?.id === 'rejected' ? 'active' : ''}`}
          onClick={() => selectCard('rejected', 'Rejected / Dropped Records', (r) => r.statusBucket === 'rejected')}
        >
          <div className="db-kpi-top">
            <span>Rejected / Dropped</span>
            <XCircle className="w-4 h-4 text-violet-600" />
          </div>
          <strong>{fRejected.length}</strong>
          <small>QC rework or ineligible</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card ${drill?.id === 'contracts' ? 'active' : ''}`}
          onClick={() => selectCard('contracts', 'Contract Packages', (r) => r.kind === 'Contract')}
        >
          <div className="db-kpi-top">
            <span>Contracts</span>
            <FileCheck2 className="w-4 h-4 text-teal-700" />
          </div>
          <strong>{fContracts.length}</strong>
          <small>{totalContractValue > 0 ? `₹${(totalContractValue / 1e7).toFixed(2)} Cr value` : 'No value entered'}</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card warn ${drill?.id === 'payments' ? 'active' : ''}`}
          onClick={() => selectCard('payments', 'Payment Files', (r) => r.kind === 'Payment')}
        >
          <div className="db-kpi-top">
            <span>Receivables / Alerts</span>
            <WalletCards className="w-4 h-4 text-amber-600" />
          </div>
          <strong>{fmtInrShort(totalOutstanding)}</strong>
          <small>{fPayments.length} files · {alerts.filter((a) => a.severity === 'high').length} critical alerts</small>
        </button>
      </div>

      {/* Interactive Graphs & Visualizations */}
      <div className="db-charts-grid">
        {/* Pie Chart */}
        <section className="card db-chart-card">
          <div className="db-chart-head">
            <div>
              <h3>Status-wise Distribution</h3>
              <p>Click any slice to filter the table below</p>
            </div>
            <span className="db-chart-tag">Pie Chart</span>
          </div>
          <InteractivePieChart
            data={statusPieData}
            activeKey={selectedChartKey}
            onSelect={(d) => {
              setSelectedChartKey(d.key === selectedChartKey ? null : d.key)
              selectCard(`status:${d.key}`, `Status: ${d.label}`, (r) => r.statusBucket === d.key)
            }}
          />
        </section>

        {/* Donut Chart */}
        <section className="card db-chart-card">
          <div className="db-chart-head">
            <div>
              <h3>Site Completion Progress</h3>
              <p>{completedSiteKw.toLocaleString('en-IN')} / {totalSiteKw.toLocaleString('en-IN')} kW commissioned</p>
            </div>
            <span className="db-chart-tag">Donut Chart</span>
          </div>
          <InteractivePieChart
            data={completionDonutData}
            donut
            centerValue={`${siteCompletionPct}%`}
            centerLabel="Completed"
            activeKey={selectedChartKey}
            onSelect={(d) => {
              setSelectedChartKey(d.key === selectedChartKey ? null : d.key)
              if (d.key === 'site-done') {
                selectCard('donut-done', 'Commissioned Sites', (r) => r.kind === 'Site' && r.statusBucket === 'completed')
              } else {
                selectCard('donut-rem', 'Remaining Active Sites', (r) => r.kind === 'Site' && r.stage !== 'Commissioned' && r.stage !== 'Dropped')
              }
            }}
          />
        </section>

        {/* Bar Chart */}
        <section className="card db-chart-card">
          <div className="db-chart-head">
            <div>
              <h3>Performance Breakdown</h3>
              <p>Click any bar to view its records</p>
            </div>
            <div className="db-mini-tabs">
              {(['stage', 'role', 'user'] as const).map((m) => (
                <button key={m} type="button" className={barMode === m ? 'active' : ''} onClick={() => setBarMode(m)}>
                  {m === 'stage' ? 'Stage' : m === 'role' ? 'Dept/Role' : 'User/IP'}
                </button>
              ))}
            </div>
          </div>
          <InteractiveBarChart
            data={barData}
            activeKey={selectedChartKey}
            onSelect={(d) => {
              setSelectedChartKey(d.key === selectedChartKey ? null : d.key)
              selectCard(
                `bar:${d.key}`,
                `${barMode === 'stage' ? 'Stage' : barMode === 'role' ? 'Role' : 'User'}: ${d.label}`,
                (r) => (barMode === 'stage' ? r.stage === d.label : barMode === 'role' ? r.role === d.label : r.owner === d.label)
              )
            }}
          />
        </section>

        {/* Stacked Bar Chart */}
        <section className="card db-chart-card">
          <div className="db-chart-head">
            <div>
              <h3>Completed vs Pending vs In Progress</h3>
              <p>Click any segment to filter records</p>
            </div>
            <div className="db-mini-tabs">
              <button type="button" className={stackMode === 'district' ? 'active' : ''} onClick={() => setStackMode('district')}>District</button>
              <button type="button" className={stackMode === 'package' ? 'active' : ''} onClick={() => setStackMode('package')}>Package</button>
            </div>
          </div>
          <InteractiveStackedBarChart
            data={stackedData}
            activeKey={selectedChartKey}
            onSelect={(key, label, bucket) => {
              const selKey = bucket ? `${key}:${bucket}` : key
              setSelectedChartKey(selKey === selectedChartKey ? null : selKey)
              selectCard(
                `stack:${selKey}`,
                bucket ? `${label} — ${bucket}` : label,
                (r) => {
                  const matchGrp = stackMode === 'district' ? r.district === label : r.pkgCode === label
                  if (!bucket) return matchGrp
                  if (bucket === 'delayed') return matchGrp && (r.statusBucket === 'delayed' || r.statusBucket === 'rejected')
                  return matchGrp && r.statusBucket === bucket
                }
              )
            }}
          />
        </section>

        {/* Line Trend Chart (Full Width) */}
        <section className="card db-chart-card db-chart-wide">
          <div className="db-chart-head">
            <div>
              <h3>Execution Trend</h3>
              <p>Real-time record volume &amp; completions over time (click a point to filter)</p>
            </div>
            <div className="db-mini-tabs">
              {(['daily', 'weekly', 'monthly'] as const).map((m) => (
                <button key={m} type="button" className={trendMode === m ? 'active' : ''} onClick={() => setTrendMode(m)}>
                  {m === 'daily' ? 'Daily' : m === 'weekly' ? 'Weekly' : 'Monthly'}
                </button>
              ))}
            </div>
          </div>
          <InteractiveLineChart
            data={trendData}
            activeKey={selectedChartKey}
            onSelect={(d) => {
              setSelectedChartKey(d.key === selectedChartKey ? null : d.key)
              selectCard(`trend:${d.key}`, `Period: ${d.label}`, (r) => {
                if (!r.date) return false
                if (trendMode === 'daily') return r.date === d.key
                if (trendMode === 'weekly') return getWeekKey(r.date) === d.key
                return r.date.slice(0, 7) === d.key
              })
            }}
          />
        </section>
      </div>

      {/* Interactive Detailed Drill-Down Table */}
      <section id="db-records-table" className="card table-card" style={{ marginTop: 18 }}>
        <div className="db-table-head">
          <div>
            <div className="db-table-title-row">
              <h2>{drill ? drill.label : 'All Filtered Live Records'}</h2>
              <span className="db-count-pill">{tableRows.length} record(s)</span>
              {drill && (
                <button
                  type="button"
                  className="outline-btn btn-sm"
                  onClick={() => {
                    setDrill(null)
                    setSelectedChartKey(null)
                    setPage(1)
                  }}
                >
                  <X className="w-3 h-3" /> Clear Selection
                </button>
              )}
            </div>
            <p className="muted" style={{ fontSize: 11, margin: '2px 0 0' }}>
              Sorted by latest date first · Exactly synchronized with the selected KPI card or chart segment.
            </p>
          </div>
          <div className="row">
            <div className="db-filter-search" style={{ minWidth: 210 }}>
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Filter table rows..."
                value={tableSearch}
                onChange={(e) => {
                  setTableSearch(e.target.value)
                  setPage(1)
                }}
              />
            </div>
            <button type="button" className="outline-btn btn-sm" onClick={handleExportCsv}>
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button type="button" className="primary-btn btn-sm" onClick={handleExportExcel}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
            </button>
          </div>
        </div>

        <div className="table-wrap" style={{ maxHeight: 460, overflowX: 'auto', overflowY: 'auto' }}>
          <table style={{ width: 'max-content', minWidth: '100%' }}>
            <thead>
              <tr>
                <th className="sortable sticky-th" onClick={() => toggleSort('refNo')}>Reference No.</th>
                <th className="sortable sticky-th" onClick={() => toggleSort('title')}>Record Title</th>
                <th className="sticky-th">Details</th>
                <th className="sticky-th">Type</th>
                <th className="sortable sticky-th" onClick={() => toggleSort('stage')}>Stage</th>
                <th className="sortable sticky-th" onClick={() => toggleSort('statusLabel')}>Status</th>
                <th className="sticky-th">Dept / Role</th>
                <th className="sticky-th">Owner / User</th>
                <th className="sticky-th">District</th>
                <th className="sticky-th">Package Code</th>
                <th className="sortable sticky-th" onClick={() => toggleSort('kw')} style={{ textAlign: 'right' }}>Capacity (kW)</th>
                <th className="sticky-th" style={{ textAlign: 'right' }}>Value (₹)</th>
                <th className="sortable sticky-th" onClick={() => toggleSort('date')}>Date</th>
                <th className="text-right sticky-th sticky-action-header">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={14} className="text-center py-10 text-slate-400">
                    No records match the current selection or filters.
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Reference No.">
                      <button
                        type="button"
                        className="db-ref-pill"
                        title="Click to copy reference number"
                        onClick={() => {
                          if (navigator.clipboard) {
                            void navigator.clipboard.writeText(r.refNo)
                            toast(`Copied ${r.refNo}`, 'info')
                          }
                        }}
                      >
                        {r.refNo}
                      </button>
                    </td>
                    <td data-label="Record Title"><strong>{r.title}</strong></td>
                    <td data-label="Details" style={{ maxWidth: 240, whiteSpace: 'normal', overflowWrap: 'anywhere' }}><small>{r.subtitle || '—'}</small></td>
                    <td data-label="Type"><Chip>{r.kind}</Chip></td>
                    <td data-label="Stage">{r.stage}</td>
                    <td data-label="Status">
                      <Chip tone={BUCKET_META[r.statusBucket].tone}>{r.statusLabel}</Chip>
                    </td>
                    <td data-label="Dept / Role"><small>{r.role}</small></td>
                    <td data-label="Owner / User">{r.owner}</td>
                    <td data-label="District">{r.district || '—'}</td>
                    <td data-label="Package Code">{r.pkgCode || '—'}</td>
                    <td data-label="Capacity (kW)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.kw > 0 ? r.kw : '—'}</td>
                    <td data-label="Value (₹)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.value > 0 ? fmtInrShort(r.value) : '—'}</td>
                    <td data-label="Date" style={{ whiteSpace: 'nowrap' }}>{r.date ? fmtDate(r.date) : '—'}</td>
                    <td data-label="Actions" className="text-right sticky-action-cell">
                      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                        {r.beneficiaryId && (
                          <button
                            type="button"
                            className="action-icon-btn"
                            title="View Details"
                            onClick={() => setViewBenId(r.beneficiaryId!)}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canOpen(r.href) && (
                          <Link href={r.href} className="action-icon-btn" title={`Open in ${r.stage}`}>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <span>
            {tableRows.length === 0 ? 0 : (curPage - 1) * PAGE_SIZE + 1}–{Math.min(curPage * PAGE_SIZE, tableRows.length)} of {tableRows.length} record(s)
          </span>
          <div className="row">
            <button type="button" className="outline-btn btn-sm" disabled={curPage <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
              <ChevronLeft className="w-3 h-3" />
            </button>
            <span>Page {curPage} / {totalPages}</span>
            <button type="button" className="outline-btn btn-sm" disabled={curPage >= totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </section>

      {/* Operational Risk Panels (Preserved Live Insights) */}
      <div className="ula-grid-2" style={{ marginTop: 18 }}>
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Lots at Risk (Day-30 SLA)</h2>
              <p>{pastDueLots} past due · {riskLots.length} at risk (overdue or due within 7 days)</p>
            </div>
            <Link href="/lots" className="more-btn">All Lots <ChevronRight className="w-3.5 h-3.5" /></Link>
          </div>
          <div className="table-scroll">
            <table style={{ minWidth: 0 }}>
              <thead><tr><th>Lot No.</th><th>District</th><th>Due</th><th>Done</th><th>LD</th></tr></thead>
              <tbody>
                {riskLots.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-6 text-slate-400">No lot is at risk.</td></tr>
                ) : riskLots.slice(0, 6).map((s) => (
                  <tr key={s.lot.id}>
                    <td data-label="Lot No."><Link href={`/lots/${s.lot.id}`}><strong>{s.lot.lotNo}</strong></Link></td>
                    <td data-label="District">{s.lot.district || '—'}</td>
                    <td data-label="Due"><DaysChip days={s.daysLeft} /></td>
                    <td data-label="Done">{s.commissioned}/{s.activeSites}</td>
                    <td data-label="LD">{s.ldWeeks ? <Chip tone="bad">{ldLabel(s, fmtInrShort)}</Chip> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2>Material &amp; CSPDCL Alerts</h2>
              <p>{notReadyLots.length} lot(s) not ready · {openPos.length} open POs · {annexDelays.length} Annex G delays</p>
            </div>
            <Link href="/material-purchase" className="more-btn">Purchase <ChevronRight className="w-3.5 h-3.5" /></Link>
          </div>
          <div className="table-scroll">
            <table style={{ minWidth: 0 }}>
              <thead><tr><th>Reference</th><th>Detail</th><th>Type</th><th>Action</th></tr></thead>
              <tbody>
                {openPos.slice(0, 3).map((p) => (
                  <tr key={p.id}>
                    <td data-label="Reference"><strong>{p.poNo || 'PR'}</strong></td>
                    <td data-label="Detail">{p.vendor || '—'}</td>
                    <td data-label="Type"><Chip tone="warn">{p.status}</Chip></td>
                    <td data-label="Action"><Link href="/material-purchase" className="action-icon-btn"><ArrowRight className="w-3.5 h-3.5" /></Link></td>
                  </tr>
                ))}
                {notReadyLots.slice(0, 3).map((s) => (
                  <tr key={s.lot.id}>
                    <td data-label="Reference"><strong>{s.lot.lotNo}</strong></td>
                    <td data-label="Detail">Material Ready pending</td>
                    <td data-label="Type"><Chip tone="info">{s.activeSites} sites</Chip></td>
                    <td data-label="Action"><Link href="/material-purchase" className="action-icon-btn"><ArrowRight className="w-3.5 h-3.5" /></Link></td>
                  </tr>
                ))}
                {openPos.length === 0 && notReadyLots.length === 0 && (
                  <tr><td colSpan={4} className="text-center py-6 text-slate-400">All lots are material ready.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {viewBenId && <BeneficiaryDrawer id={viewBenId} onClose={() => setViewBenId(null)} />}
    </div>
  )
}
