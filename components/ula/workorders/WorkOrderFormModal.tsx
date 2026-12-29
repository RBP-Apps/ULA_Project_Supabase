'use client'

import React, { useMemo, useState } from 'react'
import { Save, ClipboardList } from 'lucide-react'
import { Modal, TextField, DateField, SelectField, SearchableSelectField, TextArea, FormSection, NoteBanner, Chip, confirmAction, reportSave, toast, useUserName } from '../ui'
import { useLots, useBeneficiaries, useIps, useWorkOrders, updateBeneficiariesAsync } from '@/lib/ula/data'
import { upsertAsync, newId, nextNumber, logActivity } from '@/lib/ula/storage'
import { summarizeLot, useSettings, stageOf, nowIso, fmtDate } from '@/lib/ula/workflow'
import { workOrderDueWarning } from '@/lib/ula/rules'
import type { WorkOrder, Beneficiary } from '@/lib/ula/types'

/** Create a work order (split a locked lot to an IP) or edit its sites while they are not dispatched. */
export function WorkOrderFormModal({ initial, onClose }: { initial?: WorkOrder; onClose: () => void }) {
  const lots = useLots()
  const bens = useBeneficiaries()
  const ips = useIps()
  const wos = useWorkOrders()
  const settings = useSettings()
  const user = useUserName()
  const lockedLots = useMemo(
    () =>
      lots
        .filter((l) => l.listLocked)
        .sort(
          (a, b) =>
            (b.createdAt || b.allotmentDate || '').localeCompare(a.createdAt || a.allotmentDate || '') ||
            (b.serialNo || b.id).localeCompare(a.serialNo || a.id)
        ),
    [lots]
  )

  const [wo, setWo] = useState<WorkOrder>(
    initial || {
      id: '',
      woNo: '',
      lotId: lockedLots.length === 1 ? lockedLots[0].id : '',
      ipId: '',
      beneficiaryIds: [],
      cluster: '',
      issuedAt: '',
      dueDate: lockedLots.length === 1 ? summarizeLot(lockedLots[0], bens, settings).dueDate : '',
      status: 'Issued',
      remarks: '',
    }
  )
  const [sub, setSub] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const lot = lots.find((l) => l.id === wo.lotId)
  const isEdit = !!initial
  const [dueReason, setDueReason] = useState('')
  const dueWarning = workOrderDueWarning(wo, initial, lot, settings)

  // Candidate sites: in this lot, not dropped, and either unassigned or already in this WO.
  const candidates = useMemo(
    () =>
      bens.filter(
        (b) => b.lotId === wo.lotId && stageOf(b) !== 'Dropped' && (!b.workOrderId || b.workOrderId === wo.id && !!wo.id)
      ),
    [bens, wo.lotId, wo.id]
  )
  const subs = useMemo(() => Array.from(new Set(candidates.map((b) => b.subDivision || b.division || '').filter(Boolean))).sort(), [candidates])
  const visible = candidates.filter((b) => !sub || (b.subDivision || b.division) === sub)
  const selected = new Set(wo.beneficiaryIds)
  const lockedIn = (b: Beneficiary) => !!b.dispatchId // dispatched sites cannot leave the WO

  const toggle = (b: Beneficiary, on: boolean) => {
    if (!on && lockedIn(b)) return toast(`${b.name} is already dispatched and cannot be removed`, 'error')
    setWo((w) => ({ ...w, beneficiaryIds: on ? [...w.beneficiaryIds, b.id] : w.beneficiaryIds.filter((x) => x !== b.id) }))
  }
  const allVisibleOn = visible.length > 0 && visible.every((b) => selected.has(b.id))
  const toggleAll = () => {
    if (allVisibleOn) {
      const keep = new Set(visible.filter(lockedIn).map((b) => b.id))
      const vis = new Set(visible.map((b) => b.id))
      setWo((w) => ({ ...w, beneficiaryIds: w.beneficiaryIds.filter((id) => !vis.has(id) || keep.has(id)) }))
    } else {
      setWo((w) => ({ ...w, beneficiaryIds: Array.from(new Set([...w.beneficiaryIds, ...visible.map((b) => b.id)])) }))
    }
  }

  const selKw = bens.filter((b) => selected.has(b.id)).reduce((a, b) => a + (b.sanctionedKw || 0), 0)
  const activeIps = ips.filter((i) => i.active || i.id === wo.ipId)

  const submit = async () => {
    if (saving) return
    const e: Record<string, string> = {}
    if (!wo.lotId) e.lotId = 'Select a locked lot'
    if (!wo.ipId) e.ipId = 'Select an installation partner'
    if (!wo.dueDate) e.dueDate = 'Due date is required'
    if (dueWarning && !dueReason.trim()) e.dueReason = 'Give a reason for the later due date'
    if (!wo.beneficiaryIds.length) e.sites = 'Select at least one site'
    setErrors(e)
    if (Object.keys(e).length) {
      if (e.sites) toast(e.sites, 'error')
      return
    }
    if (dueWarning && !confirmAction(`${dueWarning}\n\nSave this work order anyway?`)) return
    const saved: WorkOrder & { overrideReason?: string } = {
      ...wo,
      ...(dueWarning ? { overrideReason: dueReason.trim() } : {}),
      id: wo.id || newId('WO'),
      woNo: wo.woNo || nextNumber(wos.map((w) => w.woNo), 'WO'),
      issuedAt: wo.issuedAt || nowIso(),
      cluster: wo.cluster.trim(),
    }
    const before = new Set(initial?.beneficiaryIds || [])
    const removed = (initial?.beneficiaryIds || []).filter((id) => !selected.has(id))
    const added = saved.beneficiaryIds.filter((id) => !before.has(id))

    setSaving(true)
    try {
      // Must commit the work_orders row FIRST before linking beneficiaries (FK constraint).
      const woOk = await upsertAsync('workOrders', saved)
      if (!woOk) return

      // Only update beneficiaries whose workOrderId or ipId actually changed
      // (avoids touching already-linked/dispatched records unnecessarily).
      const toLink = saved.beneficiaryIds.filter((id) => {
        const ben = bens.find((x) => x.id === id)
        return ben && (ben.workOrderId !== saved.id || ben.ipId !== saved.ipId)
      })
      if (toLink.length) {
        const linkOk = await updateBeneficiariesAsync(
          toLink,
          (b) => ({ ...b, workOrderId: saved.id, ipId: saved.ipId }),
          user
        )
        // Exact database error popup is already shown by upsertManyAsync.
        if (!linkOk) return
      }

      if (removed.length) {
        const unlinkOk = await updateBeneficiariesAsync(
          removed,
          // Explicit null clears the FK columns in PostgreSQL (undefined would be omitted).
          (b) => ({ ...b, workOrderId: null as unknown as undefined, ipId: null as unknown as undefined }),
          user,
          `Removed from work order ${saved.woNo}`
        )
        if (!unlinkOk) return
      }

      const ipName = ips.find((i) => i.id === saved.ipId)?.name
      reportSave(true, isEdit ? `${saved.woNo} updated` : `${saved.woNo} issued to ${ipName}`)
      logActivity(
        user,
        'WorkOrder',
        saved.id,
        `${isEdit ? `Sites edited (+${added.length} / -${removed.length})` : `Issued with ${saved.beneficiaryIds.length} sites`}${dueWarning ? `. ${dueWarning} Reason: ${dueReason.trim()}` : ''}`
      )
      added.forEach((id) => logActivity(user, 'Beneficiary', id, `Assigned to work order ${saved.woNo}`))
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      size="wide"
      eyebrow="Work order"
      title={isEdit ? `Edit ${initial?.woNo}` : 'Issue work order to IP'}
      subtitle="Split a locked lot into IP work orders by district or cluster. The IP sees only the sites in its work order."
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <span className="muted" style={{ fontSize: 11, marginRight: 'auto' }}>
            {wo.beneficiaryIds.length} site(s) · {selKw} kW selected
          </span>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={saving}>
            <Save className="w-4 h-4" /> {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Issue work order'}
          </button>
        </>
      }
    >
      {lockedLots.length === 0 && <NoteBanner>No lot has a locked beneficiary list yet. Lock a lot&apos;s list in Lots &amp; Beneficiaries before issuing work orders.</NoteBanner>}
      {ips.filter((i) => i.active).length === 0 && <NoteBanner>No active installation partner. Onboard one in Settings → Installation Partners.</NoteBanner>}
      <FormSection title="Work order details" icon={ClipboardList}>
        <div className="form-grid">
          <SearchableSelectField
            label="Lot (locked lists only)"
            required
            disabled={isEdit}
            value={wo.lotId}
            error={errors.lotId}
            onChange={(v) => {
              const l = lots.find((x) => x.id === v)
              setWo((w) => ({ ...w, lotId: v, beneficiaryIds: [], dueDate: l ? summarizeLot(l, bens, settings).dueDate : '' }))
              setSub('')
            }}
            options={lockedLots.map((l) => ({ value: l.id, label: `${l.lotNo} · ${l.district}` }))}
            searchPlaceholder="Search lot no., district…"
          />
          <SelectField
            label="Installation partner"
            required
            disabled={isEdit && wo.status !== 'Issued'}
            value={wo.ipId}
            error={errors.ipId}
            onChange={(v) => setWo((w) => ({ ...w, ipId: v }))}
            options={activeIps.map((i) => ({ value: i.id, label: `${i.name}${i.districts.length ? ` (${i.districts.join(', ')})` : ''}` }))}
          />
          <TextField label="Cluster / route" value={wo.cluster} onChange={(v) => setWo((w) => ({ ...w, cluster: v }))} placeholder="e.g. Abhanpur cluster" />
          <DateField label="Due date" required value={wo.dueDate} error={dueWarning || errors.dueDate} onChange={(v) => setWo((w) => ({ ...w, dueDate: v }))} hint={lot ? `Lot due ${fmtDate(summarizeLot(lot, bens, settings).dueDate)}` : undefined} />
          {dueWarning && <TextArea label="Reason for the later due date" required span2 rows={2} value={dueReason} error={errors.dueReason} onChange={setDueReason} />}
          <TextArea label="Remarks" span2 value={wo.remarks} onChange={(v) => setWo((w) => ({ ...w, remarks: v }))} />
        </div>
      </FormSection>

      {lot && (
        <FormSection
          title={`Sites (${candidates.length} available)`}
          aside={
            <select className="filter-select" value={sub} onChange={(e) => setSub(e.target.value)} aria-label="Sub-division">
              <option value="">All sub-divisions / divisions</option>
              {subs.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          }
        >
          {candidates.length === 0 ? (
            <span className="muted" style={{ fontSize: 11 }}>Every site in this lot is already assigned to a work order.</span>
          ) : (
            <div className="table-wrap card">
              <table>
                <thead>
                  <tr>
                    <th>
                      <input type="checkbox" checked={allVisibleOn} onChange={toggleAll} aria-label="Select all visible" />
                    </th>
                    <th>Beneficiary Name</th>
                    <th>Application No.</th>
                    <th>Capacity (kW)</th>
                    <th>Sub-division</th>
                    <th>Stage</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((b) => (
                    <tr key={b.id}>
                      <td data-label="Select">
                        <input type="checkbox" checked={selected.has(b.id)} onChange={(e) => toggle(b, e.target.checked)} aria-label={`Select ${b.name}`} />
                      </td>
                      <td data-label="Beneficiary Name"><strong>{b.name}</strong></td>
                      <td data-label="Application No.">{b.appNo || '—'}</td>
                      <td data-label="Capacity (kW)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{b.sanctionedKw}</td>
                      <td data-label="Sub-division">{b.subDivision || b.division || '—'}</td>
                      <td data-label="Stage">{lockedIn(b) ? <Chip tone="info">Dispatched</Chip> : <small>{stageOf(b)}</small>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </FormSection>
      )}
    </Modal>
  )
}
