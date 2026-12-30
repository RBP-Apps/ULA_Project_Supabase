'use client'

import React, { useState } from 'react'
import { Plus, Save, Trash2, Pencil, Search, ShoppingCart, Send, ClipboardCheck, PackageCheck, XCircle, Eye } from 'lucide-react'
import {
  Modal,
  FormSection,
  TextField,
  NumberField,
  DateField,
  SelectField,
  TextArea,
  FileField,
  EmptyBlock,
  Chip,
  GateBox,
  NoteBanner,
  usePaged,
  Pager,
  confirmAction,
  toast,
  FileChip,
  SerialBadge,
  RegDateCell,
  RegDateRangeFilter,
  matchesRegDate,
} from '../ui'
import { useLots, usePurchaseOrders, useItems, useWarehouses, useContractSerial } from '@/lib/ula/data'
import { getById, upsertAsync, upsertManyAsync, removeAsync, newId, nextNumber } from '@/lib/ula/storage'
import { today, indiaToday, fmtDate, fmtInr, daysBetween, downloadCsv } from '@/lib/ula/workflow'
import type { PurchaseOrder, StockMove } from '@/lib/ula/types'
import { calledInspectionDate, firstError, grnDateError, linesError, purchaseErrors, wholeQtyError } from '@/lib/ula/rules'
import { isOpenPo } from './stock'
import { DynamicSelect } from '../DynamicSelect'

const STATUSES: PurchaseOrder['status'][] = ['Requested', 'PO Raised', 'Inspection Called', 'Inspected', 'Received', 'Cancelled']

const tone = (s: PurchaseOrder['status']) =>
  s === 'Received' ? 'good' : s === 'Cancelled' ? undefined : s === 'Inspected' ? 'info' : s === 'Requested' ? 'warn' : 'info'

export const poValue = (p: PurchaseOrder) => p.lines.reduce((a, l) => a + l.qty * l.rate, 0)

export function PurchaseOrdersTab() {
  const pos = usePurchaseOrders()
  const lots = useLots()
  const cSerial = useContractSerial()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [lotF, setLotF] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [edit, setEdit] = useState<PurchaseOrder | null>(null)
  const [inspect, setInspect] = useState<{ po: PurchaseOrder; mode: 'call' | 'result' } | null>(null)
  const [grn, setGrn] = useState<PurchaseOrder | null>(null)
  const [view, setView] = useState<PurchaseOrder | null>(null)
  const [busy, setBusy] = useState(false)
  const t = today()

  const blank = (): PurchaseOrder => ({ id: '', poNo: '', lotId: '', vendor: '', lines: [], raisedAt: '', expectedDate: '', status: 'Requested', remarks: '' })

  const filtered = pos
    .filter((p) => {
      const s = q.toLowerCase()
      return (
        (!s || [cSerial.forLot(p.lotId), p.serialNo, p.id, p.poNo, p.vendor, p.remarks, ...p.lines.map((l) => l.itemCode)].some((x) => x?.toLowerCase().includes(s))) &&
        (!status || (status === 'At risk' ? atRisk(p, t) : p.status === status)) &&
        (!lotF || (lotF === 'general' ? !p.lotId : p.lotId === lotF)) &&
        matchesRegDate(p.createdAt || p.raisedAt, fromDate, toDate)
      )
    })
    .sort((a, b) => (b.createdAt || b.raisedAt || '').localeCompare(a.createdAt || a.raisedAt || ''))
  const paged = usePaged(filtered, 20)

  const raisePo = async (p: PurchaseOrder) => {
    if (busy) return
    const miss: string[] = []
    if (!p.vendor.trim()) miss.push('vendor')
    if (!p.expectedDate) miss.push('expected delivery date')
    if (p.lines.some((l) => !(l.rate > 0))) miss.push('rate on every line')
    if (miss.length) return toast(`Edit the request first: ${miss.join(', ')} required to raise a PO.`, 'error')
    const invalid = firstError(purchaseErrors({ ...p, status: 'PO Raised' }, p))
    if (invalid) return toast(`Edit the request first: ${invalid}.`, 'error')
    const poNo = nextNumber(pos.filter((x) => x.poNo.startsWith('PO-')).map((x) => x.poNo), 'PO')
    const prNo = p.poNo
    setBusy(true)
    const ok = await upsertAsync<PurchaseOrder>('purchaseOrders', { ...p, poNo, status: 'PO Raised', raisedAt: today(), remarks: [p.remarks, prNo ? `From ${prNo}` : ''].filter(Boolean).join(' · ') })
    setBusy(false)
    if (!ok) return
    toast(`${poNo} raised on ${p.vendor}`, 'success')
  }

  const cancel = async (p: PurchaseOrder) => {
    if (!confirmAction(`Cancel ${p.poNo}?`)) return
    if (!(await upsertAsync<PurchaseOrder>('purchaseOrders', { ...p, status: 'Cancelled' }))) return
    toast(`${p.poNo} cancelled`, 'success')
  }
  const del = async (p: PurchaseOrder) => {
    if (!confirmAction(`Delete request ${p.poNo}?`)) return
    if (!(await removeAsync('purchaseOrders', p.id))) return
    toast(`${p.poNo} deleted`, 'success')
  }

  return (
    <section className="card table-card">
      <div className="toolbar-row">
        <div className="search-box table-search grow">
          <Search className="w-4 h-4 text-slate-400" />
          <input placeholder="Search PO / PR no., vendor, item…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="row">
          <select className="filter-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
            <option>At risk</option>
          </select>
          <select className="filter-select" value={lotF} onChange={(e) => setLotF(e.target.value)} aria-label="Lot">
            <option value="">All lots</option>
            <option value="general">General stock</option>
            {lots.map((l) => (
              <option key={l.id} value={l.id}>
                {l.lotNo}
              </option>
            ))}
          </select>
          <RegDateRangeFilter fromDate={fromDate} toDate={toDate} onFrom={setFromDate} onTo={setToDate} onClear={() => { setFromDate(''); setToDate('') }} />
          <button
            type="button"
            className="outline-btn"
            disabled={!filtered.length}
            onClick={() =>
              downloadCsv('purchase-orders.csv', [
                ['No.', 'Vendor', 'Lot', 'Status', 'Expected', 'Value', 'Lines'],
                ...filtered.map((p) => [p.poNo, p.vendor, lots.find((l) => l.id === p.lotId)?.lotNo || 'General', p.status, p.expectedDate, Math.round(poValue(p)), p.lines.map((l) => `${l.itemCode}x${l.qty}`).join(' ')]),
              ])
            }
          >
            Export
          </button>
          <button type="button" className="primary-btn" onClick={() => setEdit(blank())}>
            <Plus className="w-4 h-4" /> New request
          </button>
        </div>
      </div>
      {pos.length === 0 ? (
        <EmptyBlock icon={ShoppingCart} title="No purchase requests or orders" text="Raise a request from a lot's shortfall in the Lot BOM tab, or create one here." />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Serial No.</th>
                  <th>Register Date</th>
                  <th>PO / PR No.</th>
                  <th>Vendor</th>
                  <th>Remarks</th>
                  <th>Lot</th>
                  <th>Lines</th>
                  <th>Value</th>
                  <th>Expected Date</th>
                  <th>Delivery SLA</th>
                  <th>Inspection Date</th>
                  <th>Inspection Result</th>
                  <th>Status</th>
                  <th className="text-right sticky-action-header">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.slice.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Serial No."><SerialBadge value={cSerial.forLot(p.lotId) || p.serialNo} fallback={p.id} /></td>
                    <td data-label="Register Date"><RegDateCell value={p.createdAt || p.raisedAt} /></td>
                    <td data-label="PO / PR No."><strong>{p.poNo}</strong></td>
                    <td data-label="Vendor">{p.vendor || '—'}</td>
                    <td data-label="Remarks" style={{ maxWidth: 220, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{p.remarks || '—'}</td>
                    <td data-label="Lot">{lots.find((l) => l.id === p.lotId)?.lotNo || 'General stock'}</td>
                    <td data-label="Lines" style={{ maxWidth: 240, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{p.lines.map((l) => `${l.itemCode} × ${l.qty}`).join(', ') || '—'}</td>
                    <td data-label="Value" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtInr(poValue(p))}</td>
                    <td data-label="Expected Date">{fmtDate(p.expectedDate)}</td>
                    <td data-label="Delivery SLA">{atRisk(p, t) ? <Chip tone="bad">At risk · {daysBetween(p.expectedDate, t)}d late</Chip> : '—'}</td>
                    <td data-label="Inspection Date">{p.inspection?.date ? fmtDate(p.inspection.date) : '—'}</td>
                    <td data-label="Inspection Result">
                      {p.inspection?.result ? (
                        <Chip tone={p.inspection.result === 'Cleared' ? 'good' : 'bad'}>{p.inspection.result}</Chip>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td data-label="Status">
                      <Chip tone={tone(p.status)}>{p.status}</Chip>
                    </td>
                    <td data-label="Actions" className="text-right sticky-action-cell">
                      <div className="row-actions">
                        <button type="button" className="action-icon-btn" title="View" onClick={() => setView(p)}>
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {(p.status === 'Requested' || p.status === 'PO Raised') && (
                          <button type="button" className="action-icon-btn" title="Edit" onClick={() => setEdit(p)}>
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {p.status === 'Requested' && (
                          <button type="button" className="outline-btn btn-sm" disabled={busy} onClick={() => void raisePo(p)}>
                            <Send className="w-3 h-3" /> Raise PO
                          </button>
                        )}
                        {p.status === 'PO Raised' && (
                          <button type="button" className="outline-btn btn-sm" onClick={() => setInspect({ po: p, mode: 'call' })}>
                            <ClipboardCheck className="w-3 h-3" /> Call inspection
                          </button>
                        )}
                        {p.status === 'Inspection Called' && (
                          <button type="button" className="action-icon-btn" title="Change inspection call" onClick={() => setInspect({ po: p, mode: 'call' })}>
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {p.status === 'Inspection Called' && (
                          <button type="button" className="outline-btn btn-sm" onClick={() => setInspect({ po: p, mode: 'result' })}>
                            <ClipboardCheck className="w-3 h-3" /> Record result
                          </button>
                        )}
                        {p.status === 'Inspected' && (
                          <button type="button" className="primary-btn btn-sm" onClick={() => setGrn(p)}>
                            <PackageCheck className="w-3 h-3" /> GRN
                          </button>
                        )}
                        {isOpenPo(p) && p.status !== 'Requested' && (
                          <button type="button" className="action-icon-btn danger" title="Cancel" onClick={() => void cancel(p)}>
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {p.status === 'Requested' && (
                          <button type="button" className="action-icon-btn danger" title="Delete request" onClick={() => void del(p)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <EmptyBlock title="No records match" />}
          </div>
          <Pager {...paged} />
        </>
      )}
      {edit && <PoFormModal initial={edit} onClose={() => setEdit(null)} />}
      {inspect && <InspectionModal po={inspect.po} mode={inspect.mode} onClose={() => setInspect(null)} />}
      {grn && <GrnModal po={grn} onClose={() => setGrn(null)} />}
      {view && <PoViewModal po={view} onClose={() => setView(null)} />}
    </section>
  )
}

function atRisk(p: PurchaseOrder, t: string) {
  return isOpenPo(p) && p.status !== 'Requested' && !!p.expectedDate && p.expectedDate < t
}

export function PoFormModal({ initial, onClose }: { initial: PurchaseOrder; onClose: () => void }) {
  const lots = useLots()
  const items = useItems()
  const [p, setP] = useState<PurchaseOrder>(initial)
  const raised = p.status !== 'Requested'
  const [saving, setSaving] = useState(false)
  const [tried, setTried] = useState(false)
  const problem = purchaseErrors(p, initial.id ? initial : undefined).expectedDate
  const dateError = p.expectedDate || tried ? problem : undefined

  const save = async () => {
    if (saving) return
    setTried(true)
    if (problem) return toast(problem, 'error')
    const lines = p.lines.filter((l) => l.itemCode)
    if (!lines.length) return toast('Add at least one item line', 'error')
    if (lines.some((l) => !(l.qty > 0))) return toast('Every line needs a quantity greater than 0', 'error')
    if (new Set(lines.map((l) => l.itemCode)).size !== lines.length) return toast('Each item can appear once', 'error')
    const badLine = linesError(lines, initial.id ? initial.lines : undefined, items)
    if (badLine) return toast(badLine, 'error')
    if (lines.some((l) => l.rate < 0)) return toast('Rate cannot be negative', 'error')
    if (raised && (!p.vendor.trim() || !p.expectedDate || lines.some((l) => !(l.rate > 0)))) return toast('A raised PO needs vendor, expected date and rates', 'error')
    const saved: PurchaseOrder = {
      ...p,
      lines,
      id: p.id || newId('PO'),
      raisedAt: p.raisedAt || today(),
      createdAt: p.createdAt || new Date().toISOString(),
    }
    // The form stays open with everything typed until the database confirms the save.
    setSaving(true)
    const ok = await upsertAsync('purchaseOrders', saved)
    setSaving(false)
    if (!ok) return
    // A new request gets its number from the database
    toast(`${getById<PurchaseOrder>('purchaseOrders', saved.id)?.poNo || 'Purchase request'} saved`, 'success')
    onClose()
  }

  return (
    <Modal
      eyebrow={raised ? 'Purchase order' : 'Purchase request'}
      title={p.poNo || 'New purchase request'}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={saving}>
            <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      {items.length === 0 && <NoteBanner>No items in the item master. Add items in Settings → Items &amp; BOM.</NoteBanner>}
      <div className="form-grid">
        <TextField label="Vendor" required={raised} value={p.vendor} onChange={(v) => setP({ ...p, vendor: v })} hint="Required to raise the PO" />
        <SelectField label="For lot" value={p.lotId} onChange={(v) => setP({ ...p, lotId: v })} placeholder="General stock" options={lots.map((l) => ({ value: l.id, label: `${l.lotNo} · ${l.district}` }))} />
        <DateField label="Expected delivery" required error={dateError} value={p.expectedDate} onChange={(v) => setP({ ...p, expectedDate: v })} />
        <TextArea label="Remarks" value={p.remarks} onChange={(v) => setP({ ...p, remarks: v })} rows={2} />
      </div>
      <FormSection title="Lines" aside={<button type="button" className="outline-btn btn-sm" onClick={() => setP({ ...p, lines: [...p.lines, { itemCode: '', qty: 1, rate: 0 }] })}><Plus className="w-3 h-3" /> Add line</button>}>
        {p.lines.length === 0 && <span className="muted" style={{ fontSize: 11 }}>No lines yet.</span>}
        <div className="stack" style={{ gap: 8 }}>
          {p.lines.map((l, i) => (
            <div key={i} className="form-grid" style={{ gridTemplateColumns: '2fr 1fr 1fr auto', alignItems: 'end' }}>
              <SelectField label="Item" value={l.itemCode} onChange={(v) => setP({ ...p, lines: p.lines.map((x, j) => (j === i ? { ...x, itemCode: v } : x)) })} options={items.map((it) => ({ value: it.code, label: `${it.code} — ${it.name}` }))} />
              <NumberField label="Qty" min={0} value={l.qty} onChange={(v) => setP({ ...p, lines: p.lines.map((x, j) => (j === i ? { ...x, qty: v } : x)) })} />
              <NumberField label="Rate (₹)" min={0} value={l.rate} onChange={(v) => setP({ ...p, lines: p.lines.map((x, j) => (j === i ? { ...x, rate: v } : x)) })} />
              <button type="button" className="action-icon-btn danger" title="Remove line" onClick={() => setP({ ...p, lines: p.lines.filter((_, j) => j !== i) })}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
        <p style={{ fontSize: 11, marginTop: 10 }}>
          Total: <strong>{fmtInr(poValue(p))}</strong> (excl. GST)
        </p>
      </FormSection>
    </Modal>
  )
}

function InspectionModal({ po, mode, onClose }: { po: PurchaseOrder; mode: 'call' | 'result'; onClose: () => void }) {
  const [calledAt, setCalledAt] = useState(po.inspection?.calledAt || indiaToday())
  const called = calledInspectionDate(po.inspection)
  const [date, setDate] = useState(called)
  const [result, setResult] = useState<'' | 'Cleared' | 'Failed'>('')
  const [remarks, setRemarks] = useState(po.inspection?.remarks || '')
  const notice = calledAt && date ? daysBetween(calledAt, date) : 0
  const [saving, setSaving] = useState(false)
  const next: PurchaseOrder =
    mode === 'call'
      ? { ...po, status: 'Inspection Called', inspection: { calledAt, calledDate: date, date, result: '', remarks } }
      : { ...po, status: result === 'Failed' ? 'Inspection Called' : 'Inspected', inspection: { calledAt: po.inspection?.calledAt || calledAt, calledDate: called, date, result: result || 'Cleared', remarks } }
  const errors = date ? purchaseErrors(next, po) : {}
  const dateError = errors.inspectionDate

  const persist = async (message: string) => {
    if (saving) return
    const invalid = errors.noticeDate || dateError
    if (invalid) return toast(invalid, 'error')
    setSaving(true)
    const ok = await upsertAsync('purchaseOrders', next)
    setSaving(false)
    if (!ok) return
    toast(message, 'success')
    onClose()
  }

  const save = async () => {
    if (mode === 'call') {
      if (!calledAt || !date) return toast('Call date and inspection date are required', 'error')
      if (date < calledAt) return toast('Inspection date cannot be before the call date', 'error')
      await persist(`Inspection called for ${po.poNo} on ${fmtDate(date)}`)
    } else {
      if (!result) return toast('Select the inspection result', 'error')
      if (!date) return toast('Inspection date is required', 'error')
      if (result === 'Failed' && !remarks.trim()) return toast('Give the reason for failure', 'error')
      await persist(result === 'Cleared' ? `${po.poNo} cleared — ready for GRN` : `${po.poNo} failed inspection; re-inspection needed`)
    }
  }

  return (
    <Modal
      size="narrow"
      eyebrow={po.poNo}
      title={mode === 'call' ? (called ? 'Change inspection call' : 'Call pre-dispatch inspection') : 'Record inspection result'}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={saving}>
            <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      {mode === 'call' && <NoteBanner>Sec-5 cl. 12.11: inspection notice to CSPDCL 15 days ahead; the whole lot is inspected at one time.</NoteBanner>}
      <div className="form-grid">
        {mode === 'call' && <DateField label="Call / notice date" required error={errors.noticeDate} value={calledAt} onChange={setCalledAt} />}
        <DateField label={mode === 'call' ? 'Inspection date' : 'Actual inspection date'} required value={date} onChange={setDate} hint={mode === 'result' ? `Called for ${fmtDate(called)}` : date ? `${notice} day(s) notice` : undefined} error={dateError} />
        {mode === 'result' && (
          <DynamicSelect category="inspection_result" label="Result" required value={result} onChange={(v) => setResult(v as typeof result)} />
        )}
        <TextArea label="Remarks" span2 value={remarks} onChange={setRemarks} rows={2} />
      </div>
    </Modal>
  )
}

function GrnModal({ po, onClose }: { po: PurchaseOrder; onClose: () => void }) {
  const pos = usePurchaseOrders()
  const items = useItems()
  const whs = useWarehouses()
  const hasModules = po.lines.some((l) => items.find((i) => i.code === l.itemCode)?.category === 'Module')
  const [g, setG] = useState<NonNullable<PurchaseOrder['grn']>>({
    // If the stock of an earlier GRN was deleted, its number and certificates are used again
    ...(po.grn || {}),
    grnNo: po.grn?.grnNo || nextNumber(pos.map((p) => p.grn?.grnNo || ''), 'GRN'),
    date: indiaToday(),
    warehouseId: whs.length === 1 ? whs[0].id : '',
    received: po.lines.map((l) => ({ itemCode: l.itemCode, qty: l.qty })),
    almmModel: po.grn?.almmModel || '',
    remarks: po.grn?.remarks || '',
  })

  const missing: string[] = []
  if (!g.grnNo.trim()) missing.push('GRN number')
  if (!g.date) missing.push('GRN date')
  const dateError = g.date ? grnDateError(po.inspection, g.date) : null
  if (dateError) missing.push(dateError)
  if (!g.warehouseId) missing.push('Receiving warehouse')
  g.received.forEach((r) => {
    const ordered = po.lines.find((l) => l.itemCode === r.itemCode)?.qty || 0
    if (r.qty < 0 || r.qty > ordered) missing.push(`${r.itemCode}: received must be 0–${ordered}`)
    const bad = wholeQtyError(r.qty, items.find((i) => i.code === r.itemCode))
    if (bad) missing.push(bad)
  })
  if (!g.received.some((r) => r.qty > 0)) missing.push('At least one received quantity')
  if (hasModules) {
    if (!g.almmModel.trim()) missing.push('ALMM model (modules)')
    if (!g.dcrCertificate) missing.push('DCR certificate (modules)')
    if (!g.cellInvoice) missing.push('Cell GST invoice (modules)')
  }

  const [posting, setPosting] = useState(false)

  const save = async () => {
    if (posting) return
    if (missing.length) return toast('Complete the GRN first', 'error')
    // A PO takes one GRN. A short receipt short-closes the PO; the balance is recorded and
    // reappears as shortfall in the lot BOM so it can be re-ordered.
    const short = po.lines
      .map((l) => ({ itemCode: l.itemCode, qty: l.qty - (g.received.find((r) => r.itemCode === l.itemCode)?.qty || 0) }))
      .filter((s) => s.qty > 0)
    const shortText = short.map((s) => `${s.itemCode} × ${s.qty}`).join(', ')
    if (short.length && !confirmAction(`Short receipt: ${shortText} not received.\n\nPosting this GRN short-closes ${po.poNo}; the balance will show again as shortfall in the lot BOM for re-ordering. Continue?`)) return
    const moves: StockMove[] = g.received
      .filter((r) => r.qty > 0)
      .map((r) => ({ id: `SM-GRN-${po.id}-${r.itemCode}`, date: g.date, itemCode: r.itemCode, warehouseId: g.warehouseId, qty: r.qty, refType: 'GRN', refId: po.id, remarks: `${g.grnNo} against ${po.poNo}` }))
    const remarks = short.length ? `${po.remarks ? po.remarks + ' · ' : ''}Short-closed at GRN ${g.grnNo}: ${shortText} not received` : po.remarks
    // Stock first, then the PO. The stock ids are fixed per PO and item, so posting again after a
    // failed second step replaces the same rows instead of adding the stock twice.
    setPosting(true)
    const ok = (await upsertManyAsync('stockMoves', moves)) && (await upsertAsync<PurchaseOrder>('purchaseOrders', { ...po, status: 'Received', grn: g, remarks }))
    setPosting(false)
    if (!ok) return
    toast(`${g.grnNo} posted — ${moves.length} item(s) added to stock${short.length ? ' (PO short-closed)' : ''}`, 'success')
    onClose()
  }

  return (
    <Modal
      eyebrow={po.poNo}
      title="Goods receipt (GRN)"
      onClose={onClose}
      onSubmit={() => void save()}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={missing.length > 0 || posting}>
            <PackageCheck className="w-4 h-4" /> {posting ? 'Posting…' : 'Post GRN'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <TextField label="GRN no." required value={g.grnNo} onChange={(v) => setG({ ...g, grnNo: v })} />
        <DateField label="GRN date" required error={dateError || undefined} value={g.date} onChange={(v) => setG({ ...g, date: v })} />
        <SelectField label="Receiving warehouse" required value={g.warehouseId} onChange={(v) => setG({ ...g, warehouseId: v })} options={whs.map((w) => ({ value: w.id, label: `${w.name} (${w.kind})` }))} hint={whs.length ? undefined : 'Add warehouses in Settings'} />
        <TextField label="ALMM model" required={hasModules} value={g.almmModel} onChange={(v) => setG({ ...g, almmModel: v })} />
      </div>
      <FormSection title="Received quantities">
        <div className="stack" style={{ gap: 8 }}>
          {g.received.map((r, i) => (
            <div key={r.itemCode} className="form-grid" style={{ alignItems: 'end' }}>
              <div className="kv">
                <span>{r.itemCode}</span>
                <strong>Ordered {po.lines.find((l) => l.itemCode === r.itemCode)?.qty}</strong>
              </div>
              <NumberField label="Received qty" min={0} value={r.qty} onChange={(v) => setG({ ...g, received: g.received.map((x, j) => (j === i ? { ...x, qty: v } : x)) })} />
            </div>
          ))}
        </div>
      </FormSection>
      <FormSection title="DCR and ALMM papers">
        <div className="form-grid">
          <FileField label="DCR certificate" required={hasModules} value={g.dcrCertificate} onChange={(f) => setG({ ...g, dcrCertificate: f })} />
          <FileField label="Cell GST invoice" required={hasModules} value={g.cellInvoice} onChange={(f) => setG({ ...g, cellInvoice: f })} />
          <TextArea label="Remarks" span2 value={g.remarks} onChange={(v) => setG({ ...g, remarks: v })} rows={2} />
        </div>
      </FormSection>
      <GateBox missing={missing} okText="Ready to post" />
    </Modal>
  )
}

function PoViewModal({ po, onClose }: { po: PurchaseOrder; onClose: () => void }) {
  const lots = useLots()
  const whs = useWarehouses()
  return (
    <Modal size="narrow" eyebrow={po.status} title={po.poNo} onClose={onClose}>
      <div className="kv-grid">
        {(
          [
            ['Vendor', po.vendor],
            ['Lot', lots.find((l) => l.id === po.lotId)?.lotNo || 'General stock'],
            ['Raised', fmtDate(po.raisedAt)],
            ['Expected', fmtDate(po.expectedDate)],
            ['Value', fmtInr(poValue(po))],
            ['Inspection called for', po.inspection?.calledDate ? fmtDate(po.inspection.calledDate) : '—'],
            ['Inspection', po.inspection ? `${fmtDate(po.inspection.date)} ${po.inspection.result}` : '—'],
            ['GRN', po.grn ? `${po.grn.grnNo} · ${fmtDate(po.grn.date)}` : '—'],
            ['Warehouse', po.grn ? whs.find((w) => w.id === po.grn?.warehouseId)?.name : '—'],
            ['ALMM model', po.grn?.almmModel],
            ['Remarks', po.remarks],
          ] as [string, string | undefined][]
        ).map(([k, v]) => (
          <div className="kv" key={k}>
            <span>{k}</span>
            <strong>{v || '—'}</strong>
          </div>
        ))}
      </div>
      <div className="table-wrap card">
        <table style={{ minWidth: 0 }}>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Rate</th>
              <th>Received</th>
            </tr>
          </thead>
          <tbody>
            {po.lines.map((l) => (
              <tr key={l.itemCode}>
                <td>{l.itemCode}</td>
                <td>{l.qty}</td>
                <td>{fmtInr(l.rate)}</td>
                <td>{po.grn?.received.find((r) => r.itemCode === l.itemCode)?.qty ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(po.grn?.dcrCertificate || po.grn?.cellInvoice) && (
        <div className="row">
          {po.grn?.dcrCertificate && <FileChip file={po.grn.dcrCertificate} />}
          {po.grn?.cellInvoice && <FileChip file={po.grn.cellInvoice} />}
        </div>
      )}
    </Modal>
  )
}
