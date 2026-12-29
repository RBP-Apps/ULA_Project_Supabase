'use client'

import React, { useMemo, useState } from 'react'
import { Save, Lock, Ban, AlertTriangle, Loader2 } from 'lucide-react'
import {
  Modal,
  TextField,
  NumberField,
  DateField,
  SelectField,
  TextArea,
  NoteBanner,
  FormSection,
  toast,
  useUserName,
} from '../ui'
import { useBeneficiaries, useContracts } from '@/lib/ula/data'
import { patchAsync, upsertAsync, newId, logActivity } from '@/lib/ula/storage'
import { ALLOWED_KW, blankBeneficiary, bpNumberError, sameDistrict, getApprovedRateForKw, nowIso, useSettings } from '@/lib/ula/workflow'
import { areaOptions, mobileError } from '@/lib/ula/rules'
import type { Beneficiary, DistrictShareRecord, Lot, LotCorrectionRequest } from '@/lib/ula/types'

const DS_STATUS_OPTS = ['Pending', 'Partial', 'Received', 'Not Applicable'] as const

/**
 * Add or edit a beneficiary.
 * - When lot is locked (Sec-1 cl. 2.4): existing identity fields cannot be modified directly.
 *   Corrections must go through an authorized Correction Request with full audit history.
 * - Includes government/district share tracking (NO money collected from beneficiaries).
 */
export function BeneficiaryFormModal({
  lot,
  initial,
  onClose,
  requestCorrectionMode = false,
  canBypassLock = false,
}: {
  lot: Lot
  initial?: Beneficiary
  onClose: () => void
  requestCorrectionMode?: boolean
  canBypassLock?: boolean
}) {
  const all = useBeneficiaries()
  const contracts = useContracts()
  const settings = useSettings()
  const user = useUserName()
  const contract = useMemo(() => contracts.find((c) => c.id === lot.contractId), [contracts, lot.contractId])

  const [b, setB] = useState<Beneficiary>(
    initial || blankBeneficiary({ id: '', lotId: lot.id, district: lot.district, division: lot.division })
  )
  const [ds, setDs] = useState<DistrictShareRecord>(() => ({
    applicableAmount: initial?.districtShare?.applicableAmount || 0,
    receivedAmount: initial?.districtShare?.receivedAmount || 0,
    pendingAmount: Math.max(
      0,
      (initial?.districtShare?.applicableAmount || 0) - (initial?.districtShare?.receivedAmount || 0)
    ),
    status: initial?.districtShare?.status || 'Pending',
    receiptDate: initial?.districtShare?.receiptDate || '',
    referenceNo: initial?.districtShare?.referenceNo || '',
    remarks: initial?.districtShare?.remarks || '',
  }))
  const [correctionReason, setCorrectionReason] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const isEditing = Boolean(initial?.id)
  const locked = lot.listLocked && isEditing && !requestCorrectionMode
  const submittingCorrection = lot.listLocked && requestCorrectionMode

  const rateCheck = useMemo(
    () => (b.sanctionedKw > 0 ? getApprovedRateForKw(b.sanctionedKw, settings, contract) : null),
    [b.sanctionedKw, settings, contract]
  )

  const set = <K extends keyof Beneficiary>(k: K, v: Beneficiary[K]) => setB((x) => ({ ...x, [k]: v }))
  const updateDs = (patch: Partial<DistrictShareRecord>) => {
    setDs((prev) => {
      const next = { ...prev, ...patch }
      const app = Math.max(0, Number(next.applicableAmount) || 0)
      const rec = Math.max(0, Number(next.receivedAmount) || 0)
      next.applicableAmount = app
      next.receivedAmount = rec
      next.pendingAmount = Math.max(0, app - rec)
      if (!patch.status) {
        if (next.status !== 'Not Applicable') {
          next.status = app > 0 && rec >= app ? 'Received' : rec > 0 ? 'Partial' : 'Pending'
        }
      }
      return next
    })
  }

  const submit = async () => {
    if (saving) return
    const e: Record<string, string> = {}

    if (lot.listLocked && !isEditing && !requestCorrectionMode && !canBypassLock) {
      toast(
        'This beneficiary list is locked (Sec-1 cl. 2.4). Submit a Correction Request for authorized approval instead.',
        'error'
      )
      return
    }

    if (!locked) {
      if (!b.appNo.trim()) e.appNo = 'Required'
      else if (
        all.some((x) => x.id !== b.id && (x.appNo || '').trim().toLowerCase() === b.appNo.trim().toLowerCase())
      )
        e.appNo = 'This PM Surya Ghar application number already exists'
      if (!b.name.trim()) e.name = 'Required'
      if (!b.address.trim()) e.address = 'Required'
      const badMobile = mobileError(b.mobile)
      if (badMobile) e.mobile = badMobile
      // A wrong value already on record can stay while other details are edited; a new one must be right
      if (!initial || b.consumerNo.trim() !== initial.consumerNo.trim()) {
        const owner = all.find((x) => x.id !== b.id && x.consumerNo.trim().toUpperCase() === b.consumerNo.trim().toUpperCase())
        const bad = bpNumberError(b.consumerNo) || (owner ? `This BP number already exists on ${owner.name} (${owner.appNo})` : null)
        if (bad) e.consumerNo = bad
      }
      if ((!initial || b.sanctionedKw !== initial.sanctionedKw) && !ALLOWED_KW.includes(b.sanctionedKw)) e.sanctionedKw = `Only ${ALLOWED_KW.join(' kW or ')} kW is allowed`
    }
    if (!b.district.trim()) e.district = 'Required'
    else if ((!initial || b.district !== initial.district) && !sameDistrict(b.district, lot.district)) e.district = `Must be the lot district (${lot.district})`
    if (ds.receivedAmount > ds.applicableAmount && ds.applicableAmount > 0) {
      e.dsReceived = 'Received district share cannot exceed applicable amount'
    }
    if (submittingCorrection && !correctionReason.trim()) {
      e.reason = 'Reason is required for an authorized correction request'
    }

    setErrors(e)
    if (Object.keys(e).length) {
      toast(Object.values(e).join('\n'), 'error')
      return
    }

    setSaving(true)
    try {
      // Authorized Correction Request flow on locked lots
      if (submittingCorrection) {
        const changes: LotCorrectionRequest['fieldChanges'] = {}
        const trackFields: (keyof Beneficiary)[] = [
          'appNo',
          'name',
          'mobile',
          'consumerNo',
          'sanctionedKw',
          'address',
          'district',
          'division',
          'subDivision',
          'block',
          'aeName',
        ]
        for (const f of trackFields) {
          const oldVal = String(initial?.[f] ?? '')
          const newVal = String(b[f] ?? '')
          if (!isEditing || oldVal !== newVal) {
            changes[String(f)] = { oldValue: oldVal, newValue: newVal }
          }
        }
        const reqItem: LotCorrectionRequest = {
          id: newId('COR'),
          type: isEditing ? 'edit' : 'add',
          beneficiaryId: initial?.id,
          beneficiaryLabel: `${b.name} (${b.appNo})`,
          fieldChanges: changes,
          reason: correctionReason.trim(),
          requestedBy: user,
          requestedAt: nowIso(),
          status: 'Pending',
        }
        const ok = await patchAsync<Lot>('lots', lot.id, (l) => ({
          ...l,
          correctionRequests: [reqItem, ...(l.correctionRequests || [])],
        }))
        if (ok) {
          toast(`Correction request submitted for authorized approval.`, 'success')
          logActivity(user, 'Lot', lot.id, `Submitted correction request for ${reqItem.beneficiaryLabel}`)
          onClose()
        }
        return
      }

      const isNew = !b.id
      const normalizedDs: DistrictShareRecord = {
        ...ds,
        pendingAmount: Math.max(0, ds.applicableAmount - ds.receivedAmount),
        updatedAt: nowIso(),
        updatedBy: user,
      }
      const saved: Beneficiary = {
        ...b,
        id: b.id || newId('BEN'),
        appNo: b.appNo.trim(),
        consumerNo: b.consumerNo.trim(),
        districtShare:
          ds.applicableAmount > 0 || ds.receivedAmount > 0 || ds.referenceNo || ds.remarks || ds.status === 'Not Applicable'
            ? normalizedDs
            : initial?.districtShare,
        updatedAt: nowIso(),
      }
      const ok = await upsertAsync('beneficiaries', saved)
      if (ok) {
        toast(isNew ? `${saved.name} added to ${lot.lotNo}` : `${saved.name} updated`, 'success')
        logActivity(
          user,
          'Beneficiary',
          saved.id,
          isNew
            ? `Added manually to ${lot.lotNo}`
            : locked
            ? 'Admin mapping / District Share updated'
            : 'Details edited'
        )
        onClose()
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      eyebrow={`Lot ${lot.lotNo}`}
      title={
        submittingCorrection
          ? isEditing
            ? `Request correction — ${initial?.name}`
            : 'Request new beneficiary addition'
          : initial
          ? `Edit ${initial.name}`
          : 'Add beneficiary'
      }
      onClose={onClose}
      onSubmit={() => void submit()}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Saving…
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> {submittingCorrection ? 'Submit Request' : 'Save'}
              </>
            )}
          </button>
        </>
      }
    >
      {locked && (
        <NoteBanner>
          <Lock className="w-3.5 h-3.5 inline mr-1" />
          The beneficiary list for this lot is locked (Sec-1 cl. 2.4). Identity fields are protected; you can update administrative mapping and government District Share below, or use <strong>Request Correction</strong> for identity changes.
        </NoteBanner>
      )}
      {lot.listLocked && !isEditing && canBypassLock && !submittingCorrection && (
        <NoteBanner>
          <Lock className="w-3.5 h-3.5 inline mr-1" />
          Existing beneficiaries in this lot remain <strong>locked</strong>. As an authorized Admin / Director / Project Head, you can add a new beneficiary directly (recorded in audit log).
        </NoteBanner>
      )}
      {submittingCorrection && (
        <NoteBanner>
          <Lock className="w-3.5 h-3.5 inline mr-1" />
          This request will be queued for <strong>Director / Project Head approval</strong> with complete audit history before changing the locked list.
        </NoteBanner>
      )}

      <FormSection title="Identity (from CSPDCL list)">
        <div className="form-grid">
          <TextField
            label="PM Surya Ghar application no."
            required
            value={b.appNo}
            onChange={(v) => set('appNo', v)}
            error={errors.appNo}
            disabled={locked}
          />
          <TextField
            label="Beneficiary name"
            required
            value={b.name}
            onChange={(v) => set('name', v)}
            error={errors.name}
            disabled={locked}
          />
          <TextField
            label="Mobile"
            required
            value={b.mobile}
            onChange={(v) => set('mobile', v)}
            error={errors.mobile}
            disabled={locked}
          />
          <TextField
            label="Consumer (BP) no."
            required
            value={b.consumerNo}
            onChange={(v) => set('consumerNo', v)}
            error={errors.consumerNo}
            disabled={locked}
          />
          <div>
            <NumberField
              label="Sanctioned kW"
              required
              value={b.sanctionedKw}
              onChange={(v) => set('sanctionedKw', v)}
              error={errors.sanctionedKw}
              disabled={locked}
              min={0}
            />
            {rateCheck && !rateCheck.supported && (
              <div className="mt-1 text-xs text-amber-700 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Not in approved rate card (value won&apos;t be assumed).</span>
              </div>
            )}
          </div>
          <TextField
            label="Address"
            required
            span2
            value={b.address}
            onChange={(v) => set('address', v)}
            error={errors.address}
            disabled={locked}
          />
        </div>
      </FormSection>

      <FormSection title="Administrative mapping">
        <div className="form-grid">
          <SelectField label="District" required value={b.district} options={Array.from(new Set([lot.district.trim(), ...settings.districts].filter(Boolean)))} onChange={(v) => set('district', v)} error={errors.district} />
          <SelectField label="Division" value={b.division} options={Array.from(new Set([...areaOptions(settings.divisions, initial?.division), ...areaOptions([], lot.division)]))} onChange={(v) => set('division', v)} hint={settings.divisions.length ? undefined : 'Add divisions in Settings › Areas first'} />
          <SelectField label="Sub-division" value={b.subDivision} options={areaOptions(settings.subDivisions, initial?.subDivision)} onChange={(v) => set('subDivision', v)} hint={settings.subDivisions.length ? undefined : 'Add sub-divisions in Settings › Areas first'} />
          <SelectField label="Block" value={b.block || ''} options={areaOptions(settings.blocks, initial?.block)} onChange={(v) => set('block', v)} hint={settings.blocks.length ? undefined : 'Add blocks in Settings › Areas first'} />
          <SelectField label="Consumer consent" value={b.survey.consent || 'Pending'} options={['Pending', 'Accepted', 'Refused']} onChange={(v) => set('survey', { ...b.survey, consent: (v || 'Pending') as Beneficiary['survey']['consent'] })} hint="Must be Accepted before dispatch" />
          <TextField label="AE name" value={b.aeName} onChange={(v) => set('aeName', v)} />
        </div>
      </FormSection>

      {!submittingCorrection && (
        <FormSection title="District Share (Government / CSPDCL only)">
          <NoteBanner>
            <Ban className="w-3.5 h-3.5 inline mr-1" />
            Track only the <strong>District Administration / CSPDCL share</strong> here (synced with lot-level Payment Tracker without double-counting). <strong>No money may be collected from beneficiaries</strong> (Sec-1 cl. 2.4).
          </NoteBanner>
          <div className="form-grid" style={{ marginTop: 8 }}>
            <NumberField
              label="Applicable Amount (₹)"
              min={0}
              value={ds.applicableAmount}
              onChange={(v) => updateDs({ applicableAmount: v })}
            />
            <NumberField
              label="Received Amount (₹)"
              min={0}
              value={ds.receivedAmount}
              onChange={(v) => updateDs({ receivedAmount: v })}
              error={errors.dsReceived}
            />
            <TextField
              label="Pending Amount (₹, Auto)"
              value={`₹${Math.max(0, ds.applicableAmount - ds.receivedAmount).toLocaleString('en-IN')}`}
              disabled
              onChange={() => undefined}
            />
            <SelectField
              label="Payment Status"
              value={ds.status}
              options={[...DS_STATUS_OPTS]}
              onChange={(v) => updateDs({ status: v as DistrictShareRecord['status'] })}
            />
            <DateField
              label="Receipt Date (Govt/CSPDCL)"
              value={ds.receiptDate}
              onChange={(v) => updateDs({ receiptDate: v })}
            />
            <TextField
              label="Reference / UTR No."
              value={ds.referenceNo}
              onChange={(v) => updateDs({ referenceNo: v })}
            />
            <TextArea
              label="Remarks"
              span2
              value={ds.remarks}
              onChange={(v) => updateDs({ remarks: v })}
            />
          </div>
        </FormSection>
      )}

      {submittingCorrection && (
        <FormSection title="Justification for Correction">
          <TextArea
            label="Reason (Required for Audit Log)"
            required
            value={correctionReason}
            onChange={setCorrectionReason}
            error={errors.reason}
          />
        </FormSection>
      )}
    </Modal>
  )
}
