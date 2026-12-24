'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Pencil,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  FileText,
} from 'lucide-react'
import { Contract } from '@/lib/types'
import {
  DEFAULT_RATE_1KW,
  DEFAULT_RATE_2KW,
  INSPECTION_ADVANCE_NOTICE_DAYS,
  INSPECTION_DEADLINE_DAYS,
  LOA_ACCEPT_DAYS,
  PBG_SUBMIT_DAYS,
  REQUIRED_INSURANCE_COVERAGES,
  addDays,
  complianceItems,
  computeContractStatus,
  daysDiff,
  getCoveredInsuranceTypes,
  getEffectiveBgs,
  getEffectivePolicies,
  todayYmd,
  validateInspectionCall,
} from '@/lib/contracts-store'
import { StatusPill } from './StatusPill'
import { ContractFormModal } from './ContractFormModal'

interface ContractDetailViewProps {
  contract: Contract
  onUpdate: (updated: Contract) => Promise<boolean> | boolean | void
}

function fmtInr(n?: number): string {
  if (!n || isNaN(n)) return '—'
  return `₹${n.toLocaleString('en-IN')}`
}

export function ContractDetailView({ contract, onUpdate }: ContractDetailViewProps) {
  const [activeTab, setActiveTab] = useState('Overview')
  const [isEditOpen, setIsEditOpen] = useState(false)

  const today = todayYmd()
  const items = complianceItems(contract, today)
  const doneCount = items.filter((i) => i.done).length
  const pct = Math.round((doneCount / items.length) * 100)
  const liveStatus = computeContractStatus(contract, today)

  const bgs = getEffectiveBgs(contract)
  const policies = getEffectivePolicies(contract)
  const coveredTypes = getCoveredInsuranceTypes(contract, today)
  const inspErrors = validateInspectionCall(
    contract.loaDate,
    contract.inspectionSubmittedDate || '',
    contract.inspectionDate
  )
  const noticeDays =
    contract.inspectionSubmittedDate && contract.inspectionDate
      ? daysDiff(contract.inspectionSubmittedDate, contract.inspectionDate)
      : null

  const tabs = [
    'Overview',
    'LOA',
    'PBG & BGs',
    'Agreement',
    'GTP',
    'Drawings',
    'Insurance',
    'Inspection Call',
    'Compliance',
  ]

  const getFieldsForTab = (tab: string): [string, string | number][] => {
    switch (tab) {
      case 'LOA':
        return [
          ['LOA Number', contract.loaNumber || '—'],
          ['LOA Issue Date', contract.loaDate || '—'],
          ['Acceptance Due Date (LOA + 3d)', addDays(contract.loaDate, LOA_ACCEPT_DAYS) || '—'],
          ['Actual Acceptance Date', contract.loaAcceptanceDate || '—'],
          ['Acceptance Status', contract.loaAcceptanceStatus || 'Pending'],
          ['Document File', contract.loaDocument || 'No document uploaded'],
        ]
      case 'Agreement':
        return [
          ['Agreement Number', contract.agreementNumber || '—'],
          ['Agreement Date', contract.agreementDate || '—'],
          ['Signed Date', contract.signedDate || '—'],
          ['Agreement Status', contract.agreementStatus || 'Pending'],
          ['Executed Copy', contract.agreementDocument || 'Not uploaded'],
        ]
      case 'GTP':
        return [
          ['GTP Status', contract.gtpStatus || 'Not Submitted'],
          ['Submission Date', contract.gtpSubmittedDate || '—'],
          ['Approval Date', contract.gtpApprovedDate || '—'],
          ['Approving Authority', contract.gtpApprovedBy || 'CSPDCL Technical Cell'],
          ['Remarks', contract.gtpRemarks || 'No remarks recorded'],
          ['Approved GTP Document', contract.gtpDocument || '—'],
        ]
      case 'Drawings':
        return [
          ['Drawings Status', contract.drawingStatus || 'Not Submitted'],
          ['Submission Date', contract.drawingSubmittedDate || '—'],
          ['Approval Date', contract.drawingApprovedDate || '—'],
          ['Approved By', contract.drawingApprovedBy || 'SE (Projects) CSPDCL'],
          ['Remarks', contract.drawingRemarks || '—'],
          ['Drawings File', contract.drawingDocument || '—'],
        ]
      case 'Inspection Call':
        return [
          ['Inspection Reference', contract.inspectionReference || '—'],
          ['Actual Submitted Date', contract.inspectionSubmittedDate || '—'],
          [
            'Submission Deadline (LOA + 21d)',
            contract.inspectionDueDate || addDays(contract.loaDate, INSPECTION_DEADLINE_DAYS) || '—',
          ],
          ['Scheduled / Conducted Date', contract.inspectionDate || '—'],
          [
            'Advance Notice Days',
            noticeDays !== null
              ? `${noticeDays} day(s) (min ${INSPECTION_ADVANCE_NOTICE_DAYS})`
              : '—',
          ],
          ['Inspection Status', contract.inspectionStatus || 'Pending'],
          ['Inspection Remarks', contract.inspectionRemarks || '—'],
        ]
      default:
        return [
          ['Contract ID', contract.serialNo || contract.id],
          ['Contract / Package Name', contract.contractName],
          ['Package Code', contract.packageCode],
          ['Executing Entity', contract.entity],
          ['Total Contract Value', fmtInr(contract.contractValue)],
          ['Allocated Capacity', `${contract.kwp} kWp`],
          ['Approved 1 kW Rate (excl. GST)', fmtInr(contract.rate1kw ?? DEFAULT_RATE_1KW)],
          ['Approved 2 kW Rate (excl. GST)', fmtInr(contract.rate2kw ?? DEFAULT_RATE_2KW)],
          ['Circle / Division', `${contract.circle || '—'} / ${contract.division || '—'}`],
          ['LOA Number', contract.loaNumber || '—'],
          ['Bank Guarantees Recorded', bgs.length],
          ['Insurance Policies Recorded', policies.length],
          ['Overall Status (Auto)', liveStatus],
          ['Registered On', contract.createdAt || '—'],
          ['Last Updated', contract.updatedAt || '—'],
        ]
    }
  }

  return (
    <div className="page-wrap">
      {/* Header */}
      <div className="page-heading">
        <div>
          <Link href="/contract-compliance" className="back-link">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Contracts</span>
          </Link>
          <h1 className="mt-2">{contract.contractName}</h1>
          <p>
            {contract.packageName || 'ULA rooftop solar package'} · {contract.entity} · Ref:{' '}
            {contract.packageCode}
          </p>
        </div>

        <div className="heading-actions">
          <StatusPill value={liveStatus} />
          <button
            type="button"
            className="primary-btn"
            onClick={() => setIsEditOpen(true)}
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Contract</span>
          </button>
        </div>
      </div>

      {/* Hero Progress Card */}
      <section className="detail-hero card">
        <div className="detail-hero-top">
          <div>
            <span className="eyebrow">Milestone Clearance</span>
            <strong className="detail-percent">{pct}%</strong>
          </div>
          <span className="detail-milestone-count">
            {doneCount} of {items.length} requirements verified
          </span>
        </div>
        <div className="progress-track large">
          <span
            className={`progress-fill ${pct === 100 ? 'good' : pct < 50 ? 'bad' : 'risk'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      {/* Tabs */}
      <div className="detail-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? 'active' : ''}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <section className="detail-card card">
        <div className="card-head">
          <div>
            <h2>{activeTab} Details</h2>
            <p>Verification parameters and audit records for {activeTab}</p>
          </div>
        </div>

        {activeTab === 'Compliance' ? (
          <div className="checklist-container">
            {items.map((item, idx) => {
              const st = item.status || (item.done ? 'Completed' : 'Pending')
              const isBad = st === 'Expired' || st === 'Overdue'
              return (
                <div
                  key={idx}
                  className={`check-row ${item.done ? 'is-done' : 'is-pending'}`}
                >
                  <span className={`check-icon-wrap ${item.done ? 'done' : 'pending'}`}>
                    {item.done ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : isBad ? (
                      <AlertTriangle className="w-5 h-5 text-rose-600" />
                    ) : (
                      <Clock3 className="w-5 h-5 text-amber-600" />
                    )}
                  </span>
                  <div className="check-body">
                    <div className="check-title-row">
                      <strong>{item.label}</strong>
                      <StatusPill value={st} />
                    </div>
                    <small className="text-slate-500 block">
                      Due: {item.due || 'Not scheduled'} ·{' '}
                      {item.date ? `Completed on ${item.date}` : 'Action required'}
                    </small>
                    {item.note && (
                      <small className="text-rose-700 font-medium block mt-0.5">{item.note}</small>
                    )}
                    {item.doc && (
                      <div className="check-doc-link mt-1">
                        <FileText className="w-3 h-3 text-teal-600" />
                        <span>{item.doc}</span>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : activeTab === 'PBG & BGs' ? (
          <div>
            <div className="detail-grid mb-4">
              <div className="detail-field-box">
                <span className="detail-field-label">Expected PBG (10% Value)</span>
                <strong className="detail-field-value">
                  {fmtInr(Math.round((contract.contractValue || 0) * 0.1))}
                </strong>
              </div>
              <div className="detail-field-box">
                <span className="detail-field-label">Submission Deadline (LOA + 10d)</span>
                <strong className="detail-field-value">
                  {addDays(contract.loaDate, PBG_SUBMIT_DAYS) || '—'}
                </strong>
              </div>
              <div className="detail-field-box">
                <span className="detail-field-label">Total BGs Recorded</span>
                <strong className="detail-field-value">{bgs.length}</strong>
              </div>
            </div>

            {bgs.length === 0 ? (
              <div className="text-sm text-slate-500 p-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200">
                No Bank Guarantees recorded yet. Click Edit Contract to add PBG or other BGs.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left">
                      <th className="p-2.5">Type</th>
                      <th className="p-2.5">BG Number</th>
                      <th className="p-2.5">Bank Name</th>
                      <th className="p-2.5 text-right">Amount (₹)</th>
                      <th className="p-2.5">Issue Date</th>
                      <th className="p-2.5">Submitted Date</th>
                      <th className="p-2.5">Expiry Date</th>
                      <th className="p-2.5">Claim Expiry</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bgs.map((bg) => (
                      <tr key={bg.id} className="border-b border-slate-100">
                        <td className="p-2.5 font-semibold" data-label="Type">{bg.bgType}</td>
                        <td className="p-2.5" data-label="BG Number">{bg.bgNumber || '—'}</td>
                        <td className="p-2.5" data-label="Bank Name">{bg.bankName || '—'}</td>
                        <td className="p-2.5 text-right tabular-nums" data-label="Amount">{fmtInr(bg.amount)}</td>
                        <td className="p-2.5" data-label="Issue Date">{bg.issueDate || '—'}</td>
                        <td className="p-2.5" data-label="Submitted Date">{bg.submittedDate || '—'}</td>
                        <td className="p-2.5" data-label="Expiry Date">{bg.expiryDate || '—'}</td>
                        <td className="p-2.5" data-label="Claim Expiry">{bg.claimExpiryDate || '—'}</td>
                        <td className="p-2.5" data-label="Status">
                          <StatusPill value={bg.expiryDate && bg.expiryDate < today ? 'Expired' : bg.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeTab === 'Insurance' ? (
          <div>
            <div className="mb-4">
              <span className="text-xs font-semibold text-slate-600 block mb-1.5">
                Mandatory Coverage Status (Sec-1 cl. 2.0; Sec-4 cl. 11; Sec-5 cl. 12.2.7–12.2.8):
              </span>
              <div className="flex flex-wrap gap-2">
                {REQUIRED_INSURANCE_COVERAGES.map((cov) => {
                  const ok = coveredTypes.includes(cov)
                  return (
                    <span
                      key={cov}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        ok
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {ok ? '✓' : '✕'} {cov}
                    </span>
                  )
                })}
              </div>
            </div>

            {policies.length === 0 ? (
              <div className="text-sm text-slate-500 p-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200">
                No insurance policies recorded yet. Click Edit Contract to add policies.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left">
                      <th className="p-2.5">Provider</th>
                      <th className="p-2.5">Policy No.</th>
                      <th className="p-2.5">Coverages</th>
                      <th className="p-2.5 text-right">Sum Insured</th>
                      <th className="p-2.5">Start Date</th>
                      <th className="p-2.5">Expiry Date</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {policies.map((pol) => (
                      <tr key={pol.id} className="border-b border-slate-100">
                        <td className="p-2.5 font-semibold" data-label="Provider">{pol.provider || '—'}</td>
                        <td className="p-2.5" data-label="Policy No.">{pol.policyNumber || '—'}</td>
                        <td className="p-2.5" data-label="Coverages">{(pol.coverages || []).join(', ') || '—'}</td>
                        <td className="p-2.5 text-right tabular-nums" data-label="Sum Insured">{fmtInr(pol.sumInsured)}</td>
                        <td className="p-2.5" data-label="Start Date">{pol.startDate || '—'}</td>
                        <td className="p-2.5" data-label="Expiry Date">{pol.expiryDate || '—'}</td>
                        <td className="p-2.5" data-label="Status">
                          <StatusPill value={pol.expiryDate && pol.expiryDate < today ? 'Expired' : pol.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="detail-grid">
              {getFieldsForTab(activeTab).map(([label, val]) => (
                <div className="detail-field-box" key={label}>
                  <span className="detail-field-label">{label}</span>
                  <strong className="detail-field-value">{val}</strong>
                </div>
              ))}
            </div>
            {activeTab === 'Inspection Call' && inspErrors.length > 0 && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  {inspErrors.map((msg, i) => (
                    <div key={i}>{msg}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {isEditOpen && (
        <ContractFormModal
          initial={contract}
          onClose={() => setIsEditOpen(false)}
          onSave={onUpdate}
        />
      )}
    </div>
  )
}
