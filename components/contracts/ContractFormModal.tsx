'use client'

import React, { useState, useMemo, FormEvent, ChangeEvent } from 'react'
import {
  X,
  Upload,
  CheckCircle2,
  FileCheck2,
  Building,
  Shield,
  Layers,
  Plus,
  Trash2,
  AlertTriangle,
  Loader2,
  ClipboardCheck,
  IndianRupee,
} from 'lucide-react'
import {
  BankGuaranteeRecord,
  Contract,
  InsuranceCoverage,
  InsurancePolicyRecord,
  Status,
} from '@/lib/types'
import {
  DEFAULT_RATE_1KW,
  DEFAULT_RATE_2KW,
  INSPECTION_ADVANCE_NOTICE_DAYS,
  INSPECTION_DEADLINE_DAYS,
  LOA_ACCEPT_DAYS,
  PBG_CLAIM_YEARS,
  PBG_PERCENT,
  PBG_SUBMIT_DAYS,
  PBG_VALIDITY_YEARS,
  REQUIRED_INSURANCE_COVERAGES,
  addDays,
  addYears,
  computeContractStatus,
  daysDiff,
  deriveRecordStatus,
  getCoveredInsuranceTypes,
  getEffectiveBgs,
  getEffectivePolicies,
  todayYmd,
  validateInspectionCall,
  validatePbgDates,
} from '@/lib/contracts-store'
import { areaOptions, bgMissing, bgStatus, contractApprovals, contractErrors, pbgAmountWarning, policyMissing, withDatedStatuses, withLiveStatuses } from '@/lib/ula/rules'
import { saveFile } from '@/lib/ula/files'
import { useSettings } from '@/lib/ula/workflow'
import { useDropdownOptions } from '@/lib/dropdowns'
import { useContracts } from '@/lib/ula/data'
import { toast } from '@/components/ula/ui'
import { StatusPill } from './StatusPill'

interface ContractFormModalProps {
  initial: Contract
  onClose: () => void
  onSave: (savedContract: Contract) => Promise<boolean> | boolean | void
}

const BG_TYPES: BankGuaranteeRecord['bgType'][] = ['PBG', 'EMD', 'Advance BG', 'Security BG', 'Other']
const BG_STATUS_OPTIONS: Status[] = ['Pending', 'Submitted', 'Approved', 'Active', 'Expired']

function newBgId(): string {
  return `BG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
}

function newPolicyId(): string {
  return `INS-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
}

export function ContractFormModal({ initial, onClose, onSave }: ContractFormModalProps) {
  const existingContracts = useContracts()
  const settings = useSettings()
  const today = todayYmd()

  const [draft, setForm] = useState<Contract>(() => ({
    ...initial,
    rate1kw: initial.rate1kw ?? DEFAULT_RATE_1KW,
    rate2kw: initial.rate2kw ?? DEFAULT_RATE_2KW,
    bankGuarantees: getEffectiveBgs(initial),
    insurancePolicies: getEffectivePolicies(initial),
    inspectionDueDate: initial.inspectionDueDate || addDays(initial.loaDate, INSPECTION_DEADLINE_DAYS),
  }))

  // Insurance and inspection statuses follow the dates while they are typed; Completed stays as chosen
  const form = useMemo(() => withDatedStatuses(draft, today), [draft, today])

  const [uploadingKey, setUploadingKey] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const entityOpts = useDropdownOptions('executing_entity', form.entity).options
  const loaStatusOpts = useDropdownOptions('loa_status', form.loaAcceptanceStatus).options
  const agrStatusOpts = useDropdownOptions('agreement_status', form.agreementStatus).options
  const gtpStatusOpts = useDropdownOptions('gtp_status', form.gtpStatus).options
  const drawStatusOpts = useDropdownOptions('drawing_status', form.drawingStatus).options
  const insStatusOpts = useDropdownOptions('insurance_status', form.insuranceStatus).options
  const inspStatusOpts = useDropdownOptions('inspection_status', form.inspectionStatus).options

  const bgs = form.bankGuarantees || []
  const policies = form.insurancePolicies || []

  const duplicatePackage = useMemo(() => {
    const code = (form.packageCode || '').trim().toUpperCase()
    if (!code) return null
    return (
      existingContracts.find(
        (c) => c.id !== form.id && (c.packageCode || '').trim().toUpperCase() === code
      ) || null
    )
  }, [existingContracts, form.id, form.packageCode])

  const formErrors = contractErrors(form, initial.id ? initial : undefined, true)
  const loaDateError = formErrors.loaAcceptanceDate
  const pbgWarning = pbgAmountWarning(form)
  const fieldError = (key: string) => formErrors[key] && <small className="text-rose-600 font-medium mt-1 block">{formErrors[key]}</small>
  const approvals = contractApprovals(form)
  /** What is still needed before the item counts as complete */
  const needs = (key: string) => {
    const a = approvals[key]
    if (formErrors[key]) return <small className="text-rose-600 font-medium mt-1 block">{formErrors[key]}</small>
    return a.missing.length && a.missing.length < 3 ? <small className="text-slate-500 mt-1 block">{a.done[0]} also needs: {a.missing.join(', ')}</small> : null
  }
  const loaDatesReversed = Boolean(form.loaDate && form.loaAcceptanceDate && form.loaAcceptanceDate < form.loaDate)
  const loaDueDate = addDays(form.loaDate, LOA_ACCEPT_DAYS)
  const loaDerivedStatus = deriveRecordStatus(
    form.loaAcceptanceStatus === 'Accepted' && !loaDatesReversed,
    loaDueDate,
    undefined,
    today
  )
  const pbgDueDate = addDays(form.loaDate, PBG_SUBMIT_DAYS)
  const expectedPbgAmount = Math.round((Number(form.contractValue) || 0) * PBG_PERCENT)
  const inspectionDueDate = form.loaDate
    ? addDays(form.loaDate, INSPECTION_DEADLINE_DAYS)
    : form.inspectionDueDate || ''

  const coveredTypes = useMemo(() => getCoveredInsuranceTypes(form, today), [form, today])
  const missingCoverages = REQUIRED_INSURANCE_COVERAGES.filter((c) => !coveredTypes.includes(c))

  const inspectionErrors = useMemo(
    () => validateInspectionCall(form.loaDate, form.inspectionSubmittedDate || '', form.inspectionDate),
    [form.loaDate, form.inspectionSubmittedDate, form.inspectionDate]
  )
  const inspectionNoticeDays =
    form.inspectionSubmittedDate && form.inspectionDate
      ? daysDiff(form.inspectionSubmittedDate, form.inspectionDate)
      : null

  const setField = (key: keyof Contract, value: string | number) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value }
      if (key === 'contractValue') {
        next.pbgAmount = Math.round((Number(value) || 0) * PBG_PERCENT)
      }
      if (key === 'loaDate') {
        next.inspectionDueDate = addDays(String(value), INSPECTION_DEADLINE_DAYS)
      }
      // A date, number or document was changed: the status follows. A status chosen by hand is checked on save.
      const field = String(key)
      if (field.endsWith('Status')) return next
      const live = withLiveStatuses(next, today)
      if (field.startsWith('loa')) next.loaAcceptanceStatus = live.loaAcceptanceStatus
      if (field.startsWith('agreement') || field === 'signedDate') next.agreementStatus = live.agreementStatus
      if (field.startsWith('gtp')) next.gtpStatus = live.gtpStatus
      if (field.startsWith('drawing')) next.drawingStatus = live.drawingStatus
      return next
    })
  }

  const uploadContractFile = async (
    uploadKey: string,
    e: ChangeEvent<HTMLInputElement>,
    onUploaded: (url: string) => void
  ) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingKey(uploadKey)
    try {
      const ref = await saveFile(file, { folder: 'contracts' })
      const uploadedUrl = ref.url || ref.id
      if (!uploadedUrl) {
        throw new Error('Storage did not return a file reference.')
      }
      onUploaded(uploadedUrl)
      toast(`Uploaded "${file.name}" successfully.`, 'success')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown upload error'
      console.error('Contract file upload failed', err)
      toast(
        `Document upload failed for "${file.name}": ${msg}\nThe previous file value was kept unchanged. Please retry.`,
        'error'
      )
    } finally {
      setUploadingKey(null)
    }
  }

  const addBgRow = () => {
    const isFirstPbg = !bgs.some((b) => b.bgType === 'PBG')
    const newRow: BankGuaranteeRecord = {
      id: newBgId(),
      bgType: isFirstPbg ? 'PBG' : 'Other',
      bgNumber: '',
      bankName: '',
      amount: isFirstPbg ? expectedPbgAmount : 0,
      issueDate: '',
      submittedDate: '',
      expiryDate: '',
      claimExpiryDate: '',
      status: 'Pending',
      document: '',
      remarks: '',
    }
    setForm((prev) => ({ ...prev, bankGuarantees: [...(prev.bankGuarantees || []), newRow] }))
  }

  const updateBgRow = (id: string, patch: Partial<BankGuaranteeRecord>) => {
    setForm((prev) => ({
      ...prev,
      bankGuarantees: (prev.bankGuarantees || []).map((row) => {
        if (row.id !== id) return row
        const next = { ...row, ...patch }
        // Auto-suggest Sec-3 cl. 3.10 PBG dates when issue/expiry date is set
        if (next.bgType === 'PBG') {
          if (patch.issueDate && !patch.expiryDate && !row.expiryDate) {
            const suggestedExpiry = addYears(patch.issueDate, PBG_VALIDITY_YEARS)
            next.expiryDate = suggestedExpiry
            if (!row.claimExpiryDate && suggestedExpiry) {
              next.claimExpiryDate = addYears(suggestedExpiry, PBG_CLAIM_YEARS)
            }
          }
          if (patch.expiryDate && !patch.claimExpiryDate && !row.claimExpiryDate) {
            next.claimExpiryDate = addYears(patch.expiryDate, PBG_CLAIM_YEARS)
          }
        }
        // The status follows the dates, also the suggested ones
        if (!patch.status) next.status = bgStatus(next)
        return next
      }),
    }))
  }

  const removeBgRow = (id: string) => {
    setForm((prev) => ({
      ...prev,
      bankGuarantees: (prev.bankGuarantees || []).filter((row) => row.id !== id),
    }))
  }

  const addPolicyRow = () => {
    const newRow: InsurancePolicyRecord = {
      id: newPolicyId(),
      provider: '',
      policyNumber: '',
      coverages: policies.length === 0 ? [...REQUIRED_INSURANCE_COVERAGES] : [],
      sumInsured: Number(form.contractValue) || 0,
      startDate: '',
      expiryDate: '',
      status: 'Pending',
      document: '',
      remarks: '',
    }
    setForm((prev) => ({
      ...prev,
      insurancePolicies: [...(prev.insurancePolicies || []), newRow],
    }))
  }

  const updatePolicyRow = (id: string, patch: Partial<InsurancePolicyRecord>) => {
    setForm((prev) => ({
      ...prev,
      insurancePolicies: (prev.insurancePolicies || []).map((row) =>
        row.id === id ? { ...row, ...patch } : row
      ),
    }))
  }

  const togglePolicyCoverage = (id: string, cov: InsuranceCoverage) => {
    setForm((prev) => ({
      ...prev,
      insurancePolicies: (prev.insurancePolicies || []).map((row) => {
        if (row.id !== id) return row
        const has = row.coverages.includes(cov)
        return {
          ...row,
          coverages: has ? row.coverages.filter((c) => c !== cov) : [...row.coverages, cov],
        }
      }),
    }))
  }

  const removePolicyRow = (id: string) => {
    setForm((prev) => ({
      ...prev,
      insurancePolicies: (prev.insurancePolicies || []).filter((row) => row.id !== id),
    }))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving || uploadingKey) return

    const errors: string[] = []
    if (!form.contractName.trim()) errors.push('Contract / Package Name is required.')
    if (!form.packageCode.trim()) errors.push('Package Code / Tender Ref is required.')
    if (!form.entity.trim()) errors.push('Executing Entity is required.')
    if (!form.contractValue || Number(form.contractValue) <= 0)
      errors.push('Contract Value must be greater than 0.')
    if (!form.kwp || Number(form.kwp) <= 0) errors.push('Total Capacity (kWp) must be greater than 0.')
    if (duplicatePackage) {
      errors.push(
        `Duplicate Package Code "${form.packageCode.trim()}" already exists on "${duplicatePackage.contractName}" (${duplicatePackage.serialNo || duplicatePackage.id}).`
      )
    }

    for (const msg of Object.values(formErrors)) errors.push(`${msg}.`)

    // Validate PBG rows (Sec-3 cl. 3.10: 5 yrs validity + 1 yr claim period)
    for (const [idx, bg] of bgs.entries()) {
      if (bg.bgType === 'PBG') {
        const bgErrs = validatePbgDates(bg.issueDate, bg.expiryDate, bg.claimExpiryDate)
        for (const msg of bgErrs) {
          errors.push(`BG #${idx + 1} (${bg.bgNumber || 'PBG'}): ${msg}`)
        }
      }
    }

    // Validate Inspection Call (Sec-5 cl. 12.11.4-12.11.5: 15-day notice, within 21 days of LOA)
    for (const msg of inspectionErrors) {
      errors.push(`Inspection Call: ${msg}`)
    }

    if (errors.length > 0) {
      toast(errors.join('\n'), 'error')
      return
    }

    // Statuses follow their dates; one set by hand (such as Revision Required) is kept
    const savedBgs = bgs.map((bg) => (bg.id.startsWith('BG-PRIMARY-') ? bg : { ...bg, status: bgStatus(bg) }))

    // Sync primary PBG row back to legacy flat columns for full compatibility
    const primaryPbg = savedBgs.find((b) => b.bgType === 'PBG') || savedBgs[0]
    const syncedPbgStatus: Status = primaryPbg
      ? primaryPbg.expiryDate && primaryPbg.expiryDate < today
        ? 'Expired'
        : primaryPbg.status
      : 'Pending'

    // Sync primary/first active insurance policy back to legacy flat columns
    const activePolicies = policies.filter(
      (p) => p.status === 'Active' && (!p.expiryDate || p.expiryDate >= today)
    )
    const primaryPolicy = activePolicies[0] || policies[0]
    const anyPolicyExpired = policies.some((p) => p.expiryDate && p.expiryDate < today)
    const syncedInsStatus: Status =
      policies.length === 0
        ? 'Pending'
        : missingCoverages.length === 0
        ? 'Active'
        : anyPolicyExpired && activePolicies.length === 0
        ? 'Expired'
        : 'Pending'

    const nowDate = today
    const candidate: Contract = {
      ...form,
      id: form.id || `CTR-${Date.now().toString().slice(-4)}`,
      contractName: form.contractName.trim(),
      packageCode: form.packageCode.trim(),
      rate1kw: Number(form.rate1kw) || DEFAULT_RATE_1KW,
      rate2kw: Number(form.rate2kw) || DEFAULT_RATE_2KW,
      bankGuarantees: savedBgs.map((bg) => ({
        ...bg,
        amount: Number(bg.amount) || 0,
        status: bg.expiryDate && bg.expiryDate < today ? 'Expired' : bg.status,
      })),
      pbgNumber: primaryPbg?.bgNumber || '',
      pbgAmount: primaryPbg ? Number(primaryPbg.amount) || expectedPbgAmount : expectedPbgAmount,
      pbgIssueDate: primaryPbg?.issueDate || '',
      pbgSubmittedDate: primaryPbg?.submittedDate || '',
      pbgExpiryDate: primaryPbg?.expiryDate || '',
      pbgClaimExpiryDate: primaryPbg?.claimExpiryDate || '',
      pbgStatus: syncedPbgStatus,
      pbgDocument: primaryPbg?.document || '',
      insurancePolicies: policies.map((p) => ({
        ...p,
        sumInsured: Number(p.sumInsured) || 0,
        status: p.expiryDate && p.expiryDate < today ? 'Expired' : p.status,
      })),
      insuranceProvider: primaryPolicy?.provider || '',
      insurancePolicyNumber: primaryPolicy?.policyNumber || '',
      insuranceStartDate: primaryPolicy?.startDate || '',
      insuranceExpiryDate: primaryPolicy?.expiryDate || '',
      insuranceStatus: syncedInsStatus,
      insuranceDocument: primaryPolicy?.document || '',
      inspectionDueDate: form.loaDate
        ? addDays(form.loaDate, INSPECTION_DEADLINE_DAYS)
        : form.inspectionDueDate || '',
      createdAt: form.createdAt || nowDate,
      updatedAt: nowDate,
    }

    candidate.overallStatus = computeContractStatus(candidate, today)

    setSaving(true)
    try {
      const ok = await onSave(candidate)
      if (ok !== false) {
        onClose()
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <form
        className="drawer-panel contract-modal-panel"
        onSubmit={handleSubmit}
        noValidate
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="drawer-header">
          <div>
            <span className="eyebrow">Contract Record · CSPDCL ULA</span>
            <h2>{initial.id ? `Edit: ${initial.contractName}` : 'Add New Contract Package'}</h2>
            <p className="text-xs text-slate-500 mt-1">
              One Contract → Multiple Lots → Multiple Beneficiaries. Statuses auto-update from actual dates and deadlines.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="form-scroll">
          {/* Section 1: Basic Information + Rate Card */}
          <div className="form-section">
            <div className="form-section-title">
              <Building className="w-4 h-4 text-teal-600" />
              <h3>1. Basic Contract Information & L1 Rate Card</h3>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Contract / Package Name *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. ULA Rooftop Solar — Package 3 (Raipur)"
                  value={form.contractName}
                  onChange={(e) => setField('contractName', e.target.value)}
                />
              </label>

              <label className="field">
                <span>Package Code / Tender Ref *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. ULA-DURG-01"
                  value={form.packageCode}
                  onChange={(e) => setField('packageCode', e.target.value)}
                  style={duplicatePackage ? { borderColor: '#dc2626', background: '#fef2f2' } : undefined}
                />
                {duplicatePackage && (
                  <small className="text-rose-600 font-medium mt-1 block">
                    Duplicate! Already used by {duplicatePackage.contractName} ({duplicatePackage.serialNo || duplicatePackage.id}).
                  </small>
                )}
              </label>

              <label className="field">
                <span>Executing Entity *</span>
                <select
                  value={form.entity}
                  onChange={(e) => setField('entity', e.target.value)}
                >
                  {entityOpts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Contract Value (₹ INR) *</span>
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="12500000"
                  value={form.contractValue || ''}
                  onChange={(e) => setField('contractValue', Number(e.target.value))}
                />
                {fieldError('contractValue')}
              </label>

              <label className="field">
                <span>Total Capacity (kWp) *</span>
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="850"
                  value={form.kwp || ''}
                  onChange={(e) => setField('kwp', Number(e.target.value))}
                />
                {fieldError('kwp')}
              </label>

              <label className="field">
                <span>Package Scheme</span>
                <input
                  type="text"
                  placeholder="PM Surya Ghar ULA rooftop package"
                  value={form.packageName}
                  onChange={(e) => setField('packageName', e.target.value)}
                />
              </label>

              <label className="field">
                <span>Circle</span>
                <select value={form.circle} onChange={(e) => setField('circle', e.target.value)}>
                  <option value="">Select…</option>
                  {areaOptions(settings.circles, initial.circle).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                {!settings.circles.length && <small className="hint">Add circles in Settings › Areas first</small>}
              </label>

              <label className="field">
                <span>Division</span>
                <select value={form.division} onChange={(e) => setField('division', e.target.value)}>
                  <option value="">Select…</option>
                  {areaOptions(settings.divisions, initial.division).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                {!settings.divisions.length && <small className="hint">Add divisions in Settings › Areas first</small>}
              </label>

              <label className="field">
                <span className="inline-flex items-center gap-1">
                  <IndianRupee className="w-3 h-3 text-teal-600" />
                  Approved 1 kW Rate (₹, excl. GST)
                </span>
                <input
                  type="number"
                  min="0"
                  value={form.rate1kw ?? DEFAULT_RATE_1KW}
                  onChange={(e) => setField('rate1kw', Number(e.target.value))}
                />
                <small className="text-slate-400">PDF L1 default: ₹50,370 excl. GST</small>
              </label>

              <label className="field">
                <span className="inline-flex items-center gap-1">
                  <IndianRupee className="w-3 h-3 text-teal-600" />
                  Approved 2 kW Rate (₹, excl. GST)
                </span>
                <input
                  type="number"
                  min="0"
                  value={form.rate2kw ?? DEFAULT_RATE_2KW}
                  onChange={(e) => setField('rate2kw', Number(e.target.value))}
                />
                <small className="text-slate-400">PDF L1 default: ₹88,670 excl. GST</small>
              </label>
            </div>
          </div>

          {/* Section 2: LOA Details */}
          <div className="form-section">
            <div className="form-section-title" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileCheck2 className="w-4 h-4 text-teal-600" />
                <h3>2. Letter of Award (LOA) — 3-Day Acceptance</h3>
              </div>
              {form.loaDate && <StatusPill value={loaDerivedStatus} />}
            </div>
            <div className="form-grid">
              <label className="field">
                <span>LOA Number</span>
                <input
                  type="text"
                  placeholder="LOA/CSPDCL/2026/014"
                  value={form.loaNumber}
                  onChange={(e) => setField('loaNumber', e.target.value)}
                />
              </label>

              <label className="field">
                <span>LOA Issue Date</span>
                <input
                  type="date"
                  value={form.loaDate}
                  max={today}
                  onChange={(e) => setField('loaDate', e.target.value)}
                />
                {fieldError('loaDate')}
              </label>

              <label className="field">
                <span>Acceptance Deadline (Auto: LOA + 3 days)</span>
                <input
                  type="text"
                  readOnly
                  value={loaDueDate || 'Enter LOA issue date'}
                  className="bg-slate-50 cursor-not-allowed font-semibold"
                />
              </label>

              <label className="field">
                <span>Actual LOA Acceptance Date</span>
                <input
                  type="date"
                  value={form.loaAcceptanceDate}
                  min={form.loaDate || undefined}
                  max={today}
                  onChange={(e) => setField('loaAcceptanceDate', e.target.value)}
                />
                {loaDateError && (
                  <small className="text-rose-600 font-medium mt-1 block">{loaDateError}</small>
                )}
              </label>

              <label className="field">
                <span>Acceptance Status</span>
                <select
                  value={form.loaAcceptanceStatus}
                  onChange={(e) => setField('loaAcceptanceStatus', e.target.value)}
                >
                  {loaStatusOpts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                {needs('loaAcceptanceStatus')}
              </label>

              <label className="field upload-field">
                <span>LOA Document (PDF)</span>
                <div className="upload-box">
                  {uploadingKey === 'loaDocument' ? (
                    <Loader2 className="w-4 h-4 text-teal-600 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 text-slate-400" />
                  )}
                  <span className="truncate">
                    {uploadingKey === 'loaDocument' ? 'Uploading...' : form.loaDocument || 'Choose file...'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    disabled={uploadingKey === 'loaDocument'}
                    onChange={(e) =>
                      uploadContractFile('loaDocument', e, (url) => setField('loaDocument', url))
                    }
                  />
                </div>
              </label>
            </div>
          </div>

          {/* Section 3: Multiple Bank Guarantees (PBG Register) & Agreement */}
          <div className="form-section">
            <div className="form-section-title" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Shield className="w-4 h-4 text-teal-600" />
                <h3>3. Bank Guarantee Register (PBG 10% · 5 yr + 1 yr claim) & Agreement</h3>
              </div>
              <button type="button" className="outline-btn btn-sm" onClick={addBgRow}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Bank Guarantee</span>
              </button>
            </div>

            {/* Auto-calculated PBG Summary Bar */}
            <div
              className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3 p-2.5 rounded-lg border border-teal-200 bg-teal-50/60 text-xs"
            >
              <div>
                <span className="text-slate-500 block">Expected PBG (10% Value)</span>
                <strong className="text-teal-800">
                  {expectedPbgAmount > 0 ? `₹${expectedPbgAmount.toLocaleString('en-IN')}` : '—'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">PBG Submission Deadline (LOA + 10d)</span>
                <strong className="text-teal-800">{pbgDueDate || 'Enter LOA issue date'}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Mandatory Rule (Sec-3 cl. 3.10)</span>
                <strong className="text-teal-800">5 yr validity + 1 yr claim period</strong>
              </div>
            </div>

            {pbgWarning && (
              <div className="mb-3 p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-800">
                <AlertTriangle className="w-3.5 h-3.5 inline mr-1" /> {pbgWarning}
              </div>
            )}
            {bgs.length === 0 ? (
              <div className="p-4 mb-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
                No Bank Guarantees added yet. Click <strong>Add Bank Guarantee</strong> to record PBG or additional BGs under this contract.
              </div>
            ) : (
              <div className="space-y-3 mb-4">
                {bgs.map((bg, idx) => {
                  const bgErrs =
                    bg.bgType === 'PBG'
                      ? validatePbgDates(bg.issueDate, bg.expiryDate, bg.claimExpiryDate)
                      : []
                  const bgExpired = Boolean(bg.expiryDate && bg.expiryDate < today)
                  const uploadKey = `bg-${bg.id}`
                  return (
                    <div
                      key={bg.id}
                      className="rounded-lg border p-3"
                      style={{
                        borderColor: bgErrs.length || bgExpired ? '#fca5a5' : '#dbe5e9',
                        background: bgErrs.length || bgExpired ? '#fff7f7' : '#f8fbfc',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <strong className="text-xs text-slate-700">
                            BG #{idx + 1} · {bg.bgType}
                          </strong>
                          <StatusPill value={bgExpired ? 'Expired' : bg.status} />
                        </div>
                        <button
                          type="button"
                          className="action-icon-btn danger"
                          title="Remove Bank Guarantee"
                          onClick={() => removeBgRow(bg.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="form-grid">
                        <label className="field">
                          <span>BG Type</span>
                          <select
                            value={bg.bgType}
                            onChange={(e) =>
                              updateBgRow(bg.id, {
                                bgType: e.target.value as BankGuaranteeRecord['bgType'],
                              })
                            }
                          >
                            {BG_TYPES.map((t) => (
                              <option key={t} value={t}>{t}</option>
                            ))}
                          </select>
                        </label>

                        <label className="field">
                          <span>BG Number</span>
                          <input
                            type="text"
                            placeholder="PBG/2026/014"
                            value={bg.bgNumber}
                            onChange={(e) => updateBgRow(bg.id, { bgNumber: e.target.value })}
                          />
                        </label>

                        <label className="field">
                          <span>Issuing Bank Name</span>
                          <input
                            type="text"
                            placeholder="e.g. State Bank of India"
                            value={bg.bankName}
                            onChange={(e) => updateBgRow(bg.id, { bankName: e.target.value })}
                          />
                        </label>

                        <label className="field">
                          <span>BG Amount (₹)</span>
                          <input
                            type="number"
                            min="0"
                            value={bg.amount || ''}
                            onChange={(e) => updateBgRow(bg.id, { amount: Number(e.target.value) })}
                          />
                        </label>

                        <label className="field">
                          <span>Issue Date</span>
                          <input
                            type="date"
                            value={bg.issueDate}
                            onChange={(e) => updateBgRow(bg.id, { issueDate: e.target.value })}
                          />
                        </label>

                        <label className="field">
                          <span>Actual Submitted Date</span>
                          <input
                            type="date"
                            value={bg.submittedDate || ''}
                            onChange={(e) => updateBgRow(bg.id, { submittedDate: e.target.value })}
                          />
                        </label>

                        <label className="field">
                          <span>Expiry Date (PBG: +5 yrs)</span>
                          <input
                            type="date"
                            value={bg.expiryDate}
                            onChange={(e) => updateBgRow(bg.id, { expiryDate: e.target.value })}
                          />
                        </label>

                        <label className="field">
                          <span>Claim Expiry Date (PBG: +1 yr)</span>
                          <input
                            type="date"
                            value={bg.claimExpiryDate}
                            onChange={(e) => updateBgRow(bg.id, { claimExpiryDate: e.target.value })}
                          />
                        </label>

                        <label className="field">
                          <span>BG Status</span>
                          <select
                            value={bg.status}
                            onChange={(e) =>
                              updateBgRow(bg.id, { status: e.target.value as Status })
                            }
                          >
                            {BG_STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                          {fieldError(`bgDate:${bg.id}`)}
                          {formErrors[`bg:${bg.id}`] ? (
                            <small className="text-rose-600 font-medium mt-1 block">{formErrors[`bg:${bg.id}`]}</small>
                          ) : (
                            bgMissing(bg).length > 0 && <small className="text-slate-500 mt-1 block">Approved also needs: {bgMissing(bg).join(', ')}</small>
                          )}
                        </label>

                        <label className="field upload-field">
                          <span>BG Document</span>
                          <div className="upload-box">
                            {uploadingKey === uploadKey ? (
                              <Loader2 className="w-4 h-4 text-teal-600 animate-spin" />
                            ) : (
                              <Upload className="w-4 h-4 text-slate-400" />
                            )}
                            <span className="truncate">
                              {uploadingKey === uploadKey
                                ? 'Uploading...'
                                : bg.document || 'Choose file...'}
                            </span>
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg"
                              disabled={uploadingKey === uploadKey}
                              onChange={(e) =>
                                uploadContractFile(uploadKey, e, (url) =>
                                  updateBgRow(bg.id, { document: url })
                                )
                              }
                            />
                          </div>
                        </label>

                        <label className="field">
                          <span>Remarks</span>
                          <input
                            type="text"
                            placeholder="Optional remarks"
                            value={bg.remarks || ''}
                            onChange={(e) => updateBgRow(bg.id, { remarks: e.target.value })}
                          />
                        </label>
                      </div>

                      {(bgErrs.length > 0 || bgExpired) && (
                        <div className="mt-2 p-2 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            {bgExpired && <div>This Bank Guarantee expired on {bg.expiryDate}.</div>}
                            {bgErrs.map((msg, i) => (
                              <div key={i}>{msg}</div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {/* Agreement Fields */}
            <div className="form-grid pt-3 border-t border-slate-200">
              <label className="field">
                <span>Agreement Number</span>
                <input
                  type="text"
                  placeholder="AGR/2026/014"
                  value={form.agreementNumber}
                  onChange={(e) => setField('agreementNumber', e.target.value)}
                />
              </label>

              <label className="field">
                <span>Agreement Date</span>
                <input
                  type="date"
                  value={form.agreementDate}
                  onChange={(e) => setField('agreementDate', e.target.value)}
                />
              </label>

              <label className="field">
                <span>Agreement Status</span>
                <select
                  value={form.agreementStatus}
                  onChange={(e) => setField('agreementStatus', e.target.value)}
                >
                  {agrStatusOpts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                {needs('agreementStatus')}
              </label>

              <label className="field">
                <span>Agreement Signed Date</span>
                <input
                  type="date"
                  value={form.signedDate}
                  onChange={(e) => setField('signedDate', e.target.value)}
                />
                {fieldError('signedDate')}
              </label>

              <label className="field upload-field">
                <span>Signed Agreement</span>
                <div className="upload-box">
                  {uploadingKey === 'agreementDocument' ? (
                    <Loader2 className="w-4 h-4 text-teal-600 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 text-slate-400" />
                  )}
                  <span className="truncate">
                    {uploadingKey === 'agreementDocument'
                      ? 'Uploading...'
                      : form.agreementDocument || 'Choose file...'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    disabled={uploadingKey === 'agreementDocument'}
                    onChange={(e) =>
                      uploadContractFile('agreementDocument', e, (url) =>
                        setField('agreementDocument', url)
                      )
                    }
                  />
                </div>
              </label>
            </div>
          </div>

          {/* Section 4: GTP, Drawings & Multi-Policy Insurance Register */}
          <div className="form-section">
            <div className="form-section-title">
              <Layers className="w-4 h-4 text-teal-600" />
              <h3>4. GTP, Engineering Drawings & Insurance Register</h3>
            </div>
            <div className="form-grid mb-4">
              <label className="field">
                <span>GTP Status</span>
                <select
                  value={form.gtpStatus}
                  onChange={(e) => setField('gtpStatus', e.target.value)}
                >
                  {gtpStatusOpts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                {needs('gtpStatus')}
              </label>

              <label className="field">
                <span>GTP Reference Number</span>
                <input
                  type="text"
                  placeholder="GTP/CSPDCL/2026/01"
                  value={form.gtpNumber || ''}
                  onChange={(e) => setField('gtpNumber', e.target.value)}
                />
              </label>

              <label className="field">
                <span>GTP Submitted Date</span>
                <input
                  type="date"
                  value={form.gtpSubmittedDate}
                  onChange={(e) => setField('gtpSubmittedDate', e.target.value)}
                />
              </label>

              <label className="field">
                <span>GTP Approved Date</span>
                <input
                  type="date"
                  value={form.gtpApprovedDate}
                  onChange={(e) => setField('gtpApprovedDate', e.target.value)}
                />
                {fieldError('gtpApprovedDate')}
              </label>

              <label className="field">
                <span>GTP Approved By</span>
                <input
                  type="text"
                  placeholder="CSPDCL Technical Cell"
                  value={form.gtpApprovedBy}
                  onChange={(e) => setField('gtpApprovedBy', e.target.value)}
                />
              </label>

              <label className="field">
                <span>GTP Remarks</span>
                <input
                  type="text"
                  value={form.gtpRemarks}
                  onChange={(e) => setField('gtpRemarks', e.target.value)}
                />
              </label>

              <label className="field upload-field">
                <span>Approved GTP</span>
                <div className="upload-box">
                  {uploadingKey === 'gtpDocument' ? (
                    <Loader2 className="w-4 h-4 text-teal-600 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 text-slate-400" />
                  )}
                  <span className="truncate">
                    {uploadingKey === 'gtpDocument'
                      ? 'Uploading...'
                      : form.gtpDocument || 'Choose file...'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    disabled={uploadingKey === 'gtpDocument'}
                    onChange={(e) =>
                      uploadContractFile('gtpDocument', e, (url) => setField('gtpDocument', url))
                    }
                  />
                </div>
              </label>

              <label className="field">
                <span>Drawings Status</span>
                <select
                  value={form.drawingStatus}
                  onChange={(e) => setField('drawingStatus', e.target.value)}
                >
                  {drawStatusOpts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                {needs('drawingStatus')}
              </label>

              <label className="field">
                <span>Drawings Reference Number</span>
                <input
                  type="text"
                  placeholder="DRW/CSPDCL/2026/01"
                  value={form.drawingNumber || ''}
                  onChange={(e) => setField('drawingNumber', e.target.value)}
                />
              </label>

              <label className="field">
                <span>Drawings Submitted Date</span>
                <input
                  type="date"
                  value={form.drawingSubmittedDate}
                  onChange={(e) => setField('drawingSubmittedDate', e.target.value)}
                />
              </label>

              <label className="field">
                <span>Drawings Approved Date</span>
                <input
                  type="date"
                  value={form.drawingApprovedDate}
                  onChange={(e) => setField('drawingApprovedDate', e.target.value)}
                />
                {fieldError('drawingApprovedDate')}
              </label>

              <label className="field">
                <span>Drawings Approved By</span>
                <input
                  type="text"
                  placeholder="SE (Projects) CSPDCL"
                  value={form.drawingApprovedBy}
                  onChange={(e) => setField('drawingApprovedBy', e.target.value)}
                />
              </label>

              <label className="field">
                <span>Drawings Remarks</span>
                <input
                  type="text"
                  value={form.drawingRemarks}
                  onChange={(e) => setField('drawingRemarks', e.target.value)}
                />
              </label>

              <label className="field upload-field">
                <span>Approved Drawings</span>
                <div className="upload-box">
                  {uploadingKey === 'drawingDocument' ? (
                    <Loader2 className="w-4 h-4 text-teal-600 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 text-slate-400" />
                  )}
                  <span className="truncate">
                    {uploadingKey === 'drawingDocument'
                      ? 'Uploading...'
                      : form.drawingDocument || 'Choose file...'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.dwg"
                    disabled={uploadingKey === 'drawingDocument'}
                    onChange={(e) =>
                      uploadContractFile('drawingDocument', e, (url) =>
                        setField('drawingDocument', url)
                      )
                    }
                  />
                </div>
              </label>
            </div>

            {/* Insurance Register */}
            <div className="pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
                <div>
                  <strong className="text-xs text-slate-800 block">
                    Insurance Register (All 4 Coverages Mandatory Before Dispatch)
                  </strong>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {REQUIRED_INSURANCE_COVERAGES.map((cov) => {
                      const ok = coveredTypes.includes(cov)
                      return (
                        <span
                          key={cov}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            ok
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {ok ? '✓' : '!'} {cov}
                        </span>
                      )
                    })}
                  </div>
                </div>
                <button type="button" className="outline-btn btn-sm" onClick={addPolicyRow}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Insurance Policy</span>
                </button>
              </div>

              {policies.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
                  No insurance policies added yet. Click <strong>Add Insurance Policy</strong> to cover Transit, Storage, Erection, and Third Party.
                </div>
              ) : (
                <div className="space-y-3">
                  {policies.map((pol, idx) => {
                    const expired = Boolean(pol.expiryDate && pol.expiryDate < today)
                    const uploadKey = `pol-${pol.id}`
                    return (
                      <div
                        key={pol.id}
                        className="rounded-lg border p-3"
                        style={{
                          borderColor: expired ? '#fca5a5' : '#dbe5e9',
                          background: expired ? '#fff7f7' : '#f8fbfc',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <strong className="text-xs text-slate-700">
                              Policy #{idx + 1} {pol.policyNumber ? `· ${pol.policyNumber}` : ''}
                            </strong>
                            <StatusPill value={expired ? 'Expired' : pol.status} />
                          </div>
                          <button
                            type="button"
                            className="action-icon-btn danger"
                            title="Remove Insurance Policy"
                            onClick={() => removePolicyRow(pol.id)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="mb-3">
                          <span className="text-[11px] font-semibold text-slate-600 block mb-1">
                            Coverages included in this policy:
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {REQUIRED_INSURANCE_COVERAGES.map((cov) => {
                              const checked = pol.coverages.includes(cov)
                              return (
                                <label
                                  key={cov}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs cursor-pointer select-none ${
                                    checked
                                      ? 'bg-teal-50 border-teal-300 text-teal-800 font-semibold'
                                      : 'bg-white border-slate-200 text-slate-600'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => togglePolicyCoverage(pol.id, cov)}
                                  />
                                  <span>{cov}</span>
                                </label>
                              )
                            })}
                          </div>
                        </div>

                        <div className="form-grid">
                          <label className="field">
                            <span>Insurance Provider</span>
                            <input
                              type="text"
                              placeholder="e.g. New India Assurance"
                              value={pol.provider}
                              onChange={(e) =>
                                updatePolicyRow(pol.id, { provider: e.target.value })
                              }
                            />
                          </label>

                          <label className="field">
                            <span>Policy Number</span>
                            <input
                              type="text"
                              placeholder="POL/2026/001"
                              value={pol.policyNumber}
                              onChange={(e) =>
                                updatePolicyRow(pol.id, { policyNumber: e.target.value })
                              }
                            />
                          </label>

                          <label className="field">
                            <span>Sum Insured (₹)</span>
                            <input
                              type="number"
                              min="0"
                              value={pol.sumInsured || ''}
                              onChange={(e) =>
                                updatePolicyRow(pol.id, { sumInsured: Number(e.target.value) })
                              }
                            />
                          </label>

                          <label className="field">
                            <span>Policy Start Date</span>
                            <input
                              type="date"
                              value={pol.startDate}
                              onChange={(e) =>
                                updatePolicyRow(pol.id, { startDate: e.target.value })
                              }
                            />
                          </label>

                          <label className="field">
                            <span>Policy Expiry Date</span>
                            <input
                              type="date"
                              value={pol.expiryDate}
                              onChange={(e) =>
                                updatePolicyRow(pol.id, { expiryDate: e.target.value })
                              }
                            />
                          </label>

                          <label className="field">
                            <span>Policy Status</span>
                            <select
                              value={pol.status}
                              disabled
                              title="Set from the policy dates, number and document"
                              onChange={(e) =>
                                updatePolicyRow(pol.id, { status: e.target.value as Status })
                              }
                            >
                              {insStatusOpts.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                            </select>
                            {pol.status !== 'Active' && !expired && policyMissing(pol).length > 0 && (
                              <small className="text-slate-500 mt-1 block">Active also needs: {policyMissing(pol).join(', ')}</small>
                            )}
                          </label>

                          <label className="field upload-field">
                            <span>Policy Document</span>
                            <div className="upload-box">
                              {uploadingKey === uploadKey ? (
                                <Loader2 className="w-4 h-4 text-teal-600 animate-spin" />
                              ) : (
                                <Upload className="w-4 h-4 text-slate-400" />
                              )}
                              <span className="truncate">
                                {uploadingKey === uploadKey
                                  ? 'Uploading...'
                                  : pol.document || 'Choose file...'}
                              </span>
                              <input
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg"
                                disabled={uploadingKey === uploadKey}
                                onChange={(e) =>
                                  uploadContractFile(uploadKey, e, (url) =>
                                    updatePolicyRow(pol.id, { document: url })
                                  )
                                }
                              />
                            </div>
                          </label>

                          <label className="field">
                            <span>Remarks</span>
                            <input
                              type="text"
                              placeholder="Optional remarks"
                              value={pol.remarks || ''}
                              onChange={(e) =>
                                updatePolicyRow(pol.id, { remarks: e.target.value })
                              }
                            />
                          </label>
                        </div>

                        {expired && (
                          <div className="mt-2 p-2 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>This policy expired on {pol.expiryDate}. Renew before dispatch.</span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Section 5: Inspection Call */}
          <div className="form-section">
            <div className="form-section-title">
              <ClipboardCheck className="w-4 h-4 text-teal-600" />
              <h3>5. Pre-Dispatch Inspection Call (15-day notice · within 21 days of LOA)</h3>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Inspection Call Status</span>
                <select
                  value={form.inspectionStatus}
                  onChange={(e) => setField('inspectionStatus', e.target.value)}
                >
                  {inspStatusOpts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Inspection Call Reference</span>
                <input
                  type="text"
                  placeholder="INSP/CSPDCL/2026/001"
                  value={form.inspectionReference}
                  onChange={(e) => setField('inspectionReference', e.target.value)}
                />
              </label>

              <label className="field">
                <span>Actual Submitted Date</span>
                <input
                  type="date"
                  value={form.inspectionSubmittedDate || ''}
                  onChange={(e) => setField('inspectionSubmittedDate', e.target.value)}
                />
              </label>

              <label className="field">
                <span>Submission Deadline (Auto: LOA + 21 days)</span>
                <input
                  type="text"
                  readOnly
                  value={inspectionDueDate || 'Enter LOA issue date'}
                  className="bg-slate-50 cursor-not-allowed font-semibold"
                />
              </label>

              <label className="field">
                <span>Scheduled / Inspection Date</span>
                <input
                  type="date"
                  value={form.inspectionDate}
                  onChange={(e) => setField('inspectionDate', e.target.value)}
                />
                {inspectionNoticeDays !== null && (
                  <small
                    className={
                      inspectionNoticeDays >= INSPECTION_ADVANCE_NOTICE_DAYS
                        ? 'text-emerald-700 font-semibold'
                        : 'text-rose-600 font-semibold'
                    }
                  >
                    Advance notice: {inspectionNoticeDays} day(s) (min {INSPECTION_ADVANCE_NOTICE_DAYS} required)
                  </small>
                )}
              </label>

              <label className="field">
                <span>Inspection Remarks</span>
                <input
                  type="text"
                  placeholder="Whole lot inspected at one time"
                  value={form.inspectionRemarks}
                  onChange={(e) => setField('inspectionRemarks', e.target.value)}
                />
              </label>
            </div>

            {inspectionErrors.length > 0 && (
              <div className="mt-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  {inspectionErrors.map((msg, i) => (
                    <div key={i}>{msg}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="drawer-footer">
          <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="submit"
            className="primary-btn"
            disabled={saving || Boolean(uploadingKey)}
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Save Contract Record</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
