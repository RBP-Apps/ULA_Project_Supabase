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
  Paperclip,
  Calendar,
} from 'lucide-react'
import { Contract } from '@/lib/types'
import {
  saveStoredContractAsync,
  deleteStoredContractAsync,
  blankContract,
  complianceItems,
  addDays,
  computeContractStatus,
  getCoveredInsuranceTypes,
  getEffectiveBgs,
  getEffectivePolicies,
  LOA_ACCEPT_DAYS,
  DEFAULT_RATE_1KW,
  DEFAULT_RATE_2KW,
} from '@/lib/contracts-store'
import { useContracts } from '@/lib/ula/data'
import { StatusPill } from './StatusPill'
import { ContractFormModal } from './ContractFormModal'
import { ComplianceDrawer } from './ComplianceDrawer'
import { ProcessActionButton } from '@/components/ula/ProcessAction'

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
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [activeContract, setActiveContract] = useState<Contract | null>(null)
  const [complianceDrawerOpen, setComplianceDrawerOpen] = useState(false)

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

      const liveStatus = computeContractStatus(c)
      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Overdue/Expired'
          ? liveStatus === 'Overdue' || liveStatus === 'Expired'
          : liveStatus.toLowerCase() === statusFilter.toLowerCase() ||
            c.overallStatus.toLowerCase() === statusFilter.toLowerCase())

      const regDate = isoDateOnly(c.createdAt)
      const matchesFrom = !fromDate || (regDate && regDate >= fromDate)
      const matchesTo = !toDate || (regDate && regDate <= toDate)

      return matchesSearch && matchesStatus && matchesFrom && matchesTo
    })
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))

  // Metric counts (strictly computed from actual records and deadlines)
  const totalCount = contracts.length
  const compliantCount = contracts.filter((c) => computeContractStatus(c) === 'Completed').length
  const pendingCount = contracts.filter((c) => computeContractStatus(c) === 'Pending').length
  const atRiskCount = contracts.filter((c) => {
    const s = computeContractStatus(c)
    return s === 'Overdue' || s === 'Expired'
  }).length

  const handleSaveContract = async (saved: Contract): Promise<boolean> => {
    return saveStoredContractAsync(saved)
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

  const thBaseStyle: React.CSSProperties = {
    position: 'sticky',
    top: 0,
    zIndex: 10,
    background: '#f8fafb',
    borderBottom: '1px solid #e2eaed',
    borderRight: '1px solid #edf2f4',
    padding: '10px 12px',
    whiteSpace: 'nowrap',
    verticalAlign: 'middle',
    textAlign: 'left',
  }

  const tdBaseStyle: React.CSSProperties = {
    padding: '9px 12px',
    borderBottom: '1px solid #edf2f4',
    borderRight: '1px solid #f2f6f8',
    verticalAlign: 'middle',
    fontSize: 11.5,
    color: '#274751',
    whiteSpace: 'nowrap',
  }

  const dash = <span className="text-slate-400">—</span>

  type ColumnDef = {
    key: string
    label: string
    minWidth: number
    maxWidth?: number
    width?: number
    align?: 'left' | 'center' | 'right'
    wrap?: boolean
    stickyRight?: boolean
    render: (c: Contract, ctx: { pct: number; pbgAmt: number }) => React.ReactNode
  }

  const columns: ColumnDef[] = [
    {
      key: 'serialNo',
      label: 'Serial No.',
      minWidth: 140,
      render: (c) => (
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
      ),
    },
    {
      key: 'createdAt',
      label: 'Registered Date',
      minWidth: 128,
      render: (c) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600, color: '#274751' }}>
          <Calendar className="w-3 h-3 text-teal-600 shrink-0" />
          <span>{fmtRegDate(c.createdAt)}</span>
        </span>
      ),
    },
    {
      key: 'contractName',
      label: 'Contract Name',
      minWidth: 220,
      maxWidth: 300,
      wrap: true,
      render: (c) =>
        c.contractName ? (
          <Link href={`/contract-compliance/${c.id}`} className="contract-title-link">
            <strong style={{ color: '#13323c', lineHeight: 1.35, overflowWrap: 'anywhere' }}>
              {c.contractName}
            </strong>
          </Link>
        ) : (
          dash
        ),
    },
    {
      key: 'packageCode',
      label: 'Package Code',
      minWidth: 125,
      render: (c) =>
        c.packageCode ? (
          <span className="chip" style={{ fontSize: 10, padding: '2px 7px' }}>
            {c.packageCode}
          </span>
        ) : (
          dash
        ),
    },
    {
      key: 'packageName',
      label: 'Package Scheme',
      minWidth: 170,
      maxWidth: 240,
      wrap: true,
      render: (c) =>
        c.packageName ? (
          <span style={{ fontSize: 11, color: '#455f69', lineHeight: 1.35, overflowWrap: 'anywhere' }}>
            {c.packageName}
          </span>
        ) : (
          dash
        ),
    },
    {
      key: 'circle',
      label: 'Circle',
      minWidth: 130,
      wrap: true,
      maxWidth: 180,
      render: (c) =>
        c.circle ? (
          <span style={{ fontWeight: 600, color: '#274751' }}>{c.circle}</span>
        ) : (
          dash
        ),
    },
    {
      key: 'division',
      label: 'Division',
      minWidth: 135,
      wrap: true,
      maxWidth: 190,
      render: (c) => (c.division ? <span>{c.division}</span> : dash),
    },
    {
      key: 'entity',
      label: 'Entity',
      minWidth: 110,
      render: (c) => (c.entity ? <span className="entity-chip">{c.entity}</span> : dash),
    },
    {
      key: 'kwp',
      label: 'Capacity (kWp)',
      minWidth: 120,
      align: 'right',
      render: (c) =>
        c.kwp ? (
          <strong style={{ color: '#106f62', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
            {c.kwp}
          </strong>
        ) : (
          dash
        ),
    },
    {
      key: 'contractValue',
      label: 'Contract Value (₹)',
      minWidth: 145,
      align: 'right',
      render: (c) => (
        <span style={{ fontWeight: 600, color: '#33505a', fontVariantNumeric: 'tabular-nums' }}>
          {fmtInr(c.contractValue)}
        </span>
      ),
    },
    {
      key: 'rate1kw',
      label: '1 kW Rate (₹)',
      minWidth: 120,
      align: 'right',
      render: (c) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>
          {fmtInr(c.rate1kw ?? DEFAULT_RATE_1KW)}
        </span>
      ),
    },
    {
      key: 'rate2kw',
      label: '2 kW Rate (₹)',
      minWidth: 120,
      align: 'right',
      render: (c) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>
          {fmtInr(c.rate2kw ?? DEFAULT_RATE_2KW)}
        </span>
      ),
    },
    // LOA
    {
      key: 'loaNumber',
      label: 'LOA Number',
      minWidth: 145,
      maxWidth: 200,
      wrap: true,
      render: (c) => (c.loaNumber ? <strong style={{ color: '#274751' }}>{c.loaNumber}</strong> : dash),
    },
    {
      key: 'loaDate',
      label: 'LOA Issue Date',
      minWidth: 125,
      render: (c) => (c.loaDate ? <span>{c.loaDate}</span> : dash),
    },
    {
      key: 'loaDueDate',
      label: 'LOA Due Date (3d)',
      minWidth: 135,
      render: (c) => (c.loaDate ? <span>{addDays(c.loaDate, LOA_ACCEPT_DAYS)}</span> : dash),
    },
    {
      key: 'loaAcceptanceDate',
      label: 'LOA Acceptance Date',
      minWidth: 150,
      render: (c) => (c.loaAcceptanceDate ? <span>{c.loaAcceptanceDate}</span> : dash),
    },
    {
      key: 'loaAcceptanceStatus',
      label: 'LOA Status',
      minWidth: 120,
      render: (c) => <StatusPill value={c.loaAcceptanceStatus || 'Pending'} />,
    },
    {
      key: 'loaDocument',
      label: 'LOA Document',
      minWidth: 130,
      render: (c) => <DocPill doc={c.loaDocument} label="LOA PDF" />,
    },
    // PBG
    {
      key: 'pbgNumber',
      label: 'PBG Number',
      minWidth: 145,
      maxWidth: 200,
      wrap: true,
      render: (c) => (c.pbgNumber ? <strong style={{ color: '#274751' }}>{c.pbgNumber}</strong> : dash),
    },
    {
      key: 'pbgAmount',
      label: 'PBG Amount (10%)',
      minWidth: 145,
      align: 'right',
      render: (_c, { pbgAmt }) => (
        <span style={{ color: '#047857', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
          {fmtInr(pbgAmt)}
        </span>
      ),
    },
    {
      key: 'pbgIssueDate',
      label: 'PBG Issue Date',
      minWidth: 125,
      render: (c) => (c.pbgIssueDate ? <span>{c.pbgIssueDate}</span> : dash),
    },
    {
      key: 'pbgSubmittedDate',
      label: 'PBG Submitted Date',
      minWidth: 145,
      render: (c) => (c.pbgSubmittedDate ? <span>{c.pbgSubmittedDate}</span> : dash),
    },
    {
      key: 'pbgExpiryDate',
      label: 'PBG Expiry Date',
      minWidth: 125,
      render: (c) => (c.pbgExpiryDate ? <span>{c.pbgExpiryDate}</span> : dash),
    },
    {
      key: 'pbgClaimExpiryDate',
      label: 'PBG Claim Expiry',
      minWidth: 135,
      render: (c) => (c.pbgClaimExpiryDate ? <span>{c.pbgClaimExpiryDate}</span> : dash),
    },
    {
      key: 'totalBgs',
      label: 'Total BGs',
      minWidth: 95,
      align: 'right',
      render: (c) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
          {getEffectiveBgs(c).length}
        </span>
      ),
    },
    {
      key: 'pbgStatus',
      label: 'PBG Status',
      minWidth: 120,
      render: (c) => <StatusPill value={c.pbgStatus || 'Pending'} />,
    },
    {
      key: 'pbgDocument',
      label: 'PBG Document',
      minWidth: 125,
      render: (c) => <DocPill doc={c.pbgDocument} label="PBG" />,
    },
    // Agreement
    {
      key: 'agreementNumber',
      label: 'Agreement Number',
      minWidth: 155,
      maxWidth: 210,
      wrap: true,
      render: (c) =>
        c.agreementNumber ? <strong style={{ color: '#274751' }}>{c.agreementNumber}</strong> : dash,
    },
    {
      key: 'agreementDate',
      label: 'Agreement Date',
      minWidth: 125,
      render: (c) => (c.agreementDate ? <span>{c.agreementDate}</span> : dash),
    },
    {
      key: 'signedDate',
      label: 'Signed Date',
      minWidth: 118,
      render: (c) => (c.signedDate ? <span>{c.signedDate}</span> : dash),
    },
    {
      key: 'agreementStatus',
      label: 'Agreement Status',
      minWidth: 135,
      render: (c) => <StatusPill value={c.agreementStatus || 'Pending'} />,
    },
    {
      key: 'agreementDocument',
      label: 'Agreement Document',
      minWidth: 145,
      render: (c) => <DocPill doc={c.agreementDocument} label="Agreement" />,
    },
    // GTP
    {
      key: 'gtpStatus',
      label: 'GTP Status',
      minWidth: 128,
      render: (c) => <StatusPill value={c.gtpStatus || 'Not Submitted'} />,
    },
    {
      key: 'gtpSubmittedDate',
      label: 'GTP Submitted Date',
      minWidth: 145,
      render: (c) => (c.gtpSubmittedDate ? <span>{c.gtpSubmittedDate}</span> : dash),
    },
    {
      key: 'gtpApprovedDate',
      label: 'GTP Approved Date',
      minWidth: 140,
      render: (c) => (c.gtpApprovedDate ? <span>{c.gtpApprovedDate}</span> : dash),
    },
    {
      key: 'gtpApprovedBy',
      label: 'GTP Approved By',
      minWidth: 150,
      maxWidth: 210,
      wrap: true,
      render: (c) => (c.gtpApprovedBy ? <span>{c.gtpApprovedBy}</span> : dash),
    },
    {
      key: 'gtpRemarks',
      label: 'GTP Remarks',
      minWidth: 160,
      maxWidth: 240,
      wrap: true,
      render: (c) =>
        c.gtpRemarks ? (
          <span style={{ lineHeight: 1.35, overflowWrap: 'anywhere' }}>{c.gtpRemarks}</span>
        ) : (
          dash
        ),
    },
    {
      key: 'gtpDocument',
      label: 'GTP Document',
      minWidth: 125,
      render: (c) => <DocPill doc={c.gtpDocument} label="GTP Doc" />,
    },
    // Drawings
    {
      key: 'drawingStatus',
      label: 'Drawings Status',
      minWidth: 135,
      render: (c) => <StatusPill value={c.drawingStatus || 'Not Submitted'} />,
    },
    {
      key: 'drawingSubmittedDate',
      label: 'Drawings Submitted Date',
      minWidth: 168,
      render: (c) => (c.drawingSubmittedDate ? <span>{c.drawingSubmittedDate}</span> : dash),
    },
    {
      key: 'drawingApprovedDate',
      label: 'Drawings Approved Date',
      minWidth: 162,
      render: (c) => (c.drawingApprovedDate ? <span>{c.drawingApprovedDate}</span> : dash),
    },
    {
      key: 'drawingApprovedBy',
      label: 'Drawings Approved By',
      minWidth: 160,
      maxWidth: 210,
      wrap: true,
      render: (c) => (c.drawingApprovedBy ? <span>{c.drawingApprovedBy}</span> : dash),
    },
    {
      key: 'drawingRemarks',
      label: 'Drawings Remarks',
      minWidth: 160,
      maxWidth: 240,
      wrap: true,
      render: (c) =>
        c.drawingRemarks ? (
          <span style={{ lineHeight: 1.35, overflowWrap: 'anywhere' }}>{c.drawingRemarks}</span>
        ) : (
          dash
        ),
    },
    {
      key: 'drawingDocument',
      label: 'Drawings Document',
      minWidth: 140,
      render: (c) => <DocPill doc={c.drawingDocument} label="Drawings" />,
    },
    // Insurance
    {
      key: 'insuranceProvider',
      label: 'Insurance Provider',
      minWidth: 160,
      maxWidth: 230,
      wrap: true,
      render: (c) =>
        c.insuranceProvider ? (
          <span style={{ fontWeight: 600, color: '#274751', lineHeight: 1.35, overflowWrap: 'anywhere' }}>
            {c.insuranceProvider}
          </span>
        ) : (
          dash
        ),
    },
    {
      key: 'insurancePolicyNumber',
      label: 'Policy Number',
      minWidth: 145,
      maxWidth: 200,
      wrap: true,
      render: (c) => (c.insurancePolicyNumber ? <span>{c.insurancePolicyNumber}</span> : dash),
    },
    {
      key: 'insuranceStartDate',
      label: 'Policy Start Date',
      minWidth: 130,
      render: (c) => (c.insuranceStartDate ? <span>{c.insuranceStartDate}</span> : dash),
    },
    {
      key: 'insuranceExpiryDate',
      label: 'Policy Expiry Date',
      minWidth: 130,
      render: (c) => (c.insuranceExpiryDate ? <span>{c.insuranceExpiryDate}</span> : dash),
    },
    {
      key: 'insuranceStatus',
      label: 'Insurance Status',
      minWidth: 130,
      render: (c) => <StatusPill value={c.insuranceStatus || 'Pending'} />,
    },
    {
      key: 'insuranceDocument',
      label: 'Insurance Document',
      minWidth: 145,
      render: (c) => <DocPill doc={c.insuranceDocument} label="Policy" />,
    },
    {
      key: 'insuranceCoverages',
      label: 'Insurance Coverages',
      minWidth: 200,
      maxWidth: 260,
      wrap: true,
      render: (c) => {
        const cov = getCoveredInsuranceTypes(c)
        return cov.length ? <span>{cov.join(', ')}</span> : dash
      },
    },
    {
      key: 'totalPolicies',
      label: 'Total Policies',
      minWidth: 110,
      align: 'right',
      render: (c) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
          {getEffectivePolicies(c).length}
        </span>
      ),
    },
    // Inspection
    {
      key: 'inspectionStatus',
      label: 'Inspection Status',
      minWidth: 135,
      render: (c) => <StatusPill value={c.inspectionStatus || 'Pending'} />,
    },
    {
      key: 'inspectionReference',
      label: 'Inspection Reference',
      minWidth: 155,
      maxWidth: 210,
      wrap: true,
      render: (c) => (c.inspectionReference ? <span>{c.inspectionReference}</span> : dash),
    },
    {
      key: 'inspectionSubmittedDate',
      label: 'Inspection Submitted Date',
      minWidth: 175,
      render: (c) => (c.inspectionSubmittedDate ? <span>{c.inspectionSubmittedDate}</span> : dash),
    },
    {
      key: 'inspectionDate',
      label: 'Inspection Date',
      minWidth: 125,
      render: (c) => (c.inspectionDate ? <span>{c.inspectionDate}</span> : dash),
    },
    {
      key: 'inspectionDueDate',
      label: 'Inspection Due Date',
      minWidth: 145,
      render: (c) => (c.inspectionDueDate ? <span>{c.inspectionDueDate}</span> : dash),
    },
    {
      key: 'inspectionRemarks',
      label: 'Inspection Remarks',
      minWidth: 160,
      maxWidth: 240,
      wrap: true,
      render: (c) =>
        c.inspectionRemarks ? (
          <span style={{ lineHeight: 1.35, overflowWrap: 'anywhere' }}>{c.inspectionRemarks}</span>
        ) : (
          dash
        ),
    },
    // Summary
    {
      key: 'progress',
      label: 'Progress',
      minWidth: 118,
      render: (_c, { pct }) => (
        <div className="progress-cell">
          <div className="progress-track" style={{ width: 60 }}>
            <div
              className={`progress-fill ${pct === 100 ? 'good' : pct < 50 ? 'bad' : 'risk'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span style={{ fontSize: 10.5 }}>{pct}%</span>
        </div>
      ),
    },
    {
      key: 'overallStatus',
      label: 'Overall Status',
      minWidth: 125,
      render: (c) => <StatusPill value={computeContractStatus(c)} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 245,
      minWidth: 245,
      align: 'right',
      stickyRight: true,
      render: (c) => {
        const st = computeContractStatus(c)
        const paStatus =
          st === 'Expired'
            ? 'blocked'
            : st === 'Overdue'
            ? 'overdue'
            : st === 'Pending'
            ? 'pending'
            : null
        return (
          <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap', gap: 4 }}>
            {paStatus && (
              <ProcessActionButton
                status={paStatus}
                href={`/contract-compliance/${c.id}?focus=${encodeURIComponent(c.id)}`}
                basePath="/contract-compliance"
                responsibleRole="Project Head"
                reason={`Contract status: ${st}`}
                compact
              />
            )}
            <Link href={`/contract-compliance/${c.id}`} className="action-icon-btn" title="View Full Dashboard">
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
        )
      },
    },
  ]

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
          onClick={() => setStatusFilter('Completed')}
        >
          <div className="stat-top">
            <span className="stat-label">Completed</span>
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
          onClick={() => setStatusFilter('Pending')}
        >
          <div className="stat-top">
            <span className="stat-label">Pending</span>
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
          onClick={() => setStatusFilter('Overdue/Expired')}
        >
          <div className="stat-top">
            <span className="stat-label">Overdue / Expired</span>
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
                <option value="Completed">Completed</option>
                <option value="Pending">Pending</option>
                <option value="Overdue">Overdue</option>
                <option value="Expired">Expired</option>
                <option value="Overdue/Expired">Overdue / Expired</option>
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
              width: 'max-content',
              minWidth: '100%',
              borderCollapse: 'separate',
              borderSpacing: 0,
            }}
          >
            <thead>
              <tr style={{ background: '#f8fafb' }}>
                {columns.map((col) => {
                  const style: React.CSSProperties = col.stickyRight
                    ? {
                        ...thBaseStyle,
                        width: col.width,
                        minWidth: col.minWidth,
                        textAlign: 'right',
                        right: 0,
                        zIndex: 30,
                        borderRight: 'none',
                        borderLeft: '1px solid #e2eaed',
                        boxShadow: '-3px 0 6px rgba(0, 0, 0, 0.05)',
                        padding: '10px 12px',
                      }
                    : {
                        ...thBaseStyle,
                        width: col.width,
                        minWidth: col.minWidth,
                        maxWidth: col.maxWidth,
                        textAlign: col.align || 'left',
                      }
                  return (
                    <th
                      key={col.key}
                      className={col.stickyRight ? 'sticky-action-header' : undefined}
                      style={style}
                    >
                      {col.label}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {filteredContracts.map((c) => {
                const milestones = complianceItems(c)
                const doneCount = milestones.filter((m) => m.done).length
                const pct = Math.round((doneCount / milestones.length) * 100)
                const pbgAmt = c.pbgAmount || Math.round((c.contractValue || 0) * 0.1)

                return (
                  <tr
                    key={c.id}
                    style={{
                      borderBottom: '1px solid #edf2f4',
                      transition: 'background 0.15s ease',
                    }}
                  >
                    {columns.map((col) => {
                      const tdStyle: React.CSSProperties = col.stickyRight
                        ? {
                            ...tdBaseStyle,
                            width: col.width,
                            minWidth: col.minWidth,
                            position: 'sticky',
                            right: 0,
                            zIndex: 15,
                            background: '#ffffff',
                            borderRight: 'none',
                            borderLeft: '1px solid #e2eaed',
                            boxShadow: '-3px 0 6px rgba(0, 0, 0, 0.05)',
                            padding: '8px 12px',
                            textAlign: 'right',
                          }
                        : {
                            ...tdBaseStyle,
                            width: col.width,
                            minWidth: col.minWidth,
                            maxWidth: col.maxWidth,
                            textAlign: col.align || 'left',
                            whiteSpace: col.wrap ? 'normal' : 'nowrap',
                          }
                      return (
                        <td
                          key={col.key}
                          data-label={col.label}
                          className={col.stickyRight ? 'text-right sticky-action-cell' : undefined}
                          style={tdStyle}
                        >
                          {col.render(c, { pct, pbgAmt })}
                        </td>
                      )
                    })}
                  </tr>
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
