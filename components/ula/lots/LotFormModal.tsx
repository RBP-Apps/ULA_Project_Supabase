'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { Save, BriefcaseBusiness } from 'lucide-react'
import { Modal, TextField, DateField, NumberField, SearchableSelectField, TextArea, FileField, FormSection, NoteBanner, toast, useUserName } from '../ui'
import { useContracts, useLots } from '@/lib/ula/data'
import { upsertAsync, newId } from '@/lib/ula/storage'
import { fmtDate, nowIso, indiaToday, useSettings, addDays } from '@/lib/ula/workflow'
import { areaError, areaOptions, districtError, lotErrors } from '@/lib/ula/rules'
import type { Lot } from '@/lib/ula/types'

export function LotFormModal({ initial, onClose, onSaved }: { initial?: Lot; onClose: () => void; onSaved?: (lot: Lot) => void }) {
  const contracts = useContracts()
  const lots = useLots()
  const settings = useSettings()
  const user = useUserName()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<Lot>(
    initial || {
      id: '',
      lotNo: '',
      contractId: contracts.length === 1 ? contracts[0].id : '',
      allotmentLetterNo: '',
      allotmentDate: '',
      district: '',
      circle: '',
      division: '',
      listLocked: false,
      capacityMix: { '1': 0, '2': 0 },
      remarks: '',
      createdAt: '',
      createdBy: '',
    }
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const setConsent = (p: Partial<NonNullable<Lot['collectorConsent']>>) => {
    setForm((f) => ({ ...f, collectorConsent: { ...(f.collectorConsent || { letterNo: '', date: '' }), ...p } }))
    setErrors(({ consent: _fixed, ...rest }) => rest)
  }
  const set = <K extends keyof Lot>(k: K, v: Lot[K]) => {
    setForm((f) => ({ ...f, [k]: v }))
    setErrors(({ [k]: _fixed, ...rest }) => rest) // the message goes as soon as the field is changed (N-35)
  }
  const setMix = (kw: string, count: number) =>
    setForm((f) => ({
      ...f,
      capacityMix: { ...(f.capacityMix || {}), [kw]: Math.max(0, Math.floor(count || 0)) },
    }))

  const latestContracts = useMemo(
    () =>
      [...contracts].sort(
        (a, b) =>
          (b.createdAt || b.updatedAt || '').localeCompare(a.createdAt || a.updatedAt || '') ||
          (b.serialNo || b.id).localeCompare(a.serialNo || a.id)
      ),
    [contracts]
  )
  const contract = latestContracts.find((c) => c.id === form.contractId)

  const submit = async () => {
    if (saving) return
    const e: Record<string, string> = {}
    if (!form.lotNo.trim()) e.lotNo = 'Lot number is required'
    else if (lots.some((l) => l.id !== form.id && l.lotNo.trim().toLowerCase() === form.lotNo.trim().toLowerCase()))
      e.lotNo = 'A lot with this number already exists'
    if (!form.contractId) e.contractId = 'Select the package this lot belongs to'
    if (!form.allotmentLetterNo.trim()) e.allotmentLetterNo = 'Allotment letter number is required'
    if (!form.allotmentDate) e.allotmentDate = 'Allotment date (D0) is required'
    if (!form.district.trim()) e.district = 'District is required'
    for (const [k, msg] of Object.entries(lotErrors(form, initial, contract, settings.districts))) e[k] = e[k] || msg
    const badCircle = form.circle !== initial?.circle && areaError('Circle', form.circle, settings.circles)
    const badDivision = form.division !== initial?.division && areaError('Division', form.division, settings.divisions)
    if (badCircle) e.circle = badCircle
    if (badDivision) e.division = badDivision
    const cc = form.collectorConsent
    if (cc && (cc.letterNo.trim() || cc.date || cc.file) && !(cc.letterNo.trim() && cc.date && cc.file)) e.consent = 'Enter the letter number, date and file together'
    else if (cc?.date && cc.date > indiaToday()) e.consent = 'The consent letter date cannot be in the future'
    setErrors(e)
    if (Object.keys(e).length) return
    const isNew = !form.id
    const saved: Lot = {
      ...form,
      id: form.id || newId('LOT'),
      lotNo: form.lotNo.trim(),
      circle: form.circle || (contract?.circle && !areaError('Circle', contract.circle, settings.circles) ? contract.circle : ''),
      createdAt: form.createdAt || nowIso(),
      createdBy: form.createdBy || user,
    }
    setSaving(true)
    try {
      const ok = await upsertAsync('lots', saved)
      if (ok) {
        toast(
          isNew
            ? `Lot ${saved.lotNo} created — clock started from ${fmtDate(saved.allotmentDate)}`
            : `Lot ${saved.lotNo} updated`,
          'success'
        )
        if (isNew) {
          // Trigger automatic team-head notifications (in-app + optional Email/WhatsApp/SMS)
          void fetch('/api/notifications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              eventType: 'lot_registered',
              lotId: saved.id,
              lotNo: saved.lotNo,
              district: saved.district,
              allotmentDate: saved.allotmentDate,
              capacityMix: saved.capacityMix || {},
            }),
          }).catch(() => undefined)
        }
        onSaved?.(saved)
        onClose()
      }
    } finally {
      setSaving(false)
    }
  }

  const dateError = lotErrors(form, initial, contract, settings.districts).allotmentDate

  return (
    <Modal
      eyebrow="Lot allotment"
      title={form.id ? `Edit lot ${initial?.lotNo}` : 'Register new lot'}
      subtitle="Lot clock starts on the allotment date (D0): feasibility report due D5, commissioning due report date + 25 days."
      onClose={onClose}
      onSubmit={() => void submit()}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={saving}>
            <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save lot'}
          </button>
        </>
      }
    >
      {contracts.length === 0 && (
        <NoteBanner>
          No contract package exists yet. Create one in <Link href="/contract-compliance" className="underline">Contract &amp; Compliance</Link> first — every lot belongs to a package.
        </NoteBanner>
      )}
      <FormSection title="Allotment" icon={BriefcaseBusiness}>
        <div className="form-grid">
          <TextField label="Lot number" required value={form.lotNo} onChange={(v) => set('lotNo', v)} placeholder="e.g. RPR-LOT-01" error={errors.lotNo} />
          <SearchableSelectField
            label="Package (contract)"
            required
            value={form.contractId}
            onChange={(v) => set('contractId', v)}
            options={latestContracts.map((c) => ({ value: c.id, label: `${c.packageCode || c.id} — ${c.contractName}` }))}
            searchPlaceholder="Search package code or contract name…"
            error={errors.contractId}
          />
          <TextField label="Allotment letter no." required value={form.allotmentLetterNo} onChange={(v) => set('allotmentLetterNo', v)} error={errors.allotmentLetterNo} />
          <DateField
            label="Allotment date (D0)"
            required
            max={indiaToday()}
            value={form.allotmentDate}
            onChange={(v) => set('allotmentDate', v)}
            error={dateError || errors.allotmentDate}
            hint={form.allotmentDate ? `Feasibility report due ${fmtDate(addDays(form.allotmentDate, settings.sla.surveyDays))}` : undefined}
            disabled={!!initial?.listLocked}
          />
          <SearchableSelectField
            label="District"
            required
            value={form.district}
            onChange={(v) => set('district', v)}
            options={settings.districts}
            searchPlaceholder="Search district…"
            error={errors.district}
            hint={form.district && districtError(form.district, settings.districts) ? 'This value is not in Settings › Areas' : settings.districts.length ? undefined : 'Add districts in Settings › Areas first'}
          />
          <SearchableSelectField label="Circle" value={form.circle} onChange={(v) => set('circle', v)} options={areaOptions(settings.circles, initial?.circle)} searchPlaceholder="Search circle…" error={errors.circle} hint={settings.circles.length ? undefined : 'Add circles in Settings › Areas first'} />
          <SearchableSelectField label="Division" value={form.division} onChange={(v) => set('division', v)} options={areaOptions(settings.divisions, initial?.division)} searchPlaceholder="Search division…" error={errors.division} hint={settings.divisions.length ? undefined : 'Add divisions in Settings › Areas first'} />
          <NumberField
            label="Allotted 1 kW Sites (D0 BOM mix)"
            min={0}
            value={form.capacityMix?.['1'] || 0}
            onChange={(v) => setMix('1', v)}
            hint="Used by Material Planning from D0 before list import"
          />
          <NumberField
            label="Allotted 2 kW Sites (D0 BOM mix)"
            min={0}
            value={form.capacityMix?.['2'] || 0}
            onChange={(v) => setMix('2', v)}
            hint="Used by Material Planning from D0 before list import"
          />
          <FileField label="Allotment letter" value={form.allotmentLetter} onChange={(f) => set('allotmentLetter', f)} />
          <TextArea label="Remarks" span2 value={form.remarks} onChange={(v) => set('remarks', v)} />
        </div>
      </FormSection>
      <FormSection title="Collector consent (needed before 1 kW sites are dispatched)">
        <div className="form-grid">
          <TextField label="Consent letter no." value={form.collectorConsent?.letterNo || ''} onChange={(v) => setConsent({ letterNo: v })} error={errors.consent} />
          <DateField label="Consent letter date" max={indiaToday()} value={form.collectorConsent?.date || ''} onChange={(v) => setConsent({ date: v })} />
          <FileField label="Consent letter" value={form.collectorConsent?.file} onChange={(f) => setConsent({ file: f })} />
        </div>
      </FormSection>
    </Modal>
  )
}
