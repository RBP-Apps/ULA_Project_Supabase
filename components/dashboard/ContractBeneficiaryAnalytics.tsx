'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  ExternalLink,
  Eye,
  FileCheck2,
  HardHat,
  Search,
  Users,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useBeneficiaries, useContracts, useLots } from '@/lib/ula/data'
import { indiaDay, fmtDate, jirComplete, stageOf, STAGE_ROUTE, useSettings } from '@/lib/ula/workflow'
import type { Beneficiary } from '@/lib/ula/types'
import { Chip, ProgressBar } from '@/components/ula/ui'
import { BeneficiaryDrawer } from '@/components/ula/BeneficiaryDrawer'

type SurveyFilter = 'All' | 'Completed' | 'Pending'
type WorkFilter = 'All' | 'Completed' | 'In Progress' | 'Pending' | 'Dropped'
type ActiveCard =
  | 'contracts'
  | 'totalBeneficiaries'
  | 'workCompleted'
  | 'surveyCompleted'
  | 'surveyPending'
  | 'workInProgress'
  | 'workPending'
  | null

interface BenRow {
  id: string
  b: Beneficiary
  contractId: string
  contractName: string
  packageCode: string
  lotNo: string
  surveyStatus: 'Completed' | 'Pending'
  surveyRawStatus: string
  surveyDate: string
  workStatus: 'Completed' | 'In Progress' | 'Pending' | 'Dropped'
  workPct: number
  currentStage: string
  pendingTasks: string
  lastUpdated: string
  href: string
}

interface ContractSummaryRow {
  id: string
  serialNo: string
  contractName: string
  packageCode: string
  total: number
  surveyCompleted: number
  surveyPending: number
  workCompleted: number
  workInProgress: number
  workPending: number
  dropped: number
  completionPct: number
  surveyPct: number
}

function getSurveyStatus(b: Beneficiary): 'Completed' | 'Pending' {
  return b.survey?.status === 'Accepted' ? 'Completed' : 'Pending'
}

function getWorkMetrics(
  b: Beneficiary,
  settings: ReturnType<typeof useSettings>
): { status: BenRow['workStatus']; pct: number; pendingTasks: string } {
  const s = b.survey || ({} as Beneficiary['survey'])
  const d = b.design || ({} as Beneficiary['design'])
  const inst = b.installation || ({} as Beneficiary['installation'])
  const qc = b.qc || ({} as Beneficiary['qc'])
  const portal = b.portal || ({} as Beneficiary['portal'])
  const comm = b.commissioning || ({} as Beneficiary['commissioning'])
  const st = stageOf(b)

  if (st === 'Dropped') {
    return {
      status: 'Dropped',
      pct: 0,
      pendingTasks: s.existingRts === 'Yes' ? 'Ineligible (existing rooftop solar)' : 'Rejected in CSPDCL review',
    }
  }

  const checks: [string, boolean][] = [
    ['Survey acceptance', s.status === 'Accepted'],
    ['Design approval', d.status === 'Approved'],
    ['Material dispatch', Boolean(b.dispatchedAt)],
    ['Material receipt', Boolean(b.received)],
    ['Installation', inst.status === 'Submitted'],
    ['QC pass', qc.status === 'Passed'],
    ['Portal upload', Boolean(portal.uploadedAt)],
    ['JIR signatures', jirComplete(b)],
    [
      'Commissioning',
      Boolean(
        comm.meterInstalledDate &&
          comm.certificate &&
          comm.certificateSigned &&
          comm.commissionedDate &&
          (comm.prAtCommissioning || 0) >= (settings.minPrCommissioning ?? 75)
      ),
    ],
  ]

  const doneCount = checks.filter(([, ok]) => ok).length
  const pct = Math.round((doneCount / checks.length) * 100)
  const remaining = checks.filter(([, ok]) => !ok).map(([label]) => label)

  if (st === 'Commissioned' || doneCount === checks.length) {
    return { status: 'Completed', pct: 100, pendingTasks: 'None (All completed)' }
  }

  const started =
    doneCount > 0 ||
    s.status === 'Submitted' ||
    Boolean(s.surveyDate) ||
    d.status === 'Submitted' ||
    (inst.status && inst.status !== 'Not Started') ||
    (qc.status && qc.status !== 'Pending') ||
    Boolean(comm.inspectionDate)

  return {
    status: started ? 'In Progress' : 'Pending',
    pct,
    pendingTasks: remaining.slice(0, 2).join(', ') + (remaining.length > 2 ? ` (+${remaining.length - 2})` : ''),
  }
}

const PAGE_SIZE = 15

export function ContractBeneficiaryAnalytics() {
  const contracts = useContracts()
  const lots = useLots()
  const beneficiaries = useBeneficiaries()
  const settings = useSettings()

  const [activeCard, setActiveCard] = useState<ActiveCard>(null)
  const [contractFilter, setContractFilter] = useState('')
  const [benSearch, setBenSearch] = useState('')
  const [surveyFilter, setSurveyFilter] = useState<SurveyFilter>('All')
  const [workFilter, setWorkFilter] = useState<WorkFilter>('All')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [viewBenId, setViewBenId] = useState<string | null>(null)

  const lotMap = useMemo(() => new Map(lots.map((l) => [l.id, l])), [lots])
  const contractMap = useMemo(() => new Map(contracts.map((c) => [c.id, c])), [contracts])

  // Build normalized beneficiary rows mapped strictly to actual contract via lot.contractId
  const { benRows, uniqueBenCount, duplicateAppNoCount } = useMemo(() => {
    const seenIds = new Set<string>()
    const seenAppNos = new Set<string>()
    let dupCount = 0
    const rows: BenRow[] = []

    for (const b of beneficiaries) {
      if (!b?.id || seenIds.has(b.id)) continue
      seenIds.add(b.id)

      const appKey = (b.appNo || '').trim().toUpperCase()
      if (appKey) {
        if (seenAppNos.has(appKey)) dupCount += 1
        else seenAppNos.add(appKey)
      }

      const lot = lotMap.get(b.lotId)
      const contract = lot?.contractId ? contractMap.get(lot.contractId) : undefined
      const surveyStatus = getSurveyStatus(b)
      const work = getWorkMetrics(b, settings)
      const st = stageOf(b)
      const lastUpdated = indiaDay(
        b.updatedAt ||
        b.commissioning?.commissionedDate ||
        b.portal?.uploadedAt ||
        b.installation?.submittedAt ||
        b.survey?.acceptedAt ||
        b.survey?.submittedAt ||
        b.survey?.surveyDate ||
        b.createdAt ||
        ''
      )

      rows.push({
        id: b.id,
        b,
        contractId: contract?.id || '__unassigned',
        contractName: contract?.contractName || 'Unassigned Contract',
        packageCode: contract?.packageCode || '—',
        lotNo: lot?.lotNo || '—',
        surveyStatus,
        surveyRawStatus: b.survey?.status || 'Pending',
        surveyDate: b.survey?.surveyDate || '',
        workStatus: work.status,
        workPct: work.pct,
        currentStage: st,
        pendingTasks: work.pendingTasks,
        lastUpdated,
        href: STAGE_ROUTE[st] || '/lots',
      })
    }

    rows.sort(
      (a, b) =>
        (b.lastUpdated || '').localeCompare(a.lastUpdated || '') ||
        (b.b.createdAt || '').localeCompare(a.b.createdAt || '') ||
        (b.id || '').localeCompare(a.id || '')
    )

    return {
      benRows: rows,
      uniqueBenCount: seenAppNos.size > 0 ? seenAppNos.size : seenIds.size,
      duplicateAppNoCount: dupCount,
    }
  }, [beneficiaries, lotMap, contractMap, settings])

  // Contract-wise rollup (includes every registered contract even with 0 beneficiaries)
  const contractSummaries = useMemo<ContractSummaryRow[]>(() => {
    const map = new Map<string, ContractSummaryRow>()
    for (const c of contracts) {
      map.set(c.id, {
        id: c.id,
        serialNo: c.serialNo || c.id,
        contractName: c.contractName || c.packageCode || c.id,
        packageCode: c.packageCode || '—',
        total: 0,
        surveyCompleted: 0,
        surveyPending: 0,
        workCompleted: 0,
        workInProgress: 0,
        workPending: 0,
        dropped: 0,
        completionPct: 0,
        surveyPct: 0,
      })
    }

    for (const r of benRows) {
      if (!map.has(r.contractId)) {
        map.set(r.contractId, {
          id: r.contractId,
          serialNo: '—',
          contractName: r.contractName,
          packageCode: r.packageCode,
          total: 0,
          surveyCompleted: 0,
          surveyPending: 0,
          workCompleted: 0,
          workInProgress: 0,
          workPending: 0,
          dropped: 0,
          completionPct: 0,
          surveyPct: 0,
        })
      }
      const row = map.get(r.contractId)!
      row.total += 1
      if (r.surveyStatus === 'Completed') row.surveyCompleted += 1
      else row.surveyPending += 1
      if (r.workStatus === 'Completed') row.workCompleted += 1
      else if (r.workStatus === 'In Progress') row.workInProgress += 1
      else if (r.workStatus === 'Pending') row.workPending += 1
      else row.dropped += 1
    }

    const list = Array.from(map.values()).map((row) => {
      const activeTotal = Math.max(0, row.total - row.dropped)
      return {
        ...row,
        completionPct: activeTotal ? Math.round((row.workCompleted / activeTotal) * 100) : 0,
        surveyPct: row.total ? Math.round((row.surveyCompleted / row.total) * 100) : 0,
      }
    })

    return list.sort((a, b) => b.total - a.total || a.contractName.localeCompare(b.contractName))
  }, [contracts, benRows])

  // Overall real-time totals
  const totals = useMemo(() => {
    const totalBen = benRows.length
    const surveyCompleted = benRows.filter((r) => r.surveyStatus === 'Completed').length
    const surveyPending = benRows.filter((r) => r.surveyStatus === 'Pending').length
    const workCompleted = benRows.filter((r) => r.workStatus === 'Completed').length
    const workInProgress = benRows.filter((r) => r.workStatus === 'In Progress').length
    const workPending = benRows.filter((r) => r.workStatus === 'Pending').length
    const dropped = benRows.filter((r) => r.workStatus === 'Dropped').length
    const activeTotal = Math.max(0, totalBen - dropped)
    return {
      totalContracts: contracts.length,
      totalBen,
      surveyCompleted,
      surveyPending,
      workCompleted,
      workInProgress,
      workPending,
      dropped,
      surveyPct: totalBen ? Math.round((surveyCompleted / totalBen) * 100) : 0,
      workPct: activeTotal ? Math.round((workCompleted / activeTotal) * 100) : 0,
      overallPct: activeTotal ? Math.round((benRows.filter((r) => r.workStatus !== 'Dropped').reduce((acc, r) => acc + r.workPct, 0)) / activeTotal) : 0,
    }
  }, [benRows, contracts.length])

  // Filtered beneficiary list
  const filteredBenRows = useMemo(() => {
    const q = benSearch.trim().toLowerCase()
    return benRows.filter((r) => {
      if (contractFilter && r.contractId !== contractFilter) return false
      if (surveyFilter !== 'All' && r.surveyStatus !== surveyFilter) return false
      if (workFilter !== 'All' && r.workStatus !== workFilter) return false
      if (fromDate && (!r.lastUpdated || r.lastUpdated < fromDate)) return false
      if (toDate && (!r.lastUpdated || r.lastUpdated > toDate)) return false
      if (q) {
        const hit = [r.b.name, r.b.appNo, r.b.consumerNo, r.b.referenceNo, r.contractName, r.packageCode, r.lotNo].some((x) =>
          x?.toLowerCase().includes(q)
        )
        if (!hit) return false
      }
      return true
    })
  }, [benRows, contractFilter, surveyFilter, workFilter, fromDate, toDate, benSearch])

  const totalPages = Math.max(1, Math.ceil(filteredBenRows.length / PAGE_SIZE))
  const curPage = Math.min(page, totalPages)
  const pagedRows = filteredBenRows.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE)
  const hasFilters = Boolean(contractFilter || benSearch.trim() || surveyFilter !== 'All' || workFilter !== 'All' || fromDate || toDate || activeCard)

  const scrollTo = (id: string) => {
    if (typeof document !== 'undefined') {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const handleCardClick = (card: Exclude<ActiveCard, null>) => {
    setActiveCard(card)
    setPage(1)
    if (card === 'contracts') {
      scrollTo('cba-contract-table')
      return
    }
    setContractFilter('')
    setBenSearch('')
    setFromDate('')
    setToDate('')
    setSurveyFilter(card === 'surveyCompleted' ? 'Completed' : card === 'surveyPending' ? 'Pending' : 'All')
    setWorkFilter(
      card === 'workCompleted'
        ? 'Completed'
        : card === 'workInProgress'
        ? 'In Progress'
        : card === 'workPending'
        ? 'Pending'
        : 'All'
    )
    scrollTo('cba-beneficiary-table')
  }

  const selectContract = (contractId: string) => {
    setContractFilter(contractId)
    setSurveyFilter('All')
    setWorkFilter('All')
    setActiveCard(null)
    setPage(1)
    scrollTo('cba-beneficiary-table')
  }

  const clearFilters = () => {
    setActiveCard(null)
    setContractFilter('')
    setBenSearch('')
    setSurveyFilter('All')
    setWorkFilter('All')
    setFromDate('')
    setToDate('')
    setPage(1)
  }

  const targetPageLink =
    surveyFilter !== 'All'
      ? { href: '/survey', label: 'Open Survey Page' }
      : workFilter === 'Completed'
      ? { href: '/commissioning', label: 'Open Commissioning' }
      : activeCard === 'contracts'
      ? { href: '/contract-compliance', label: 'Open Contract Register' }
      : { href: '/lots', label: 'Open Lots & Beneficiaries' }

  return (
    <section className="cba-section" aria-label="Contract and Compliance Register Analytics">
      <div className="cba-head">
        <div>
          <span className="eyebrow">Contract &amp; Compliance Register Analytics</span>
          <h2>Contract-wise &amp; Beneficiary Progress Summary</h2>
          <p>
            Click any summary card or contract row to filter beneficiary progress immediately without reloading the page.
            {duplicateAppNoCount > 0 && (
              <> ({totals.totalBen} contract entries · {uniqueBenCount} unique application numbers)</>
            )}
          </p>
        </div>
        <Link href="/contract-compliance" className="outline-btn btn-sm">
          <FileCheck2 className="w-3.5 h-3.5" /> Open Register
        </Link>
      </div>

      {/* 7 Summary KPI Cards */}
      <div className="cba-kpi-grid">
        <button
          type="button"
          className={`db-kpi-card ${activeCard === 'contracts' ? 'active' : ''}`}
          onClick={() => handleCardClick('contracts')}
        >
          <div className="db-kpi-top">
            <span>Total Contracts</span>
            <FileCheck2 className="w-4 h-4 text-teal-700" />
          </div>
          <strong>{totals.totalContracts}</strong>
          <small>Registered packages</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card ${activeCard === 'totalBeneficiaries' ? 'active' : ''}`}
          onClick={() => handleCardClick('totalBeneficiaries')}
        >
          <div className="db-kpi-top">
            <span>Total Beneficiaries</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <strong>{totals.totalBen}</strong>
          <small>{uniqueBenCount} unique site(s)</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card good ${activeCard === 'workCompleted' ? 'active' : ''}`}
          onClick={() => handleCardClick('workCompleted')}
        >
          <div className="db-kpi-top">
            <span>Completed Work</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <strong>{totals.workCompleted}</strong>
          <small>{totals.workPct}% commissioned</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card good ${activeCard === 'surveyCompleted' ? 'active' : ''}`}
          onClick={() => handleCardClick('surveyCompleted')}
        >
          <div className="db-kpi-top">
            <span>Survey Completed</span>
            <ClipboardCheck className="w-4 h-4 text-teal-600" />
          </div>
          <strong>{totals.surveyCompleted}</strong>
          <small>{totals.surveyPct}% accepted</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card warn ${activeCard === 'surveyPending' ? 'active' : ''}`}
          onClick={() => handleCardClick('surveyPending')}
        >
          <div className="db-kpi-top">
            <span>Survey Pending</span>
            <Clock3 className="w-4 h-4 text-orange-600" />
          </div>
          <strong>{totals.surveyPending}</strong>
          <small>Awaiting completion</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card info ${activeCard === 'workInProgress' ? 'active' : ''}`}
          onClick={() => handleCardClick('workInProgress')}
        >
          <div className="db-kpi-top">
            <span>Work In Progress</span>
            <HardHat className="w-4 h-4 text-blue-600" />
          </div>
          <strong>{totals.workInProgress}</strong>
          <small>Active execution</small>
        </button>

        <button
          type="button"
          className={`db-kpi-card bad ${activeCard === 'workPending' ? 'active' : ''}`}
          onClick={() => handleCardClick('workPending')}
        >
          <div className="db-kpi-top">
            <span>Work Pending</span>
            <BriefcaseBusiness className="w-4 h-4 text-rose-600" />
          </div>
          <strong>{totals.workPending}</strong>
          <small>{totals.dropped ? `${totals.dropped} dropped` : 'Not started yet'}</small>
        </button>
      </div>

      {/* Live Progress Visualization */}
      <div className="cba-progress-grid">
        <div className="card cba-progress-card">
          <div className="cba-prog-head">
            <span>Overall Project Progress</span>
            <strong>{totals.overallPct}%</strong>
          </div>
          <div className="progress-track cba-bar-lg">
            <div className="progress-fill good" style={{ width: `${totals.overallPct}%` }} />
          </div>
          <small className="muted">Average milestone completion across {Math.max(0, totals.totalBen - totals.dropped)} active beneficiaries</small>
        </div>

        <div className="card cba-progress-card">
          <div className="cba-prog-head">
            <span>Survey Completion (Completed vs Pending)</span>
            <strong>{totals.surveyPct}%</strong>
          </div>
          <div className="cba-split-bar">
            <span className="seg-done" style={{ width: `${totals.totalBen ? (totals.surveyCompleted / totals.totalBen) * 100 : 0}%` }} title={`Completed: ${totals.surveyCompleted}`} />
            <span className="seg-pend" style={{ width: `${totals.totalBen ? (totals.surveyPending / totals.totalBen) * 100 : 0}%` }} title={`Pending: ${totals.surveyPending}`} />
          </div>
          <small className="muted">Completed: {totals.surveyCompleted} · Pending: {totals.surveyPending}</small>
        </div>

        <div className="card cba-progress-card">
          <div className="cba-prog-head">
            <span>Work Status (Completed vs In Progress vs Pending)</span>
            <strong>{totals.workPct}%</strong>
          </div>
          <div className="cba-split-bar">
            <span className="seg-done" style={{ width: `${totals.totalBen ? (totals.workCompleted / totals.totalBen) * 100 : 0}%` }} title={`Completed: ${totals.workCompleted}`} />
            <span className="seg-wip" style={{ width: `${totals.totalBen ? (totals.workInProgress / totals.totalBen) * 100 : 0}%` }} title={`In Progress: ${totals.workInProgress}`} />
            <span className="seg-pend" style={{ width: `${totals.totalBen ? (totals.workPending / totals.totalBen) * 100 : 0}%` }} title={`Pending: ${totals.workPending}`} />
          </div>
          <small className="muted">
            Done: {totals.workCompleted} · WIP: {totals.workInProgress} · Pending: {totals.workPending}
          </small>
        </div>
      </div>

      {/* Contract-wise Beneficiary Details Table */}
      <section id="cba-contract-table" className="card table-card">
        <div className="toolbar-row">
          <div>
            <strong style={{ fontSize: 13 }}>Contract-wise Beneficiary Details</strong>
            <p className="muted" style={{ fontSize: 11, margin: '2px 0 0' }}>
              Click any contract row to inspect all beneficiaries inside it.
            </p>
          </div>
          <span className="db-count-pill">{contractSummaries.length} contract(s)</span>
        </div>
        <div className="table-wrap" style={{ maxHeight: 360 }}>
          <table>
            <thead>
              <tr>
                <th>Contract Name</th>
                <th style={{ textAlign: 'right' }}>Total Beneficiaries</th>
                <th style={{ textAlign: 'right' }}>Survey Completed</th>
                <th style={{ textAlign: 'right' }}>Survey Pending</th>
                <th style={{ textAlign: 'right' }}>Work Completed</th>
                <th style={{ textAlign: 'right' }}>Work In Progress</th>
                <th style={{ textAlign: 'right' }}>Work Pending</th>
                <th>Completion %</th>
                <th className="text-right sticky-action-header">Action</th>
              </tr>
            </thead>
            <tbody>
              {contractSummaries.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-slate-400">
                    No contracts registered in the database yet.
                  </td>
                </tr>
              ) : (
                contractSummaries.map((cs) => (
                  <tr
                    key={cs.id}
                    className={contractFilter === cs.id ? 'cba-row-active' : undefined}
                    style={{ cursor: 'pointer' }}
                    onClick={() => selectContract(cs.id)}
                  >
                    <td data-label="Contract Name"><strong>{cs.contractName}</strong></td>
                    <td data-label="Total Beneficiaries" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{cs.total}</td>
                    <td data-label="Survey Completed" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: '#0e7a6d', fontWeight: 600 }}>{cs.surveyCompleted}</td>
                    <td data-label="Survey Pending" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: cs.surveyPending ? '#c2410c' : '#64748b' }}>{cs.surveyPending}</td>
                    <td data-label="Work Completed" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: '#047857', fontWeight: 600 }}>{cs.workCompleted}</td>
                    <td data-label="Work In Progress" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: '#2563eb' }}>{cs.workInProgress}</td>
                    <td data-label="Work Pending" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: cs.workPending ? '#b91c1c' : '#64748b' }}>{cs.workPending}</td>
                    <td data-label="Completion %"><ProgressBar pct={cs.completionPct} /></td>
                    <td data-label="Action" className="text-right sticky-action-cell" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="outline-btn btn-sm" onClick={() => selectContract(cs.id)}>
                        <Eye className="w-3 h-3" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Beneficiary-wise Progress Tracking Table */}
      <section id="cba-beneficiary-table" className="card table-card">
        <div className="toolbar-row" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 13 }}>Beneficiary-wise Progress Tracking</strong>
              <span className="db-count-pill">{filteredBenRows.length} record(s)</span>
            </div>
            <p className="muted" style={{ fontSize: 11, margin: '2px 0 0' }}>
              Live stage completion, survey status, pending tasks, and last updated date.
            </p>
          </div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <Link href={targetPageLink.href} className="outline-btn btn-sm">
              <ExternalLink className="w-3 h-3" /> {targetPageLink.label}
            </Link>
            {hasFilters && (
              <button type="button" className="outline-btn btn-sm" onClick={clearFilters}>
                <X className="w-3 h-3" /> Clear Filters
              </button>
            )}
          </div>
        </div>

        <div className="cba-filters">
          <div className="db-filter-search" style={{ minWidth: 200 }}>
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Search beneficiary, app no., contract…"
              value={benSearch}
              onChange={(e) => {
                setBenSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <select
            className="db-filter-input"
            aria-label="Filter by contract"
            value={contractFilter}
            onChange={(e) => {
              setContractFilter(e.target.value)
              setActiveCard(null)
              setPage(1)
            }}
          >
            <option value="">All Contracts</option>
            {contractSummaries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.contractName} ({c.total})
              </option>
            ))}
          </select>
          <select
            className="db-filter-input"
            aria-label="Filter by survey status"
            value={surveyFilter}
            onChange={(e) => {
              setSurveyFilter(e.target.value as SurveyFilter)
              setActiveCard(null)
              setPage(1)
            }}
          >
            <option value="All">All Survey Status</option>
            <option value="Completed">Survey Completed</option>
            <option value="Pending">Survey Pending</option>
          </select>
          <select
            className="db-filter-input"
            aria-label="Filter by work status"
            value={workFilter}
            onChange={(e) => {
              setWorkFilter(e.target.value as WorkFilter)
              setActiveCard(null)
              setPage(1)
            }}
          >
            <option value="All">All Work Status</option>
            <option value="Completed">Completed</option>
            <option value="In Progress">In Progress</option>
            <option value="Pending">Pending</option>
            <option value="Dropped">Dropped</option>
          </select>
          <input
            type="date"
            className="db-filter-input"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value)
              setPage(1)
            }}
          />
          <input
            type="date"
            className="db-filter-input"
            aria-label="To date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value)
              setPage(1)
            }}
          />
        </div>

        <div className="table-wrap" style={{ maxHeight: 400 }}>
          <table>
            <thead>
              <tr>
                <th>Beneficiary Name</th>
                <th>Contract Name</th>
                <th>Survey Status</th>
                <th>Survey Date</th>
                <th>Work Status</th>
                <th>Work Completion %</th>
                <th>Pending Tasks</th>
                <th>Last Updated Date</th>
                <th className="text-right sticky-action-header">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-slate-400">
                    No beneficiaries match the selected card or filters.
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Beneficiary Name">
                      <button
                        type="button"
                        className="cell-title"
                        style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }}
                        onClick={() => setViewBenId(r.id)}
                      >
                        <strong>{r.b.name || '—'}</strong>
                      </button>
                    </td>
                    <td data-label="Contract Name">{r.contractName}</td>
                    <td data-label="Survey Status">
                      <Chip tone={r.surveyStatus === 'Completed' ? 'good' : 'warn'}>{r.surveyStatus}</Chip>
                    </td>
                    <td data-label="Survey Date">{r.surveyDate ? fmtDate(r.surveyDate) : '—'}</td>
                    <td data-label="Work Status">
                      <Chip
                        tone={
                          r.workStatus === 'Completed'
                            ? 'good'
                            : r.workStatus === 'In Progress'
                            ? 'info'
                            : r.workStatus === 'Dropped'
                            ? 'bad'
                            : 'warn'
                        }
                      >
                        {r.workStatus}
                      </Chip>
                    </td>
                    <td data-label="Work Completion %"><ProgressBar pct={r.workPct} /></td>
                    <td data-label="Pending Tasks" style={{ maxWidth: 260, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                      {r.pendingTasks}
                    </td>
                    <td data-label="Last Updated Date">{r.lastUpdated ? fmtDate(r.lastUpdated) : '—'}</td>
                    <td data-label="Actions" className="text-right sticky-action-cell">
                      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" className="action-icon-btn" title="View beneficiary details" onClick={() => setViewBenId(r.id)}>
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <Link href={r.href} className="action-icon-btn" title={`Open ${r.currentStage}`}>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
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
            {filteredBenRows.length === 0 ? 0 : (curPage - 1) * PAGE_SIZE + 1}–{Math.min(curPage * PAGE_SIZE, filteredBenRows.length)} of {filteredBenRows.length} beneficiary(ies)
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

      {viewBenId && <BeneficiaryDrawer id={viewBenId} onClose={() => setViewBenId(null)} />}
    </section>
  )
}
