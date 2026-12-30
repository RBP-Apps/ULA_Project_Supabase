'use client'

import React, { useMemo, useState } from 'react'
import { AlertTriangle, BellRing, Pencil, Plus, Save, Boxes, Trash2 } from 'lucide-react'
import { Modal, NumberField, DateField, SelectField, TextArea, EmptyBlock, Chip, confirmAction, usePaged, Pager, NoteBanner, toast } from '../ui'
import { useStockMoves, useItems, useWarehouses, useStockMinLevels } from '@/lib/ula/data'
import { upsertAsync, newId } from '@/lib/ula/storage'
import { indiaToday, fmtDate, downloadCsv } from '@/lib/ula/workflow'
import { openingWarning, stockDateError, wholeQtyError } from '@/lib/ula/rules'
import type { StockMove } from '@/lib/ula/types'
import { balanceByItemWarehouse, lowStock, stockBalance } from './stock'
import { DeleteEntryModal, EditEntryModal, MinLevelModal } from './StockRegisters'
import { useStockRights } from '../users/roles'
import { DynamicSelect } from '../DynamicSelect'

export function StockTab() {
  const moves = useStockMoves()
  const items = useItems()
  const whs = useWarehouses()
  const [adjust, setAdjust] = useState(false)
  const levels = useStockMinLevels()
  const rights = useStockRights()
  const [minFor, setMinFor] = useState<{ itemCode: string; warehouseId: string } | null>(null)
  const [editing, setEditing] = useState<StockMove | null>(null)
  const [deleting, setDeleting] = useState<StockMove | null>(null)
  const mayChange = moves.some((m) => rights.canChange(m))
  const [itemF, setItemF] = useState('')
  const [whF, setWhF] = useState('')
  const [typeF, setTypeF] = useState('')

  const bal = useMemo(() => balanceByItemWarehouse(moves), [moves])
  const entries = useMemo(
    () => [...moves].filter((m) => (!itemF || m.itemCode === itemF) && (!whF || m.warehouseId === whF) && (!typeF || m.refType === typeF)).sort((a, b) => (a.date < b.date ? 1 : -1)),
    [moves, itemF, whF, typeF]
  )
  const paged = usePaged(entries, 25)
  const low = useMemo(() => lowStock(moves, levels), [moves, levels])
  const minOf = (code: string, wh: string) => Number(levels.find((l) => l.itemCode === code && l.warehouseId === wh)?.minQty) || 0
  const whName = (id: string) => whs.find((w) => w.id === id)?.name || id

  if (!items.length || !whs.length)
    return <EmptyBlock icon={Boxes} title="Masters missing" text="Stock needs at least one item and one warehouse. Add them in Settings." />

  return (
    <div className="stack">
      <section className="card table-card">
        <div className="toolbar-row">
          <strong style={{ fontSize: 13 }}>Stock balance by warehouse</strong>
          <div className="row">
            <button
              type="button"
              className="outline-btn"
              onClick={() =>
                downloadCsv('stock-balance.csv', [
                  ['Item', 'Name', ...whs.map((w) => w.name), 'Total'],
                  ...items.map((i) => [i.code, i.name, ...whs.map((w) => bal.get(`${i.code}|${w.id}`) || 0), stockBalance(moves, i.code)]),
                ])
              }
            >
              Export
            </button>
            {rights.can('min_level') && (
              <button type="button" className="outline-btn" onClick={() => setMinFor({ itemCode: '', warehouseId: '' })}>
                <BellRing className="w-4 h-4" /> Minimum level
              </button>
            )}
            {rights.canOpen && (
              <button type="button" className="primary-btn" onClick={() => setAdjust(true)}>
                <Plus className="w-4 h-4" /> {rights.admin ? 'Opening stock / adjustment' : 'Opening stock'}
              </button>
            )}
          </div>
        </div>
        {low.length > 0 && (
          <div style={{ padding: '12px 18px 0' }}>
            <div className="gate-box bad" role="alert">
              <strong>
                <AlertTriangle className="w-4 h-4" /> Below minimum stock: {low.map((l) => `${l.itemCode} at ${whName(l.warehouseId)} (${l.stock} of ${l.minQty})`).join(', ')}
              </strong>
            </div>
          </div>
        )}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Item Code</th>
                <th>Item Name</th>
                <th>Unit</th>
                {whs.map((w) => (
                  <th key={w.id}>{w.name} ({w.kind})</th>
                ))}
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => {
                const total = stockBalance(moves, i.code)
                return (
                  <tr key={i.code}>
                    <td data-label="Item Code"><strong>{i.code}</strong></td>
                    <td data-label="Item Name">{i.name}</td>
                    <td data-label="Unit">{i.unit || '—'}</td>
                    {whs.map((w) => {
                      const n = bal.get(`${i.code}|${w.id}`) || 0
                      const min = minOf(i.code, w.id)
                      return (
                        <td
                          key={w.id}
                          data-label={w.name}
                          style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', ...(n < min ? { background: '#fdecec', color: '#b3261e', fontWeight: 700 } : {}), ...(rights.can('min_level') ? { cursor: 'pointer' } : {}) }}
                          onClick={rights.can('min_level') ? () => setMinFor({ itemCode: i.code, warehouseId: w.id }) : undefined}
                        >
                          {n}
                          {min > 0 && <small className="muted" style={{ display: 'block', fontWeight: 400 }}>min {min}</small>}
                        </td>
                      )
                    })}
                    <td data-label="Total" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{total > 0 ? <strong>{total}</strong> : <Chip tone={total < 0 ? 'bad' : undefined}>{total}</Chip>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card table-card">
        <div className="toolbar-row">
          <strong style={{ fontSize: 13 }}>Stock entries</strong>
          <div className="row">
            <select className="filter-select" value={itemF} onChange={(e) => setItemF(e.target.value)} aria-label="Item">
              <option value="">All items</option>
              {items.map((i) => (
                <option key={i.code}>{i.code}</option>
              ))}
            </select>
            <select className="filter-select" value={whF} onChange={(e) => setWhF(e.target.value)} aria-label="Warehouse">
              <option value="">All warehouses</option>
              {whs.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <select className="filter-select" value={typeF} onChange={(e) => setTypeF(e.target.value)} aria-label="Type">
              <option value="">All types</option>
              {['Opening', 'GRN', 'Dispatch', 'Adjustment', 'Transfer Out', 'Transfer In', 'IP Return', 'Stock Count'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>
        {entries.length === 0 ? (
          <EmptyBlock title="No stock movements" />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Item</th>
                    <th>Warehouse</th>
                    <th>Type</th>
                    <th>Qty</th>
                    <th>Remarks</th>
                    {mayChange && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map((m) => (
                    <tr key={m.id}>
                      <td data-label="Date">{fmtDate(m.date)}</td>
                      <td data-label="Item">{m.itemCode}</td>
                      <td data-label="Warehouse">{whName(m.warehouseId)}</td>
                      <td data-label="Type">
                        <Chip tone={m.refType === 'GRN' || m.refType === 'Opening' ? 'good' : m.refType === 'Dispatch' ? 'info' : 'warn'}>{m.refType}</Chip>
                      </td>
                      <td data-label="Qty" style={{ color: m.qty < 0 ? '#c2484d' : '#138f81', fontWeight: 700, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{m.qty > 0 ? `+${m.qty}` : m.qty}</td>
                      <td data-label="Remarks">{m.remarks || '—'}</td>
                      {mayChange && (
                        <td data-label="Action">
                          {rights.canChange(m) ? (
                            <div className="row">
                              <button type="button" className="outline-btn" onClick={() => setEditing(m)}>
                                <Pencil className="w-4 h-4" /> Edit
                              </button>
                              <button type="button" className="outline-btn" onClick={() => setDeleting(m)}>
                                <Trash2 className="w-4 h-4" /> Delete
                              </button>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...paged} />
          </>
        )}
      </section>
      {adjust && <AdjustModal canAdjust={rights.admin} onClose={() => setAdjust(false)} />}
      {editing && <EditEntryModal move={editing} canAdjust={rights.admin} onClose={() => setEditing(null)} />}
      {deleting && <DeleteEntryModal move={deleting} onClose={() => setDeleting(null)} />}
      {minFor && <MinLevelModal {...minFor} current={minOf(minFor.itemCode, minFor.warehouseId)} onClose={() => setMinFor(null)} />}
    </div>
  )
}

function AdjustModal({ canAdjust, onClose }: { canAdjust: boolean; onClose: () => void }) {
  const moves = useStockMoves()
  const items = useItems()
  const whs = useWarehouses()
  const [m, setM] = useState({ type: 'Opening' as 'Opening' | 'Adjustment', itemCode: '', warehouseId: whs.length === 1 ? whs[0].id : '', qty: 0, date: indiaToday(), reason: '' })
  const dateError = stockDateError(m.date)
  const [saving, setSaving] = useState(false)
  const qtyError = wholeQtyError(m.qty, items.find((i) => i.code === m.itemCode))
  const repeat = openingWarning({ id: '', refType: m.type, itemCode: m.itemCode, warehouseId: m.warehouseId }, moves)
  const current = m.itemCode && m.warehouseId ? stockBalance(moves, m.itemCode, m.warehouseId) : 0

  const save = async () => {
    if (saving) return
    if (dateError) return toast(dateError, 'error')
    if (!m.itemCode || !m.warehouseId) return toast('Item and warehouse are required', 'error')
    if (!m.qty) return toast('Quantity cannot be zero', 'error')
    if (m.type === 'Opening' && m.qty < 0) return toast('Opening stock must be positive', 'error')
    if (qtyError) return toast(qtyError, 'error')
    if (!m.reason.trim()) return toast('Give a reason', 'error')
    if (repeat && !confirmAction(`${repeat}\n\nRecord another opening entry of ${m.qty}? It is added to the stock.`)) return
    if (current + m.qty < 0) return toast(`Balance would become negative (current ${current})`, 'error')
    const safeRefType: StockMove['refType'] = m.type === 'Adjustment' ? 'Adjustment' : 'Opening'
    const rec: StockMove & { overrideReason?: string } = {
      ...(repeat ? { overrideReason: m.reason.trim() } : {}),
      id: newId('SM'),
      date: m.date,
      itemCode: m.itemCode,
      warehouseId: m.warehouseId,
      qty: Number(m.qty),
      refType: safeRefType,
      refId: safeRefType === 'Opening' ? 'OPENING' : 'ADJUSTMENT',
      remarks: m.reason.trim(),
    }
    setSaving(true)
    try {
      const ok = await upsertAsync('stockMoves', rec)
      if (ok) {
        toast(`${safeRefType} of ${rec.qty} ${rec.itemCode} recorded`, 'success')
        onClose()
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={canAdjust ? 'Opening stock / adjustment' : 'Opening stock'}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={saving}>
            <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Record'}
          </button>
        </>
      }
    >
      {repeat && <NoteBanner>{repeat} For a correction use a stock count or an adjustment. To record it anyway, give the reason below.</NoteBanner>}
      <div className="form-grid">
        {canAdjust && <DynamicSelect category="stock_move_type" label="Type" required value={m.type} onChange={(v) => setM({ ...m, type: (v || 'Opening') as typeof m.type })} />}
        <DateField label="Date" required max={indiaToday()} error={dateError || undefined} value={m.date} onChange={(v) => setM({ ...m, date: v })} />
        <SelectField label="Item" required value={m.itemCode} onChange={(v) => setM({ ...m, itemCode: v })} options={items.map((i) => ({ value: i.code, label: `${i.code} — ${i.name}` }))} />
        <SelectField label="Warehouse" required value={m.warehouseId} onChange={(v) => setM({ ...m, warehouseId: v })} options={whs.map((w) => ({ value: w.id, label: w.name }))} />
        <NumberField label="Quantity" required error={qtyError || undefined} value={m.qty} onChange={(v) => setM({ ...m, qty: v })} hint={m.type === 'Adjustment' ? `Use a negative number to reduce. Current: ${current}` : `Current: ${current}`} />
        <TextArea label="Reason" required span2 value={m.reason} onChange={(v) => setM({ ...m, reason: v })} rows={2} />
      </div>
    </Modal>
  )
}
