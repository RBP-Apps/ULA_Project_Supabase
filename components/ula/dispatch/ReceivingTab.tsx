'use client'

import React, { useMemo, useState } from 'react'
import { PackageCheck, Plus, Save, Trash2 } from 'lucide-react'
import { Modal, TextField, NumberField, SelectField, CheckField, PhotoList, EmptyBlock, Chip, NoteBanner, usePaged, Pager, toast, useUserName, SerialBadge, RegDateCell } from '../ui'
import { useBomTemplates, useDispatches, useItems, useLots, useBeneficiaries, useIps, useContractSerial } from '@/lib/ula/data'
import { patchAsync, upsertManyAsync } from '@/lib/ula/storage'
import { fmtDateTime, hoursSince, nowIso, useSettings } from '@/lib/ula/workflow'
import { receiptError, receiptText, type ReceiptLine } from '@/lib/ula/rules'
import type { Beneficiary, Dispatch, FileRef } from '@/lib/ula/types'
import { bomForSites } from '../material/stock'

export function ReceivingTab() {
  const dispatches = useDispatches()
  const lots = useLots()
  const bens = useBeneficiaries()
  const ips = useIps()
  const settings = useSettings()
  const cSerial = useContractSerial()
  const [show, setShow] = useState<'transit' | 'received'>('transit')
  const [open, setOpen] = useState<Dispatch | null>(null)

  const list = dispatches
    .filter((d) => (show === 'transit' ? d.status === 'Dispatched' : d.status === 'Received'))
    .sort((a, b) => (b.createdAt || b.dispatchedAt || b.plannedDate || '').localeCompare(a.createdAt || a.dispatchedAt || a.plannedDate || '') || (b.id || '').localeCompare(a.id || ''))
  const paged = usePaged(list, 20)

  return (
    <section className="card table-card">
      <div className="toolbar-row">
        <strong style={{ fontSize: 13 }}>Material receipt by IP / district store</strong>
        <select className="filter-select" value={show} onChange={(e) => setShow(e.target.value as typeof show)} aria-label="Show">
          <option value="transit">In transit</option>
          <option value="received">Fully received</option>
        </select>
      </div>
      {list.length === 0 ? (
        <EmptyBlock icon={PackageCheck} title={show === 'transit' ? 'No vehicles in transit' : 'No completed receipts'} />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Serial No.</th>
                  <th>Register Date</th>
                  <th>Vehicle No.</th>
                  <th>Plan No.</th>
                  <th>Challan No.</th>
                  <th>Lot</th>
                  <th>IP</th>
                  <th>Dispatched At</th>
                  <th>Receipt SLA</th>
                  <th>Received Sites</th>
                  <th>Total Sites</th>
                  <th>Issues</th>
                  <th>Status</th>
                  <th>Received At</th>
                  <th className="text-right sticky-action-header">Action</th>
                </tr>
              </thead>
              <tbody>
                {paged.slice.map((d) => {
                  const sites = d.beneficiaryIds.map((id) => bens.find((b) => b.id === id)).filter(Boolean) as Beneficiary[]
                  const rec = sites.filter((b) => b.received)
                  const issues = rec.filter((b) => b.received?.shortage || b.received?.damage).length
                  const hrs = d.dispatchedAt ? hoursSince(d.dispatchedAt) : 0
                  const late = d.status === 'Dispatched' && hrs > settings.sla.vehicleReceiveHours
                  return (
                    <tr key={d.id}>
                      <td data-label="Serial No."><SerialBadge value={cSerial.forLot(d.lotId) || d.serialNo} fallback={d.id} /></td>
                      <td data-label="Register Date"><RegDateCell value={d.createdAt || d.plannedDate} /></td>
                      <td data-label="Vehicle No." className="strong-cell">{d.vehicleNo || '—'}</td>
                      <td data-label="Plan No.">{d.dispatchNo || '—'}</td>
                      <td data-label="Challan No.">{d.challanNo || '—'}</td>
                      <td data-label="Lot">{lots.find((l) => l.id === d.lotId)?.lotNo || '—'}</td>
                      <td data-label="IP">{ips.find((i) => i.id === d.ipId)?.name || '—'}</td>
                      <td data-label="Dispatched At">{fmtDateTime(d.dispatchedAt)}</td>
                      <td data-label="Receipt SLA">{late ? <Chip tone="bad">Not received in {Math.floor(hrs)} h</Chip> : '—'}</td>
                      <td data-label="Received Sites" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{rec.length}</td>
                      <td data-label="Total Sites" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{sites.length}</td>
                      <td data-label="Issues">{issues ? <Chip tone="warn">{issues} with shortage / damage</Chip> : '—'}</td>
                      <td data-label="Status">
                        <Chip tone={d.status === 'Received' ? 'good' : 'info'}>{d.status === 'Received' ? 'Received' : 'In transit'}</Chip>
                      </td>
                      <td data-label="Received At">{d.receivedAt ? fmtDateTime(d.receivedAt) : '—'}</td>
                      <td data-label="Action" className="text-right sticky-action-cell">
                        <button type="button" className={d.status === 'Dispatched' ? 'primary-btn btn-sm' : 'outline-btn btn-sm'} onClick={() => setOpen(d)}>
                          {d.status === 'Dispatched' ? 'Acknowledge receipt' : 'View'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pager {...paged} />
        </>
      )}
      {open && <ReceiveModal dispatch={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

interface Draft {
  ack: boolean
  lines: ReceiptLine[]
  photos: FileRef[]
}

function ReceiveModal({ dispatch, onClose }: { dispatch: Dispatch; onClose: () => void }) {
  const bens = useBeneficiaries()
  const user = useUserName()
  const boms = useBomTemplates()
  const items = useItems()
  const sites = useMemo(() => dispatch.beneficiaryIds.map((id) => bens.find((b) => b.id === id)).filter(Boolean) as Beneficiary[], [dispatch.beneficiaryIds, bens])
  const pending = sites.filter((b) => !b.received)
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => Object.fromEntries(pending.map((b) => [b.id, { ack: false, lines: [], photos: [] }])))
  const set = (id: string, p: Partial<Draft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...p } }))

  const sentTo = (b: Beneficiary) => bomForSites([b], boms).lines
  const setLine = (id: string, n: number, p: Partial<ReceiptLine>) => set(id, { lines: drafts[id].lines.map((l, i) => (i === n ? { ...l, ...p } : l)) })
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (saving) return
    const chosen = pending.filter((b) => drafts[b.id]?.ack)
    if (!chosen.length) return toast('Tick at least one site to acknowledge', 'error')
    for (const b of pending) {
      const d = drafts[b.id]
      if (!d.ack && d.lines.length) return toast(`${b.appNo}: tick "Material received" to save its shortage or damage`, 'error')
      const bad = d.ack && receiptError(d, sentTo(b))
      if (bad) return toast(`${b.appNo}: ${bad}`, 'error')
    }
    const at = nowIso()
    const allDone = pending.length === chosen.length
    setSaving(true)
    try {
      // The vehicle is marked received only after every site receipt is saved: the server checks them
      const records = chosen.map((b) => {
        const d = drafts[b.id]
        return { ...b, updatedAt: at, received: { at, by: user, shortage: receiptText(d.lines, 'Shortage'), damage: receiptText(d.lines, 'Damage'), lines: d.lines, photos: d.photos } }
      })
      if (!(await upsertManyAsync<Beneficiary>('beneficiaries', records))) return
      if (allDone && !(await patchAsync<Dispatch>('dispatches', dispatch.id, (x) => ({ ...x, status: 'Received', receivedAt: at })))) return
      toast(allDone ? `${dispatch.dispatchNo} fully received` : `${chosen.length} site(s) acknowledged`, 'success')
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      size="wide"
      eyebrow={`${dispatch.dispatchNo} · vehicle ${dispatch.vehicleNo}`}
      title="Material receipt"
      subtitle="Acknowledge each site's material. Log any shortage or damage with photos — they are deducted from the IP bill if attributable."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Close
          </button>
          {pending.length > 0 && (
            <button type="button" className="primary-btn" disabled={saving} onClick={() => void save()}>
              <Save className="w-4 h-4" /> Save receipt
            </button>
          )}
        </>
      }
    >
      {pending.length === 0 && <NoteBanner>All sites on this vehicle have been received.</NoteBanner>}
      <div className="stack">
        {sites.map((b) => {
          const d = drafts[b.id]
          return (
            <div key={b.id} className="card section-card">
              <div className="section-title">
                <div>
                  <h3>
                    {b.name} <small className="muted">· {b.appNo} · {b.sanctionedKw} kW</small>
                  </h3>
                  <p>
                    Modules: {b.moduleSerials.join(', ') || '—'} · Inverter: {b.inverterSerial || '—'}
                  </p>
                </div>
                {b.received ? <Chip tone={b.received.shortage || b.received.damage ? 'warn' : 'good'}>Received {fmtDateTime(b.received.at)}</Chip> : <Chip>Pending</Chip>}
              </div>
              {b.received ? (
                <div className="kv-grid">
                  <div className="kv">
                    <span>Received by</span>
                    <strong>{b.received.by}</strong>
                  </div>
                  <div className="kv">
                    <span>Shortage</span>
                    <strong>{b.received.shortage || 'None'}</strong>
                  </div>
                  <div className="kv">
                    <span>Damage</span>
                    <strong>{b.received.damage || 'None'}</strong>
                  </div>
                  {b.received.photos.length > 0 && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <PhotoList value={b.received.photos} onChange={() => undefined} disabled />
                    </div>
                  )}
                </div>
              ) : (
                d && (
                  <div className="stack">
                    <CheckField label="Material received at site / store" checked={d.ack} onChange={(c) => set(b.id, { ack: c })} />
                    {d.lines.map((l, n) => (
                      <div key={n} className="form-grid">
                        <SelectField label="Problem" required value={l.kind} options={['Shortage', 'Damage']} onChange={(x) => setLine(b.id, n, { kind: (x || 'Shortage') as ReceiptLine['kind'] })} />
                        <SelectField
                          label="Material"
                          required
                          value={l.itemCode}
                          options={(sentTo(b).length ? sentTo(b).map((x) => x.itemCode) : items.map((i) => i.code)).map((code) => ({ value: code, label: `${code} — ${items.find((i) => i.code === code)?.name || ''}` }))}
                          onChange={(x) => setLine(b.id, n, { itemCode: x })}
                        />
                        <NumberField label="Quantity" required min={0} value={l.qty} onChange={(x) => setLine(b.id, n, { qty: x })} hint={l.itemCode && sentTo(b).length ? `Sent: ${sentTo(b).find((x) => x.itemCode === l.itemCode)?.qty ?? 0}` : undefined} />
                        <TextField label="Note" value={l.note || ''} onChange={(x) => setLine(b.id, n, { note: x })} placeholder="e.g. glass cracked" />
                        <button type="button" className="outline-btn btn-sm" style={{ justifySelf: 'start', alignSelf: 'end' }} onClick={() => set(b.id, { lines: d.lines.filter((_, i) => i !== n) })}>
                          <Trash2 className="w-3 h-3" /> Remove
                        </button>
                      </div>
                    ))}
                    <button type="button" className="outline-btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => set(b.id, { ack: true, lines: [...d.lines, { kind: 'Shortage', itemCode: '', qty: 0 }] })}>
                      <Plus className="w-3 h-3" /> Report shortage or damage
                    </button>
                    {d.lines.length > 0 && <PhotoList min={1} value={d.photos} onChange={(p) => set(b.id, { photos: p })} />}
                  </div>
                )
              )}
            </div>
          )
        })}
      </div>
    </Modal>
  )
}
