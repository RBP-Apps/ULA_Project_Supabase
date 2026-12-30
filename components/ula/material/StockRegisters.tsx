'use client'

// Stock registers (test report point 6): godown transfers, IP returns and physical counts.
// Every save goes through /api/stock, where the database checks the quantities and saves all or nothing.

import React, { useMemo, useState } from 'react'
import { ArrowLeftRight, CheckCircle2, ClipboardCheck, Plus, Save, Trash2, Undo2, XCircle } from 'lucide-react'
import { Modal, NumberField, DateField, SelectField, TextField, TextArea, EmptyBlock, NoteBanner, Chip, usePaged, Pager, toast, useUserId, useUserName } from '../ui'
import { useDispatches, useIps, useItems, useStockCounts, useStockMoves, useStockReturns, useStockTransfers, useWarehouses } from '@/lib/ula/data'
import { newId, stockAction } from '@/lib/ula/storage'
import { fmtDate, fmtDateTime, indiaToday } from '@/lib/ula/workflow'
import type { StockCount, StockMove, StockTransfer } from '@/lib/ula/types'
import { normalVehicleNo, ownRecordError, stockDateError, vehicleNoError, wholeQtyError } from '@/lib/ula/rules'
import { useStockRights } from '../users/roles'
import { returnableFromIp, stockBalance } from './stock'
import { isManualEntry } from '@/lib/permissions'

const num: React.CSSProperties = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' }

/** Saves once, keeps the form open on failure and shows the reason from the database. */
function useSave(onClose: () => void) {
  const [saving, setSaving] = useState(false)
  const run = async (action: string, payload: Record<string, unknown>, done: string) => {
    if (saving) return
    setSaving(true)
    const res = await stockAction(action, payload)
    setSaving(false)
    if (!res.ok) return toast(res.error || 'Not saved. Please try again.', 'error')
    toast(done, 'success')
    onClose()
  }
  return { saving, run }
}

function Footer({ onClose, saving, label = 'Save', disabled, icon }: { onClose: () => void; saving: boolean; label?: string; disabled?: boolean; icon?: React.ReactNode }) {
  return (
    <>
      <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>
        Cancel
      </button>
      <button type="submit" className="primary-btn" disabled={saving || disabled}>
        {icon || <Save className="w-4 h-4" />} {saving ? 'Saving…' : label}
      </button>
    </>
  )
}

function useNames() {
  const whs = useWarehouses()
  const items = useItems()
  return {
    whs,
    items,
    wh: (id: string) => whs.find((w) => w.id === id)?.name || id,
    item: (code: string) => items.find((i) => i.code === code)?.name || code,
  }
}

// ---------------- Transfers ----------------

export function TransfersTab() {
  const { wh } = useNames()
  const rows = useStockTransfers()
  const rights = useStockRights()
  const [adding, setAdding] = useState(false)
  const [receiving, setReceiving] = useState<StockTransfer | null>(null)
  const sorted = useMemo(() => [...rows].sort((a, b) => b.transferNo.localeCompare(a.transferNo)), [rows])
  const paged = usePaged(sorted, 25)

  return (
    <section className="card table-card">
      <div className="toolbar-row">
        <strong style={{ fontSize: 13 }}>Godown to godown transfers</strong>
        {rights.can('transfer_send') && (
          <button type="button" className="primary-btn" onClick={() => setAdding(true)}>
            <Plus className="w-4 h-4" /> New transfer
          </button>
        )}
      </div>
      {rows.length === 0 ? (
        <EmptyBlock icon={ArrowLeftRight} title="No transfers yet" text="Stock leaves the source godown when it is sent and enters the destination when it is received." />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Transfer No.</th>
                  <th>Date</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Material</th>
                  <th>Vehicle No.</th>
                  <th>Sent By</th>
                  <th>Received By</th>
                  <th>Remarks</th>
                  <th>Status</th>
                  <th className="text-right sticky-action-header">Action</th>
                </tr>
              </thead>
              <tbody>
                {paged.slice.map((t) => (
                  <tr key={t.id}>
                    <td data-label="Transfer No." className="strong-cell">{t.transferNo}</td>
                    <td data-label="Date">{fmtDate(t.date)}</td>
                    <td data-label="From">{wh(t.fromWarehouseId)}</td>
                    <td data-label="To">{wh(t.toWarehouseId)}</td>
                    <td data-label="Material">
                      {t.lines.map((l) => (
                        <div key={l.itemCode}>
                          {l.itemCode}: <strong>{l.qty}</strong>
                          {t.status === 'Received' && (l.received !== l.qty || l.damaged) ? ` (received ${l.received}, damaged ${l.damaged || 0})` : ''}
                        </div>
                      ))}
                    </td>
                    <td data-label="Vehicle No.">{t.vehicleNo || '—'}</td>
                    <td data-label="Sent By">{t.sentBy}</td>
                    <td data-label="Received By">{t.receivedBy ? `${t.receivedBy} · ${fmtDateTime(t.receivedAt)}` : '—'}</td>
                    <td data-label="Remarks">{t.remarks || '—'}</td>
                    <td data-label="Status"><Chip tone={t.status === 'Received' ? 'good' : 'warn'}>{t.status}</Chip></td>
                    <td data-label="Action" className="text-right sticky-action-cell">
                      {t.status === 'In Transit' && rights.can('transfer_receive', t.toWarehouseId) ? (
                        <button type="button" className="primary-btn btn-sm" onClick={() => setReceiving(t)}>
                          <CheckCircle2 className="w-3 h-3" /> Receive
                        </button>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...paged} />
        </>
      )}
      {adding && <TransferModal onClose={() => setAdding(false)} />}
      {receiving && <ReceiveModal transfer={receiving} onClose={() => setReceiving(null)} />}
    </section>
  )
}

function TransferModal({ onClose }: { onClose: () => void }) {
  const { whs, items } = useNames()
  const moves = useStockMoves()
  const rights = useStockRights()
  const { saving, run } = useSave(onClose)
  const [id] = useState(() => newId('TRF'))
  const [f, setF] = useState({ from: rights.warehouseId || '', to: '', date: indiaToday(), vehicleNo: '', remarks: '' })
  const vehicleError = f.vehicleNo.trim() ? vehicleNoError(f.vehicleNo) : null
  const dateError = stockDateError(f.date)
  const [lines, setLines] = useState([{ itemCode: '', qty: 0 }])
  const have = (code: string) => (code && f.from ? stockBalance(moves, code, f.from) : 0)
  const setLine = (i: number, p: Partial<{ itemCode: string; qty: number }>) => setLines(lines.map((l, n) => (n === i ? { ...l, ...p } : l)))

  const save = () => {
    if (dateError) return toast(dateError, 'error')
    if (vehicleError) return toast(vehicleError, 'error')
    if (!f.from || !f.to) return toast('Select both godowns', 'error')
    if (f.from === f.to) return toast('Source and destination godown must be different', 'error')
    const used = lines.filter((l) => l.itemCode)
    if (!used.length || used.some((l) => !(l.qty > 0))) return toast('Select the material and enter a quantity greater than zero', 'error')
    if (new Set(used.map((l) => l.itemCode)).size !== used.length) return toast('Each material can appear only once', 'error')
    const part = used.map((l) => wholeQtyError(l.qty, items.find((i) => i.code === l.itemCode))).find(Boolean)
    if (part) return toast(part, 'error')
    const over = used.find((l) => l.qty > have(l.itemCode))
    if (over) return toast(`${over.itemCode}: only ${have(over.itemCode)} in stock at the source godown`, 'error')
    void run('transfer_send', { id, fromWarehouseId: f.from, toWarehouseId: f.to, date: f.date, lines: used, vehicleNo: normalVehicleNo(f.vehicleNo), remarks: f.remarks.trim() }, 'Transfer saved. Stock is now in transit.')
  }

  return (
    <Modal title="New godown transfer" onClose={onClose} onSubmit={save} footer={<Footer onClose={onClose} saving={saving} label="Send" />}>
      <div className="form-grid">
        <SelectField label="From godown" required disabled={Boolean(rights.warehouseId)} value={f.from} onChange={(v) => setF({ ...f, from: v })} options={whs.map((w) => ({ value: w.id, label: w.name }))} />
        <SelectField label="To godown" required value={f.to} onChange={(v) => setF({ ...f, to: v })} options={whs.filter((w) => w.id !== f.from).map((w) => ({ value: w.id, label: w.name }))} />
        <DateField label="Date" required value={f.date} max={indiaToday()} error={dateError || undefined} onChange={(v) => setF({ ...f, date: v })} />
        <TextField label="Vehicle no." placeholder="CG04AB1234" error={vehicleError || undefined} value={f.vehicleNo} onChange={(v) => setF({ ...f, vehicleNo: v.toUpperCase() })} />
      </div>
      {lines.map((l, i) => (
        <div className="form-grid" key={i} style={{ marginTop: 10 }}>
          <SelectField label="Material" required value={l.itemCode} onChange={(v) => setLine(i, { itemCode: v })} options={items.map((x) => ({ value: x.code, label: `${x.code} — ${x.name}` }))} />
          <NumberField label="Quantity" required min={0} value={l.qty} onChange={(v) => setLine(i, { qty: v })} hint={l.itemCode && f.from ? `In stock: ${have(l.itemCode)}` : undefined} />
          {lines.length > 1 && (
            <button type="button" className="outline-btn btn-sm" onClick={() => setLines(lines.filter((_, n) => n !== i))}>
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          )}
        </div>
      ))}
      <div style={{ marginTop: 10 }}>
        <button type="button" className="outline-btn btn-sm" onClick={() => setLines([...lines, { itemCode: '', qty: 0 }])}>
          <Plus className="w-3.5 h-3.5" /> Add material
        </button>
      </div>
      <TextArea label="Remarks" value={f.remarks} onChange={(v) => setF({ ...f, remarks: v })} rows={2} />
    </Modal>
  )
}

function ReceiveModal({ transfer, onClose }: { transfer: StockTransfer; onClose: () => void }) {
  const { wh, items } = useNames()
  const { saving, run } = useSave(onClose)
  const [date, setDate] = useState(indiaToday())
  const dateError = stockDateError(date, 'Received date')
  const [remarks, setRemarks] = useState('')
  const [lines, setLines] = useState(transfer.lines.map((l) => ({ itemCode: l.itemCode, sent: l.qty, received: l.qty, damaged: 0 })))
  const setLine = (i: number, p: Partial<{ received: number; damaged: number }>) => setLines(lines.map((l, n) => (n === i ? { ...l, ...p } : l)))
  const short = lines.some((l) => l.received + l.damaged < l.sent)

  const save = () => {
    if (dateError) return toast(dateError, 'error')
    const over = lines.find((l) => l.received < 0 || l.damaged < 0 || l.received + l.damaged > l.sent)
    if (over) return toast(`${over.itemCode}: received and damaged together cannot exceed ${over.sent}`, 'error')
    const part = lines.flatMap((l) => [l.received, l.damaged].map((q) => wholeQtyError(q, items.find((i) => i.code === l.itemCode)))).find(Boolean)
    if (part) return toast(part, 'error')
    if (short && !remarks.trim()) return toast('Give the reason for the short quantity in remarks', 'error')
    void run('transfer_receive', { id: transfer.id, date, remarks: remarks.trim(), lines: lines.map(({ itemCode, received, damaged }) => ({ itemCode, received, damaged })) }, `${transfer.transferNo} received into ${wh(transfer.toWarehouseId)}`)
  }

  return (
    <Modal eyebrow={transfer.transferNo} title={`Receive at ${wh(transfer.toWarehouseId)}`} onClose={onClose} onSubmit={save} footer={<Footer onClose={onClose} saving={saving} label="Receive" />}>
      <DateField label="Received on" required value={date} min={transfer.date.slice(0, 10)} max={indiaToday()} error={dateError || undefined} onChange={setDate} />
      {lines.map((l, i) => (
        <div className="form-grid" key={l.itemCode} style={{ marginTop: 10 }}>
          <NumberField label={`${l.itemCode}: received in good condition`} required min={0} max={l.sent} value={l.received} onChange={(v) => setLine(i, { received: v })} hint={`Sent: ${l.sent}`} />
          <NumberField label="Damaged" min={0} max={l.sent} value={l.damaged} onChange={(v) => setLine(i, { damaged: v })} hint="Not added to usable stock" />
        </div>
      ))}
      <TextArea label={short ? 'Remarks (reason for the short quantity)' : 'Remarks'} required={short} value={remarks} onChange={setRemarks} rows={2} />
    </Modal>
  )
}

// ---------------- IP returns ----------------

export function IpReturnsTab() {
  const { wh } = useNames()
  const rows = useStockReturns()
  const ips = useIps()
  const dispatches = useDispatches()
  const rights = useStockRights()
  const [adding, setAdding] = useState(false)
  const sorted = useMemo(() => [...rows].sort((a, b) => b.returnNo.localeCompare(a.returnNo)), [rows])
  const paged = usePaged(sorted, 25)

  return (
    <section className="card table-card">
      <div className="toolbar-row">
        <strong style={{ fontSize: 13 }}>Material returned by Installation Partners</strong>
        {rights.can('return_post') && (
          <button type="button" className="primary-btn" onClick={() => setAdding(true)}>
            <Plus className="w-4 h-4" /> New return
          </button>
        )}
      </div>
      {rows.length === 0 ? (
        <EmptyBlock icon={Undo2} title="No returns yet" text="A return is linked to the dispatch it was issued on and cannot exceed the issued quantity." />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Return No.</th>
                  <th>Date</th>
                  <th>Installation Partner</th>
                  <th>Dispatch</th>
                  <th>Godown</th>
                  <th>Material</th>
                  <th>Good</th>
                  <th>Damaged</th>
                  <th>Received By</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {paged.slice.flatMap((r) =>
                  r.lines.map((l, i) => (
                    <tr key={`${r.id}-${l.itemCode}`}>
                      <td data-label="Return No." className="strong-cell">{r.returnNo}</td>
                      <td data-label="Date">{fmtDate(r.date)}</td>
                      <td data-label="Installation Partner">{ips.find((x) => x.id === r.ipId)?.name || r.ipId}</td>
                      <td data-label="Dispatch">{dispatches.find((d) => d.id === r.dispatchId)?.dispatchNo || r.dispatchId}</td>
                      <td data-label="Godown">{wh(r.warehouseId)}</td>
                      <td data-label="Material">{l.itemCode}</td>
                      <td data-label="Good" style={num}>{l.good || 0}</td>
                      <td data-label="Damaged" style={num}>{l.damaged || 0}</td>
                      <td data-label="Received By">{r.receivedBy}</td>
                      <td data-label="Remarks">{i === 0 ? r.remarks || '—' : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pager {...paged} />
        </>
      )}
      {adding && <ReturnModal onClose={() => setAdding(false)} />}
    </section>
  )
}

function ReturnModal({ onClose }: { onClose: () => void }) {
  const { whs, items, item } = useNames()
  const ips = useIps()
  const dispatches = useDispatches()
  const moves = useStockMoves()
  const returns = useStockReturns()
  const rights = useStockRights()
  const { saving, run } = useSave(onClose)
  const [id] = useState(() => newId('RET'))
  const [f, setF] = useState({ ipId: '', dispatchId: '', warehouseId: rights.warehouseId || '', date: indiaToday(), remarks: '' })
  const dateError = stockDateError(f.date)
  const [qty, setQty] = useState<Record<string, { good: number; damaged: number }>>({})
  const issued = dispatches.filter((d) => d.ipId === f.ipId && d.dispatchedAt)
  const rows = useMemo(() => (f.dispatchId ? returnableFromIp(f.dispatchId, moves, returns) : []), [f.dispatchId, moves, returns])
  const setRow = (code: string, p: Partial<{ good: number; damaged: number }>) => setQty((q) => ({ ...q, [code]: { ...(q[code] || { good: 0, damaged: 0 }), ...p } }))

  const save = () => {
    if (dateError) return toast(dateError, 'error')
    if (!f.ipId || !f.dispatchId || !f.warehouseId) return toast('Select the partner, dispatch and godown', 'error')
    const lines = rows.map((r) => ({ itemCode: r.itemCode, good: qty[r.itemCode]?.good || 0, damaged: qty[r.itemCode]?.damaged || 0, max: r.balance })).filter((l) => l.good || l.damaged)
    if (!lines.length) return toast('Enter at least one returned quantity', 'error')
    const over = lines.find((l) => l.good < 0 || l.damaged < 0 || l.good + l.damaged > l.max)
    if (over) return toast(`${over.itemCode}: at most ${over.max} can be returned`, 'error')
    const part = lines.flatMap((l) => [l.good, l.damaged].map((q) => wholeQtyError(q, items.find((i) => i.code === l.itemCode)))).find(Boolean)
    if (part) return toast(part, 'error')
    void run('return_post', { id, ...f, remarks: f.remarks.trim(), lines: lines.map(({ itemCode, good, damaged }) => ({ itemCode, good, damaged })) }, 'Return saved and good material added to stock')
  }

  return (
    <Modal title="Material returned by IP" onClose={onClose} onSubmit={save} footer={<Footer onClose={onClose} saving={saving} disabled={!rows.length} />}>
      <div className="form-grid">
        <SelectField label="Installation Partner" required value={f.ipId} onChange={(v) => setF({ ...f, ipId: v, dispatchId: '' })} options={ips.map((i) => ({ value: i.id, label: i.name }))} />
        <SelectField
          label="Issued on dispatch"
          required
          value={f.dispatchId}
          onChange={(v) => { setF({ ...f, dispatchId: v }); setQty({}) }}
          options={issued.map((d) => ({ value: d.id, label: `${d.dispatchNo} · ${fmtDate(d.dispatchedAt)}` }))}
          hint={f.ipId && !issued.length ? 'No material has been dispatched to this partner' : undefined}
        />
        <SelectField label="Returned to godown" required disabled={Boolean(rights.warehouseId)} value={f.warehouseId} onChange={(v) => setF({ ...f, warehouseId: v })} options={whs.map((w) => ({ value: w.id, label: w.name }))} />
        <DateField label="Date" required value={f.date} max={indiaToday()} error={dateError || undefined} onChange={(v) => setF({ ...f, date: v })} />
      </div>
      {f.dispatchId && !rows.length && <NoteBanner>No stock issue is recorded against this dispatch, so nothing can be returned on it.</NoteBanner>}
      {rows.map((r) => (
        <div className="form-grid" key={r.itemCode} style={{ marginTop: 10 }}>
          <NumberField label={`${r.itemCode}: returned in good condition`} min={0} max={r.balance} value={qty[r.itemCode]?.good || 0} onChange={(v) => setRow(r.itemCode, { good: v })} hint={`${item(r.itemCode)} · issued ${r.issued}, returned ${r.returned}, can return ${r.balance}`} />
          <NumberField label="Damaged" min={0} max={r.balance} value={qty[r.itemCode]?.damaged || 0} onChange={(v) => setRow(r.itemCode, { damaged: v })} hint="Not added to usable stock" />
        </div>
      ))}
      <TextArea label="Remarks" value={f.remarks} onChange={(v) => setF({ ...f, remarks: v })} rows={2} />
    </Modal>
  )
}

// ---------------- Physical stock count ----------------

export function StockCountTab() {
  const { wh } = useNames()
  const rows = useStockCounts()
  const rights = useStockRights()
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState<StockCount | null>(null)
  const sorted = useMemo(() => [...rows].sort((a, b) => b.countNo.localeCompare(a.countNo)), [rows])
  const paged = usePaged(sorted, 25)

  return (
    <section className="card table-card">
      <div className="toolbar-row">
        <strong style={{ fontSize: 13 }}>Physical stock counts</strong>
        {rights.can('count_submit') && (
          <button type="button" className="primary-btn" onClick={() => setAdding(true)}>
            <Plus className="w-4 h-4" /> New count
          </button>
        )}
      </div>
      {rows.length === 0 ? (
        <EmptyBlock icon={ClipboardCheck} title="No stock counts yet" text="Differences change the stock only after the Director or Project Head approves the count." />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Count No.</th>
                  <th>Date</th>
                  <th>Godown</th>
                  <th>Materials</th>
                  <th>With Difference</th>
                  <th>Counted By</th>
                  <th>Decided By</th>
                  <th>Status</th>
                  <th className="text-right sticky-action-header">Action</th>
                </tr>
              </thead>
              <tbody>
                {paged.slice.map((c) => (
                  <tr key={c.id}>
                    <td data-label="Count No." className="strong-cell">{c.countNo}</td>
                    <td data-label="Date">{fmtDate(c.date)}</td>
                    <td data-label="Godown">{wh(c.warehouseId)}</td>
                    <td data-label="Materials" style={num}>{c.lines.length}</td>
                    <td data-label="With Difference" style={num}>{c.lines.filter((l) => l.difference !== 0).length}</td>
                    <td data-label="Counted By">{c.countedBy}</td>
                    <td data-label="Decided By">{c.decidedBy ? `${c.decidedBy} · ${fmtDateTime(c.decidedAt)}` : '—'}</td>
                    <td data-label="Status"><Chip tone={c.status === 'Approved' ? 'good' : c.status === 'Rejected' ? 'bad' : 'warn'}>{c.status}</Chip></td>
                    <td data-label="Action" className="text-right sticky-action-cell">
                      <button type="button" className={c.status === 'Pending approval' && rights.can('count_decide') ? 'primary-btn btn-sm' : 'outline-btn btn-sm'} onClick={() => setOpen(c)}>
                        {c.status === 'Pending approval' && rights.can('count_decide') ? 'Review' : 'View'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...paged} />
        </>
      )}
      {adding && <CountModal onClose={() => setAdding(false)} />}
      {open && <CountReviewModal count={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

function CountModal({ onClose }: { onClose: () => void }) {
  const { whs, items } = useNames()
  const moves = useStockMoves()
  const rights = useStockRights()
  const { saving, run } = useSave(onClose)
  const [id] = useState(() => newId('CNT'))
  const [f, setF] = useState({ warehouseId: rights.warehouseId || '', date: indiaToday(), remarks: '' })
  const dateError = stockDateError(f.date)
  // Blank means not counted; zero means counted and none found
  const [counted, setCounted] = useState<Record<string, { physical: string; reason: string }>>({})
  const setRow = (code: string, p: Partial<{ physical: string; reason: string }>) => setCounted((c) => ({ ...c, [code]: { ...(c[code] || { physical: '', reason: '' }), ...p } }))

  const save = () => {
    if (dateError) return toast(dateError, 'error')
    if (!f.warehouseId) return toast('Select the godown', 'error')
    const lines = items.filter((i) => (counted[i.code]?.physical ?? '') !== '').map((i) => ({ itemCode: i.code, physical: Number(counted[i.code].physical), reason: counted[i.code].reason.trim(), system: stockBalance(moves, i.code, f.warehouseId) }))
    if (!lines.length) return toast('Enter the counted quantity of at least one material', 'error')
    const bad = lines.find((l) => !Number.isFinite(l.physical) || l.physical < 0)
    if (bad) return toast(`${bad.itemCode}: the counted quantity is not valid`, 'error')
    const part = lines.filter((l) => l.physical !== l.system).map((l) => wholeQtyError(l.physical, items.find((i) => i.code === l.itemCode))).find(Boolean)
    if (part) return toast(part, 'error')
    const noReason = lines.find((l) => l.physical !== l.system && !l.reason)
    if (noReason) return toast(`${noReason.itemCode}: give the reason for the difference`, 'error')
    void run('count_submit', { id, ...f, remarks: f.remarks.trim(), lines: lines.map(({ itemCode, physical, reason }) => ({ itemCode, physical, reason })) }, 'Count sent for approval. Stock is not changed yet.')
  }

  return (
    <Modal size="wide" title="Physical stock count" onClose={onClose} onSubmit={save} footer={<Footer onClose={onClose} saving={saving} label="Send for approval" />}>
      <div className="form-grid">
        <SelectField label="Godown" required disabled={Boolean(rights.warehouseId)} value={f.warehouseId} onChange={(v) => setF({ ...f, warehouseId: v })} options={whs.map((w) => ({ value: w.id, label: w.name }))} />
        <DateField label="Counted on" required value={f.date} max={indiaToday()} error={dateError || undefined} onChange={(v) => setF({ ...f, date: v })} />
      </div>
      {f.warehouseId && (
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>In System</th>
                <th>Counted</th>
                <th>Difference</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => {
                const system = stockBalance(moves, i.code, f.warehouseId)
                const row = counted[i.code] || { physical: '', reason: '' }
                const diff = row.physical === '' ? null : Number(row.physical) - system
                return (
                  <tr key={i.code}>
                    <td data-label="Material"><strong>{i.code}</strong> <span className="muted">{i.name}</span></td>
                    <td data-label="In System" style={num}>{system}</td>
                    <td data-label="Counted"><input className="filter-select" type="number" min={0} step="any" style={{ width: 110 }} aria-label={`Counted ${i.code}`} value={row.physical} onChange={(e) => setRow(i.code, { physical: e.target.value })} /></td>
                    <td data-label="Difference" style={num}>{diff === null ? '—' : diff === 0 ? <Chip tone="good">0</Chip> : <Chip tone="bad">{diff > 0 ? `+${diff}` : diff}</Chip>}</td>
                    <td data-label="Reason"><input className="filter-select" style={{ width: 220 }} aria-label={`Reason ${i.code}`} disabled={!diff} value={row.reason} onChange={(e) => setRow(i.code, { reason: e.target.value })} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <TextArea label="Remarks" value={f.remarks} onChange={(v) => setF({ ...f, remarks: v })} rows={2} />
    </Modal>
  )
}

function CountReviewModal({ count, onClose }: { count: StockCount; onClose: () => void }) {
  const { wh } = useNames()
  const rights = useStockRights()
  const { saving, run } = useSave(onClose)
  const [remarks, setRemarks] = useState('')
  const userId = useUserId()
  const user = useUserName()
  const own = ownRecordError(count.countedById || (count.countedBy === user ? userId : undefined), userId, 'stock count')
  const pending = count.status === 'Pending approval' && rights.can('count_decide')
  const decide = (approve: boolean) => {
    if (!approve && !remarks.trim()) return toast('Give the reason for rejecting the count', 'error')
    void run('count_decide', { id: count.id, approve, remarks: remarks.trim() }, approve ? `${count.countNo} approved and stock corrected` : `${count.countNo} rejected. Stock is not changed.`)
  }

  return (
    <Modal
      size="wide"
      eyebrow={count.countNo}
      title={`Stock count at ${wh(count.warehouseId)}`}
      subtitle={`${fmtDate(count.date)} · counted by ${count.countedBy}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>
            Close
          </button>
          {pending && (
            <>
              <button type="button" className="outline-btn" disabled={saving} onClick={() => decide(false)}>
                <XCircle className="w-4 h-4" /> Reject
              </button>
              <button type="button" className="primary-btn" disabled={saving || Boolean(own)} title={own || ''} onClick={() => decide(true)}>
                <CheckCircle2 className="w-4 h-4" /> {saving ? 'Saving…' : 'Approve and correct stock'}
              </button>
            </>
          )}
        </>
      }
    >
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Material</th>
              <th>In System</th>
              <th>Counted</th>
              <th>Difference</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {count.lines.map((l) => (
              <tr key={l.itemCode}>
                <td data-label="Material"><strong>{l.itemCode}</strong></td>
                <td data-label="In System" style={num}>{l.system}</td>
                <td data-label="Counted" style={num}>{l.physical}</td>
                <td data-label="Difference" style={num}><Chip tone={l.difference === 0 ? 'good' : 'bad'}>{l.difference > 0 ? `+${l.difference}` : l.difference}</Chip></td>
                <td data-label="Reason">{l.reason || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {count.remarks && <p className="muted">Remarks: {count.remarks}</p>}
      {count.decisionRemarks && <p className="muted">Decision: {count.decisionRemarks}</p>}
      {pending && <TextArea label="Decision remarks (needed to reject)" value={remarks} onChange={setRemarks} rows={2} />}
    </Modal>
  )
}

// ---------------- Minimum stock level ----------------

export function MinLevelModal({ itemCode, warehouseId, current, onClose }: { itemCode: string; warehouseId: string; current: number; onClose: () => void }) {
  const { whs, items } = useNames()
  const { saving, run } = useSave(onClose)
  const [m, setM] = useState({ itemCode, warehouseId, minQty: current })
  const save = () => {
    if (!m.itemCode || !m.warehouseId) return toast('Select the material and godown', 'error')
    if (!(m.minQty >= 0)) return toast('Enter zero or more', 'error')
    const part = wholeQtyError(m.minQty, items.find((i) => i.code === m.itemCode))
    if (part) return toast(part, 'error')
    void run('min_level', m, m.minQty > 0 ? 'Minimum stock level saved' : 'Minimum stock level removed')
  }
  return (
    <Modal size="narrow" title="Minimum stock level" onClose={onClose} onSubmit={save} footer={<Footer onClose={onClose} saving={saving} />}>
      <SelectField label="Material" required value={m.itemCode} onChange={(v) => setM({ ...m, itemCode: v })} options={items.map((i) => ({ value: i.code, label: `${i.code} — ${i.name}` }))} />
      <SelectField label="Godown" required value={m.warehouseId} onChange={(v) => setM({ ...m, warehouseId: v })} options={whs.map((w) => ({ value: w.id, label: w.name }))} />
      <NumberField label="Alert when stock falls below" required min={0} value={m.minQty} onChange={(v) => setM({ ...m, minQty: v })} hint="Enter 0 to remove the alert" />
    </Modal>
  )
}

// ---------------- Edit or delete one stock entry ----------------

const EDIT_EFFECT: Record<string, string> = {
  GRN: 'The received quantity on the purchase order changes with it.',
  Dispatch: 'The issued quantity of the dispatch changes with it.',
  'Transfer Out': 'The sent quantity on the transfer changes with it.',
  'Transfer In': 'The received quantity on the transfer changes with it.',
  'IP Return': 'The good quantity on the return changes with it.',
  'Stock Count': 'The counted quantity on the stock count changes with it.',
}
const DELETE_EFFECT: Record<string, string> = {
  GRN: 'The received quantity on the purchase order becomes zero. If this is its last stock entry, the purchase order waits for its GRN again.',
  Dispatch: 'A dispatch in transit goes back to Approved and all its stock entries are removed. A dispatch already received by the IP cannot be undone; correct its quantity instead.',
  'Transfer Out': 'The material is removed from the transfer. A transfer already received needs its Transfer In entry deleted first.',
  'Transfer In': 'The whole receipt is undone and the transfer is in transit again.',
  'IP Return': 'The good quantity is removed from the return.',
  'Stock Count': 'The material is removed from the stock count. If it is the last one, the count is marked Rejected.',
}

export function EditEntryModal({ move, canAdjust, onClose }: { move: StockMove; canAdjust: boolean; onClose: () => void }) {
  const { saving, run } = useSave(onClose)
  const { whs, items, wh } = useNames()
  const moves = useStockMoves()
  const manual = isManualEntry(move.refType)
  // Issues are stored as minus quantities; people type them as plain numbers
  const sign = move.refType === 'Dispatch' || move.refType === 'Transfer Out' ? -1 : 1
  const [f, setF] = useState({ refType: move.refType, itemCode: move.itemCode, warehouseId: move.warehouseId, qty: Number(move.qty) * sign, date: String(move.date).slice(0, 10), remarks: move.remarks || '' })
  const sameStock = f.itemCode === move.itemCode && f.warehouseId === move.warehouseId
  const after = stockBalance(moves, f.itemCode, f.warehouseId) + f.qty * sign - (sameStock ? Number(move.qty) : 0)
  const dateError = manual && f.date !== String(move.date).slice(0, 10) ? stockDateError(f.date) : null
  const save = () => {
    if (dateError) return toast(dateError, 'error')
    if (!f.qty) return toast('Quantity cannot be zero. Delete the entry instead.', 'error')
    if (f.qty < 0 && f.refType !== 'Adjustment' && f.refType !== 'Stock Count') return toast('Quantity must be positive', 'error')
    const part = f.qty * sign === Number(move.qty) && f.itemCode === move.itemCode ? null : wholeQtyError(f.qty, items.find((i) => i.code === f.itemCode))
    if (part) return toast(part, 'error')
    if (manual && !f.remarks.trim()) return toast('Give a reason', 'error')
    void run(
      'entry_update',
      { id: move.id, wasQty: Number(move.qty), qty: f.qty * sign, remarks: f.remarks.trim(), ...(manual ? { refType: f.refType, itemCode: f.itemCode, warehouseId: f.warehouseId, date: f.date } : {}) },
      'Stock entry updated'
    )
  }
  return (
    <Modal size="narrow" title="Edit stock entry" onClose={onClose} onSubmit={save} footer={<Footer onClose={onClose} saving={saving} />}>
      {!manual && (
        <p>
          {move.refType}: <strong>{move.itemCode}</strong> at {wh(move.warehouseId)}, {fmtDate(move.date)}. {EDIT_EFFECT[move.refType]}
        </p>
      )}
      <div className="form-grid">
        {manual && (
          <>
            {canAdjust && <SelectField label="Type" required value={f.refType} onChange={(v) => setF({ ...f, refType: v === 'Adjustment' ? 'Adjustment' : 'Opening' })} options={['Opening', 'Adjustment'].map((t) => ({ value: t, label: t }))} />}
            <DateField label="Date" required max={indiaToday()} error={dateError || undefined} value={f.date} onChange={(v) => setF({ ...f, date: v })} />
            <SelectField label="Item" required value={f.itemCode} onChange={(v) => setF({ ...f, itemCode: v })} options={items.map((i) => ({ value: i.code, label: `${i.code} — ${i.name}` }))} />
            <SelectField label="Warehouse" required value={f.warehouseId} onChange={(v) => setF({ ...f, warehouseId: v })} options={whs.map((w) => ({ value: w.id, label: w.name }))} />
          </>
        )}
        <NumberField label={move.refType === 'Stock Count' ? 'Difference' : 'Quantity'} required value={f.qty} onChange={(v) => setF({ ...f, qty: v })} hint={`Stock after saving: ${after}`} />
        <TextArea label={manual ? 'Reason' : 'Remarks'} required={manual} span2 value={f.remarks} onChange={(v) => setF({ ...f, remarks: v })} rows={2} />
      </div>
    </Modal>
  )
}

export function DeleteEntryModal({ move, onClose }: { move: StockMove; onClose: () => void }) {
  const { saving, run } = useSave(onClose)
  const { wh } = useNames()
  const [reason, setReason] = useState('')
  return (
    <Modal
      size="narrow"
      title="Delete stock entry"
      onClose={onClose}
      onSubmit={() => void run('entry_delete', { id: move.id, wasQty: Number(move.qty), reason: reason.trim() }, 'Stock entry deleted')}
      footer={<Footer onClose={onClose} saving={saving} label="Delete" icon={<Trash2 className="w-4 h-4" />} />}
    >
      <p>
        Delete {move.refType} of <strong>{move.qty} {move.itemCode}</strong> at {wh(move.warehouseId)}? {DELETE_EFFECT[move.refType] || ''} The deletion is recorded in the activity log.
      </p>
      <TextArea label="Reason" value={reason} onChange={setReason} rows={2} />
    </Modal>
  )
}
