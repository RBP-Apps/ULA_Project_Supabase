'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Plus,
  Search,
  FileCheck2,
  CheckCircle2,
  AlertTriangle,
  Clock3,
  Eye,
  Pencil,
  ClipboardList,
  Trash2,
  Filter,
  ChevronDown,
  ChevronUp,
  FileText,
  Shield,
  Layers,
  Building,
  Paperclip,
  Calendar,
  IndianRupee,
  MapPin,
  Check,
  Maximize2,
  Minimize2,
} from 'lucide-react'
import { Contract } from '@/lib/types'
import {
  saveStoredContractAsync,
  deleteStoredContractAsync,
  blankContract,
  complianceItems,
} from '@/lib/contracts-store'
import { useContracts } from '@/lib/ula/data'
import { StatusPill } from './StatusPill'
import { ContractFormModal } from './ContractFormModal'
import { ComplianceDrawer } from './ComplianceDrawer'

function fmtInr(n: number | undefined): string {
  if (typeof n !== 'number' || isNaN(n) || n === 0) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n)
}

function isoDateOnly(val?: string): string {
  if (!val) return ''
  return val.slice(0, 10)
}

function fmtRegDate(val?: string): string {
  if (!val) return '—'
  const d = new Date(val.length === 10 ? `${val}T00:00:00` : val)
  if (isNaN(d.getTime())) return val.slice(0, 10)
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function DocPill({ doc, label }: { doc?: string; label?: string }) {
  if (!doc) return <span className="text-slate-400 text-xs">—</span>
  const isUrl = doc.startsWith('http://') || doc.startsWith('https://') || doc.startsWith('/')
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200 max-w-[150px] truncate"
      title={doc}
    >
      <Paperclip className="w-3 h-3 shrink-0 text-teal-600" />
      {isUrl ? (
        <a
          href={doc}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline truncate text-teal-700 font-semibold"
          onClick={(e) => e.stopPropagation()}
        >
          {label || doc.split('/').pop() || 'View Doc'}
        </a>
      ) : (
        <span className="truncate">{label || doc}</span>
      )}
    </span>
  )
}

export function ContractList() {
  const contracts = useContracts()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [viewMode, setViewMode] = useState<'detailed' | 'compact'>('detailed')
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [activeContract, setActiveContract] = useState<Contract | null>(null)
  const [complianceDrawerOpen, setComplianceDrawerOpen] = useState(false)
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({})

  const toggleRow = (id: string) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const toggleExpandAll = () => {
    const allExpanded = contracts.length > 0 && contracts.every((c) => expandedRows[c.id])
    if (allExpanded) {
      setExpandedRows({})
    } else {
      const next: Record<string, boolean> = {}
      contracts.forEach((c) => {
        next[c.id] = true
      })
      setExpandedRows(next)
    }
  }

  const hasActiveFilter = Boolean(searchQuery.trim() || statusFilter !== 'All' || fromDate || toDate)

  const filteredContracts = contracts
    .filter((c) => {
      const q = searchQuery.toLowerCase()
      const matchesSearch =
        c.contractName.toLowerCase().includes(q) ||
        c.packageCode.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.serialNo && c.serialNo.toLowerCase().includes(q)) ||
        c.entity.toLowerCase().includes(q) ||
        (c.circle && c.circle.toLowerCase().includes(q)) ||
        (c.division && c.division.toLowerCase().includes(q)) ||
        (c.packageName && c.packageName.toLowerCase().includes(q)) ||
        (c.loaNumber && c.loaNumber.toLowerCase().includes(q)) ||
        (c.pbgNumber && c.pbgNumber.toLowerCase().includes(q)) ||
        (c.agreementNumber && c.agreementNumber.toLowerCase().includes(q))

      const matchesStatus =
        statusFilter === 'All' || c.overallStatus.toLowerCase() === statusFilter.toLowerCase()

      const regDate = isoDateOnly(c.createdAt)
      const matchesFrom = !fromDate || (regDate && regDate >= fromDate)
      const matchesTo = !toDate || (regDate && regDate <= toDate)

      return matchesSearch && matchesStatus && matchesFrom && matchesTo
    })
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))

  // Metric counts
  const totalCount = contracts.length
  const compliantCount = contracts.filter((c) => c.overallStatus === 'Compliant').length
  const pendingCount = contracts.filter((c) =>
    complianceItems(c).some((item) => !item.done)
  ).length
  const atRiskCount = contracts.filter(
    (c) => c.overallStatus === 'At Risk' || c.overallStatus === 'Overdue'
  ).length

  const handleSaveContract = async (saved: Contract) => {
    const ok = await saveStoredContractAsync(saved)
    if (ok) {
      setFormModalOpen(false)
    }
  }

  const handleDeleteContract = async (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete contract "${name}"?`)) {
      await deleteStoredContractAsync(id)
    }
  }

  const openAddModal = () => {
    setActiveContract({ ...blankContract })
    setFormModalOpen(true)
  }

  const openEditModal = (c: Contract) => {
    setActiveContract(c)
    setFormModalOpen(true)
  }

  const openCompliance = (c: Contract) => {
    setActiveContract(c)
    setComplianceDrawerOpen(true)
  }

  const isAllExpanded = contracts.length > 0 && contracts.every((c) => expandedRows[c.id])

  return (
    <div className="page-wrap">
      {/* Header */}
      {/* <div className="page-header">
        <div>
          <span className="eyebrow">Project Setup · Stage 1</span>
          <h1>Contract & Compliance Register</h1>
          <p className="text-sm text-slate-500">
            Comprehensive register of all CSPDCL tender packages, LOA terms, PBG guarantees, agreements, GTP approvals, drawings, and insurance.
          </p>
        </div>

        <button type="button" className="primary-btn" onClick={openAddModal}>
          <Plus className="w-4 h-4" />
          <span>Add Contract Package</span>
        </button>
      </div> */}

      <div
  className="page-header"
  style={{
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    gap: '32px',
    marginBottom: '28px',
    padding: '8px 0 12px',
  }}
>
  <div style={{ flex: 1, minWidth: 0 }}>
    <span className="eyebrow">
      Project Setup · Stage 1
    </span>

    <h1 style={{
      margin: '10px 0 6px',
      lineHeight: '1.3'
    }}>
      Contract & Compliance Register
    </h1>

    <p
      className="text-sm text-slate-500"
      style={{
        margin: 0,
        lineHeight: '1.6'
      }}
    >
      Comprehensive register of all CSPDCL tender packages, LOA terms, PBG guarantees, agreements, GTP approvals, drawings, and insurance.
    </p>
  </div>

  <button
    type="button"
    className="primary-btn"
    onClick={openAddModal}
    style={{
      marginLeft: 'auto',
      flexShrink: 0,
      whiteSpace: 'nowrap',
      padding: '12px 20px',
      alignSelf: 'center'
    }}
  >
    <Plus className="w-4 h-4" />
    <span>Add Contract Package</span>
  </button>
</div>

      {/* Summary KPI Cards */}
      <div className="stat-grid contract-stats">
        <button
          type="button"
          className="stat-card summary-card"
          onClick={() => setStatusFilter('All')}
        >
          <div className="stat-top">
            <span className="stat-label">Total Contracts</span>
            <div className="stat-icon teal">
              <FileCheck2 className="w-4 h-4" />
            </div>
          </div>
          <strong className="stat-value">{totalCount}</strong>
          <div className="stat-foot">
            <span>All packages under execution</span>
          </div>
        </button>

        <button
          type="button"
          className="stat-card summary-card accent-blue"
          onClick={() => setStatusFilter('Compliant')}
        >
          <div className="stat-top">
            <span className="stat-label">Fully Compliant</span>
            <div className="stat-icon blue">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <strong className="stat-value">{compliantCount}</strong>
          <div className="stat-foot">
            <span className="positive">All milestones cleared</span>
          </div>
        </button>

        <button
          type="button"
          className="stat-card summary-card accent-amber"
          onClick={() => setStatusFilter('At Risk')}
        >
          <div className="stat-top">
            <span className="stat-label">Compliance Pending</span>
            <div className="stat-icon amber">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <strong className="stat-value">{pendingCount}</strong>
          <div className="stat-foot">
            <span>Awaiting document clearance</span>
          </div>
        </button>

        <button
          type="button"
          className="stat-card summary-card accent-rose"
          onClick={() => setStatusFilter('Overdue')}
        >
          <div className="stat-top">
            <span className="stat-label">At Risk / Overdue</span>
            <div className="stat-icon rose">
              <Clock3 className="w-4 h-4" />
            </div>
          </div>
          <strong className="stat-value">{atRiskCount}</strong>
          <div className="stat-foot">
            <span className="negative">Requires immediate action</span>
          </div>
        </button>
      </div>

      {/* Main Table Card */}
      <section className="card table-card">
        {/* Table Toolbar */}
        <div className="table-toolbar" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div className="search-box table-search" style={{ minWidth: 260 }}>
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by contract, code, entity, circle, LOA, PBG..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {/* Status Filter */}
            <div className="table-filter-group">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter contracts by status"
              >
                <option value="All">All Statuses</option>
                <option value="Compliant">Compliant</option>
                <option value="In Progress">In Progress</option>
                <option value="At Risk">At Risk</option>
                <option value="Overdue">Overdue</option>
                <option value="Not Started">Not Started</option>
              </select>
            </div>

            {/* Registration Date Range Filter */}
            <div className="table-filter-group" title="Filter by Registration Date">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="Registered from date"
                style={{ border: 0, background: 'transparent', fontSize: 11, color: '#3b535d', outline: 'none', width: 115 }}
              />
              <span style={{ fontSize: 10, color: '#94a3b8' }}>to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="Registered to date"
                style={{ border: 0, background: 'transparent', fontSize: 11, color: '#3b535d', outline: 'none', width: 115 }}
              />
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                className="outline-btn btn-sm"
                onClick={() => {
                  setSearchQuery('')
                  setStatusFilter('All')
                  setFromDate('')
                  setToDate('')
                }}
                style={{ fontSize: 11, padding: '6px 10px' }}
              >
                Clear Filters
              </button>
            )}

            {/* View Mode Toggle */}
            <div className="table-filter-group" style={{ padding: '4px 6px' }}>
              <button
                type="button"
                onClick={() => setViewMode('detailed')}
                style={{
                  border: 0,
                  background: viewMode === 'detailed' ? '#168e80' : 'transparent',
                  color: viewMode === 'detailed' ? '#ffffff' : '#57727d',
                  padding: '4px 8px',
                  borderRadius: 5,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Detailed (All Fields)
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compact')}
                style={{
                  border: 0,
                  background: viewMode === 'compact' ? '#168e80' : 'transparent',
                  color: viewMode === 'compact' ? '#ffffff' : '#57727d',
                  padding: '4px 8px',
                  borderRadius: 5,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Compact
              </button>
            </div>

            {/* Expand / Collapse All Rows */}
            <button
              type="button"
              className="outline-btn btn-sm"
              onClick={toggleExpandAll}
              style={{ fontSize: 11, padding: '6px 10px' }}
            >
              {isAllExpanded ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Collapse All</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Expand All Details</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Table Wrap */}
        <div
          className="table-wrap contract-table-wrap"
          style={{
            overflowX: 'auto',
            overflowY: 'auto',
            maxHeight: 400,
            width: '100%',
            position: 'relative',
          }}
        >
          <table
            style={{
              width: '100%',
              minWidth: viewMode === 'detailed' ? 1720 : 1240,
              borderCollapse: 'separate',
              borderSpacing: 0,
            }}
          >
            <thead>
              <tr style={{ background: '#f8fafb' }}>
                <th
                  style={{
                    width: 36,
                    textAlign: 'center',
                    padding: '10px 6px',
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  #
                </th>
                <th
                  style={{
                    minWidth: 132,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  Serial No.
                </th>
                <th
                  style={{
                    minWidth: 118,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  Registered Date
                </th>
                <th
                  style={{
                    minWidth: 200,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  Contract / Package & Scheme
                </th>
                <th
                  style={{
                    minWidth: 140,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  Circle & Division
                </th>
                <th
                  style={{
                    minWidth: 110,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  Entity
                </th>
                <th
                  style={{
                    minWidth: 140,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  Capacity & Value (₹)
                </th>
                <th
                  style={{
                    minWidth: 150,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  LOA Details
                </th>
                <th
                  style={{
                    minWidth: 160,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  PBG (10% Security)
                </th>
                <th
                  style={{
                    minWidth: 150,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  Agreement Details
                </th>
                {viewMode === 'detailed' && (
                  <>
                    <th
                      style={{
                        minWidth: 140,
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        background: '#f8fafb',
                        borderBottom: '1px solid #e2eaed',
                      }}
                    >
                      GTP Approval
                    </th>
                    <th
                      style={{
                        minWidth: 130,
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        background: '#f8fafb',
                        borderBottom: '1px solid #e2eaed',
                      }}
                    >
                      Drawings
                    </th>
                    <th
                      style={{
                        minWidth: 160,
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        background: '#f8fafb',
                        borderBottom: '1px solid #e2eaed',
                      }}
                    >
                      Insurance Details
                    </th>
                    <th
                      style={{
                        minWidth: 140,
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        background: '#f8fafb',
                        borderBottom: '1px solid #e2eaed',
                      }}
                    >
                      Inspection Call
                    </th>
                  </>
                )}
                <th
                  style={{
                    minWidth: 100,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  Progress
                </th>
                <th
                  style={{
                    minWidth: 110,
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                  }}
                >
                  Overall Status
                </th>
                <th
                  className="sticky-action-header"
                  style={{
                    width: 130,
                    minWidth: 130,
                    textAlign: 'right',
                    position: 'sticky',
                    top: 0,
                    right: 0,
                    zIndex: 30,
                    background: '#f8fafb',
                    borderBottom: '1px solid #e2eaed',
                    borderLeft: '1px solid #e2eaed',
                    boxShadow: '-3px 0 6px rgba(0, 0, 0, 0.05)',
                    padding: '10px 12px',
                  }}
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredContracts.map((c) => {
                const milestones = complianceItems(c)
                const doneCount = milestones.filter((m) => m.done).length
                const pct = Math.round((doneCount / milestones.length) * 100)
                const isExpanded = !!expandedRows[c.id]
                const pbgAmt = c.pbgAmount || Math.round((c.contractValue || 0) * 0.1)

                return (
                  <React.Fragment key={c.id}>
                    {/* Main Row */}
                    <tr
                      style={{
                        borderBottom: isExpanded ? '1px dashed #d5e4e7' : '1px solid #edf2f4',
                        background: isExpanded ? '#f6faf9' : 'transparent',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      {/* Expand Toggle */}
                      <td style={{ textAlign: 'center', padding: '8px 4px' }}>
                        <button
                          type="button"
                          className="action-icon-btn"
                          style={{ padding: 3, border: 0, background: 'transparent' }}
                          title={isExpanded ? 'Collapse row' : 'Expand full contract details'}
                          onClick={() => toggleRow(c.id)}
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-teal-700" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-500" />
                          )}
                        </button>
                      </td>

                      {/* Unique Serial Number */}
                      <td>
                        <button
                          type="button"
                          onClick={() => {
                            const sn = c.serialNo || c.id
                            if (sn && typeof navigator !== 'undefined' && navigator.clipboard) {
                              void navigator.clipboard.writeText(sn)
                            }
                          }}
                          title="Permanent Unique Serial No. (Click to copy)"
                          style={{
                            border: '1px solid #bce4dc',
                            background: '#eefaf7',
                            color: '#0e6f63',
                            borderRadius: 6,
                            padding: '3px 8px',
                            fontSize: 10.5,
                            fontWeight: 700,
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {c.serialNo || c.id}
                        </button>
                      </td>

                      {/* Registered Date */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600, color: '#274751', whiteSpace: 'nowrap' }}>
                          <Calendar className="w-3 h-3 text-teal-600 shrink-0" />
                          <span>{fmtRegDate(c.createdAt)}</span>
                        </div>
                      </td>

                      {/* Contract Name & Scheme */}
                      <td>
                        <Link href={`/contract-compliance/${c.id}`} className="contract-title-link">
                          <strong style={{ color: '#13323c' }}>{c.contractName}</strong>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                            <span className="chip" style={{ fontSize: 9.5, padding: '1px 5px' }}>
                              {c.packageCode}
                            </span>
                            {c.packageName && (
                              <span style={{ fontSize: 10, color: '#687f88' }}>
                                {c.packageName}
                              </span>
                            )}
                          </div>
                        </Link>
                      </td>

                      {/* Location: Circle & Division */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <span style={{ fontWeight: 600, color: '#274751', fontSize: 11.5 }}>
                            📍 {c.circle || '—'}
                          </span>
                          <span style={{ fontSize: 10, color: '#7a8e96' }}>
                            Div: {c.division || '—'}
                          </span>
                        </div>
                      </td>

                      {/* Entity */}
                      <td>
                        <span className="entity-chip">{c.entity}</span>
                      </td>

                      {/* Capacity & Contract Value */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <strong style={{ color: '#106f62', fontSize: 12 }}>
                            {c.kwp ? `${c.kwp} kWp` : '—'}
                          </strong>
                          <span style={{ fontSize: 10.5, color: '#33505a', fontWeight: 600 }}>
                            {fmtInr(c.contractValue)}
                          </span>
                        </div>
                      </td>

                      {/* LOA Details */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <span style={{ fontSize: 11, fontWeight: 600, color: '#274751' }}>
                              {c.loaNumber || '—'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#73878f' }}>
                            <span>Issue: {c.loaDate || '—'}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                            <StatusPill value={c.loaAcceptanceStatus || 'Pending'} />
                            <DocPill doc={c.loaDocument} label="LOA PDF" />
                          </div>
                        </div>
                      </td>

                      {/* PBG Details */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: 11, fontWeight: 600, color: '#274751' }}>
                              {c.pbgNumber || '—'}
                            </span>
                            <StatusPill value={c.pbgStatus || 'Pending'} />
                          </div>
                          <span style={{ fontSize: 10.5, color: '#047857', fontWeight: 600 }}>
                            {fmtInr(pbgAmt)} (10%)
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 10, color: '#73878f' }}>
                            <span>Exp: {c.pbgExpiryDate || '—'}</span>
                            <DocPill doc={c.pbgDocument} label="PBG" />
                          </div>
                        </div>
                      </td>

                      {/* Agreement Details */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: 11, fontWeight: 600, color: '#274751' }}>
                              {c.agreementNumber || '—'}
                            </span>
                            <StatusPill value={c.agreementStatus || 'Pending'} />
                          </div>
                          <span style={{ fontSize: 10, color: '#73878f' }}>
                            Agr Date: {c.agreementDate || '—'}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 10, color: '#73878f' }}>
                            <span>Signed: {c.signedDate || '—'}</span>
                            <DocPill doc={c.agreementDocument} label="Agreement" />
                          </div>
                        </div>
                      </td>

                      {/* Detailed View Only Columns */}
                      {viewMode === 'detailed' && (
                        <>
                          {/* GTP */}
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                              <StatusPill value={c.gtpStatus || 'Not Submitted'} />
                              <span style={{ fontSize: 9.5, color: '#73878f' }}>
                                Appr: {c.gtpApprovedDate || '—'}
                              </span>
                              <DocPill doc={c.gtpDocument} label="GTP Doc" />
                            </div>
                          </td>

                          {/* Drawings */}
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                              <StatusPill value={c.drawingStatus || 'Not Submitted'} />
                              <span style={{ fontSize: 9.5, color: '#73878f' }}>
                                Appr: {c.drawingApprovedDate || '—'}
                              </span>
                              <DocPill doc={c.drawingDocument} label="Drawings" />
                            </div>
                          </td>

                          {/* Insurance */}
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <span style={{ fontSize: 10.5, fontWeight: 600, color: '#274751' }}>
                                  {c.insuranceProvider || '—'}
                                </span>
                                <StatusPill value={c.insuranceStatus || 'Pending'} />
                              </div>
                              <span style={{ fontSize: 9.5, color: '#73878f' }}>
                                Pol: {c.insurancePolicyNumber || '—'}
                              </span>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 9.5, color: '#73878f' }}>
                                <span>Exp: {c.insuranceExpiryDate || '—'}</span>
                                <DocPill doc={c.insuranceDocument} label="Policy" />
                              </div>
                            </div>
                          </td>

                          {/* Inspection */}
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                              <StatusPill value={c.inspectionStatus || 'Pending'} />
                              <span style={{ fontSize: 9.5, color: '#73878f' }}>
                                Ref: {c.inspectionReference || '—'}
                              </span>
                              <span style={{ fontSize: 9.5, color: '#73878f' }}>
                                Date: {c.inspectionDate || '—'}
                              </span>
                            </div>
                          </td>
                        </>
                      )}

                      {/* Progress */}
                      <td>
                        <div className="progress-cell">
                          <div className="progress-track" style={{ width: 60 }}>
                            <div
                              className={`progress-fill ${
                                pct === 100 ? 'good' : pct < 50 ? 'bad' : 'risk'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span style={{ fontSize: 10.5 }}>{pct}%</span>
                        </div>
                      </td>

                      {/* Overall Status */}
                      <td>
                        <StatusPill value={c.overallStatus} />
                      </td>

                      {/* Actions */}
                      <td
                        className={`text-right sticky-action-cell ${isExpanded ? 'is-expanded' : ''}`}
                        style={{
                          width: 130,
                          minWidth: 130,
                          position: 'sticky',
                          right: 0,
                          zIndex: 15,
                          background: isExpanded ? '#f6faf9' : '#ffffff',
                          borderBottom: isExpanded ? '1px dashed #d5e4e7' : '1px solid #edf2f4',
                          borderLeft: '1px solid #e2eaed',
                          boxShadow: '-3px 0 6px rgba(0, 0, 0, 0.05)',
                          padding: '8px 12px',
                        }}
                      >
                        <div
                          className="row-actions"
                          style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}
                        >
                          <button
                            type="button"
                            className="action-icon-btn"
                            title={isExpanded ? 'Collapse fields' : 'Expand all fields'}
                            onClick={() => toggleRow(c.id)}
                            style={{ color: isExpanded ? '#168e80' : undefined }}
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <Link
                            href={`/contract-compliance/${c.id}`}
                            className="action-icon-btn"
                            title="View Full Dashboard"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            className="action-icon-btn"
                            title="Edit Contract Form"
                            onClick={() => openEditModal(c)}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            className="action-icon-btn"
                            title="View Checklist"
                            onClick={() => openCompliance(c)}
                          >
                            <ClipboardList className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            className="action-icon-btn danger"
                            title="Delete Contract"
                            onClick={() => handleDeleteContract(c.id, c.contractName)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* EXPANDED INLINE DETAIL CARD ROW: Shows all fields filled in Add New Contract Package */}
                    {isExpanded && (
                      <tr
                        style={{
                          background: '#f8fcfa',
                          borderBottom: '2px solid #bfe3dc',
                        }}
                      >
                        <td
                          colSpan={viewMode === 'detailed' ? 17 : 13}
                          style={{ padding: '16px 20px' }}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #dce8eb', paddingBottom: 8 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <FileCheck2 className="w-4 h-4 text-teal-700" />
                                <strong style={{ fontSize: 13, color: '#13323c' }}>
                                  Full Record Details: {c.contractName} ({c.packageCode})
                                </strong>
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 700,
                                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                    background: '#eefaf7',
                                    color: '#0e6f63',
                                    border: '1px solid #bce4dc',
                                    borderRadius: 6,
                                    padding: '2px 7px',
                                  }}
                                >
                                  Serial: {c.serialNo || c.id}
                                </span>
                                <span style={{ fontSize: 10.5, color: '#64748b' }}>
                                  Registered: {fmtRegDate(c.createdAt)}
                                </span>
                              </div>
                              <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                  type="button"
                                  className="outline-btn btn-sm"
                                  onClick={() => openEditModal(c)}
                                  style={{ padding: '4px 10px', fontSize: 11 }}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Edit in Form</span>
                                </button>
                                <Link
                                  href={`/contract-compliance/${c.id}`}
                                  className="primary-btn btn-sm"
                                  style={{ padding: '4px 10px', fontSize: 11 }}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Open Package</span>
                                </Link>
                              </div>
                            </div>

                            {/* 4 Categorized Information Blocks */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
                              {/* 1. Basic Information */}
                              <div style={{ background: '#ffffff', border: '1px solid #dbe6e9', borderRadius: 8, padding: '12px 14px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, color: '#106f62', fontWeight: 700, fontSize: 12 }}>
                                  <Building className="w-3.5 h-3.5" />
                                  <span>1. Basic Contract Information</span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', fontSize: 11 }}>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Package Name</span>
                                    <strong style={{ color: '#1c3640' }}>{c.contractName}</strong>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Package Code</span>
                                    <strong style={{ color: '#1c3640' }}>{c.packageCode}</strong>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Executing Entity</span>
                                    <span style={{ color: '#1c3640' }}>{c.entity}</span>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Package Scheme</span>
                                    <span style={{ color: '#1c3640' }}>{c.packageName || '—'}</span>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Total Capacity</span>
                                    <strong style={{ color: '#047857' }}>{c.kwp} kWp</strong>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Contract Value</span>
                                    <strong style={{ color: '#047857' }}>{fmtInr(c.contractValue)}</strong>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Circle</span>
                                    <span style={{ color: '#1c3640' }}>{c.circle || '—'}</span>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Division</span>
                                    <span style={{ color: '#1c3640' }}>{c.division || '—'}</span>
                                  </div>
                                </div>
                              </div>

                              {/* 2. LOA Details */}
                              <div style={{ background: '#ffffff', border: '1px solid #dbe6e9', borderRadius: 8, padding: '12px 14px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, color: '#106f62', fontWeight: 700, fontSize: 12 }}>
                                  <FileCheck2 className="w-3.5 h-3.5" />
                                  <span>2. Letter of Award (LOA)</span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', fontSize: 11 }}>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>LOA Number</span>
                                    <strong style={{ color: '#1c3640' }}>{c.loaNumber || '—'}</strong>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>LOA Issue Date</span>
                                    <span style={{ color: '#1c3640' }}>{c.loaDate || '—'}</span>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>LOA Acceptance Date</span>
                                    <span style={{ color: '#1c3640' }}>{c.loaAcceptanceDate || '—'}</span>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Acceptance Status</span>
                                    <StatusPill value={c.loaAcceptanceStatus || 'Pending'} />
                                  </div>
                                  <div style={{ gridColumn: 'span 2', marginTop: 4 }}>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>LOA Document</span>
                                    <DocPill doc={c.loaDocument} label={c.loaDocument ? 'View Uploaded LOA PDF' : 'Not uploaded'} />
                                  </div>
                                </div>
                              </div>

                              {/* 3. PBG & Agreement */}
                              <div style={{ background: '#ffffff', border: '1px solid #dbe6e9', borderRadius: 8, padding: '12px 14px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, color: '#106f62', fontWeight: 700, fontSize: 12 }}>
                                  <Shield className="w-3.5 h-3.5" />
                                  <span>3. PBG & Agreement</span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', fontSize: 11 }}>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>PBG Number</span>
                                    <strong style={{ color: '#1c3640' }}>{c.pbgNumber || '—'}</strong>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>PBG Amount (10%)</span>
                                    <strong style={{ color: '#047857' }}>{fmtInr(pbgAmt)}</strong>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>PBG Issue Date</span>
                                    <span style={{ color: '#1c3640' }}>{c.pbgIssueDate || '—'}</span>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>PBG Expiry Date</span>
                                    <span style={{ color: '#1c3640' }}>{c.pbgExpiryDate || '—'}</span>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>PBG Status</span>
                                    <StatusPill value={c.pbgStatus || 'Pending'} />
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>PBG Document</span>
                                    <DocPill doc={c.pbgDocument} label="PBG Doc" />
                                  </div>
                                  <div style={{ borderTop: '1px solid #f0f4f5', paddingTop: 4, gridColumn: 'span 2', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px' }}>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Agreement Number</span>
                                      <strong style={{ color: '#1c3640' }}>{c.agreementNumber || '—'}</strong>
                                    </div>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Agreement Status</span>
                                      <StatusPill value={c.agreementStatus || 'Pending'} />
                                    </div>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Agreement Date</span>
                                      <span style={{ color: '#1c3640' }}>{c.agreementDate || '—'}</span>
                                    </div>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Signed Date</span>
                                      <span style={{ color: '#1c3640' }}>{c.signedDate || '—'}</span>
                                    </div>
                                    <div style={{ gridColumn: 'span 2' }}>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Signed Agreement Document</span>
                                      <DocPill doc={c.agreementDocument} label="Agreement PDF" />
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* 4. GTP, Drawings, Insurance & Inspection */}
                              <div style={{ background: '#ffffff', border: '1px solid #dbe6e9', borderRadius: 8, padding: '12px 14px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, color: '#106f62', fontWeight: 700, fontSize: 12 }}>
                                  <Layers className="w-3.5 h-3.5" />
                                  <span>4. GTP, Drawings, Insurance & Inspection</span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', fontSize: 11 }}>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>GTP Status</span>
                                    <StatusPill value={c.gtpStatus || 'Not Submitted'} />
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>GTP Approved Date</span>
                                    <span style={{ color: '#1c3640' }}>{c.gtpApprovedDate || '—'}</span>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>GTP Approved By</span>
                                    <span style={{ color: '#1c3640' }}>{c.gtpApprovedBy || '—'}</span>
                                  </div>
                                  <div>
                                    <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>GTP Document</span>
                                    <DocPill doc={c.gtpDocument} label="GTP Document" />
                                  </div>
                                  <div style={{ borderTop: '1px solid #f0f4f5', paddingTop: 4, gridColumn: 'span 2', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px' }}>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Drawings Status</span>
                                      <StatusPill value={c.drawingStatus || 'Not Submitted'} />
                                    </div>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Drawings Approved Date</span>
                                      <span style={{ color: '#1c3640' }}>{c.drawingApprovedDate || '—'}</span>
                                    </div>
                                    <div style={{ gridColumn: 'span 2' }}>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Drawings Document</span>
                                      <DocPill doc={c.drawingDocument} label="Approved Drawings" />
                                    </div>
                                  </div>
                                  <div style={{ borderTop: '1px solid #f0f4f5', paddingTop: 4, gridColumn: 'span 2', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px' }}>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Insurance Provider</span>
                                      <span style={{ color: '#1c3640' }}>{c.insuranceProvider || '—'}</span>
                                    </div>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Policy Number</span>
                                      <span style={{ color: '#1c3640' }}>{c.insurancePolicyNumber || '—'}</span>
                                    </div>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Policy Dates</span>
                                      <span style={{ color: '#1c3640' }}>{c.insuranceStartDate || '—'} to {c.insuranceExpiryDate || '—'}</span>
                                    </div>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Insurance Status</span>
                                      <StatusPill value={c.insuranceStatus || 'Pending'} />
                                    </div>
                                  </div>
                                  <div style={{ borderTop: '1px solid #f0f4f5', paddingTop: 4, gridColumn: 'span 2', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px' }}>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Inspection Call Status</span>
                                      <StatusPill value={c.inspectionStatus || 'Pending'} />
                                    </div>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Inspection Reference</span>
                                      <span style={{ color: '#1c3640' }}>{c.inspectionReference || '—'}</span>
                                    </div>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Inspection Date</span>
                                      <span style={{ color: '#1c3640' }}>{c.inspectionDate || '—'}</span>
                                    </div>
                                    <div>
                                      <span style={{ color: '#7a8e96', display: 'block', fontSize: 10 }}>Inspection Due Date</span>
                                      <span style={{ color: '#1c3640' }}>{c.inspectionDueDate || '—'}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })}
            </tbody>
          </table>

          {filteredContracts.length === 0 && (
            <div className="empty-state">
              <FileCheck2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3>No contract packages found</h3>
              <p>Try adjusting your search criteria or add a new contract package.</p>
            </div>
          )}
        </div>
      </section>

      {/* Add / Edit Modal */}
      {formModalOpen && activeContract && (
        <ContractFormModal
          initial={activeContract}
          onClose={() => setFormModalOpen(false)}
          onSave={handleSaveContract}
        />
      )}

      {/* Compliance Drawer */}
      {complianceDrawerOpen && activeContract && (
        <ComplianceDrawer
          contract={activeContract}
          onClose={() => setComplianceDrawerOpen(false)}
        />
      )}
    </div>
  )
}
