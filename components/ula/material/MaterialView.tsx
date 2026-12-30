'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ShoppingCart, PackageCheck, Send, Boxes } from 'lucide-react'
import { PageHeader, Tabs, MiniStat, EmptyBlock, Chip, Modal, NoteBanner, GateBox, CheckField, toast, DaysChip } from '../ui'
import { useLots, useBeneficiaries, useBomTemplates, useStockMoves, useDispatches, usePurchaseOrders, useItems, useWarehouses, useStockMinLevels } from '@/lib/ula/data'
import { patchAsync } from '@/lib/ula/storage'
import { addDays, today, daysBetween, fmtDate, fmtDateTime, nowIso, useSettings, downloadCsv } from '@/lib/ula/workflow'
import type { Lot, PurchaseOrder } from '@/lib/ula/types'
import { isLotShort, isOnOrder, isOpenPo, lotBomRows, lowStock, materialReadiness, materialReadyProblems, missingKwText, planLots } from './stock'
import { PurchaseOrdersTab, PoFormModal } from './PurchaseOrders'
import { StockTab } from './StockTab'
import { IpReturnsTab, StockCountTab, TransfersTab } from './StockRegisters'

const TABS = ['Lot BOM', 'Purchase Orders', 'Stock', 'Transfers', 'IP Returns', 'Stock Count', 'Material Ready'] as const
type Tab = (typeof TABS)[number]

export function MaterialView() {
  const [tab, setTab] = useState<Tab>('Lot BOM')
  const lots = useLots()
  const bens = useBeneficiaries()
  const boms = useBomTemplates()
  const moves = useStockMoves()
  const dispatches = useDispatches()
  const pos = usePurchaseOrders()

  // A lot is short when material is missing or a size has no BOM, so its need is unknown
  const shortLots = useMemo(() => [...planLots(lots, bens, boms, moves, dispatches, pos).values()].filter(isLotShort).length, [lots, bens, boms, moves, dispatches, pos])
  const minLevels = useStockMinLevels()
  const low = useMemo(() => lowStock(moves, minLevels), [moves, minLevels])
  const t = today()
  const openPos = pos.filter(isOpenPo)
  const atRisk = openPos.filter((p) => p.expectedDate && p.expectedDate < t && isOnOrder(p))

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="Execution · Stage 4"
        title="Material Planning & Purchase"
        description="Lot BOM from the 1 kW / 2 kW mix, stock by warehouse, shortfall → purchase request → PO → pre-dispatch inspection → GRN, then Material Ready to Dispatch and Project."
      />
      <div className="mini-stats">
        <MiniStat label="Lots with shortfall" value={shortLots} tone={shortLots ? 'bad' : undefined} hint="Material short or BOM missing" onClick={() => setTab('Lot BOM')} />
        <MiniStat label="Open requests / POs" value={openPos.length} onClick={() => setTab('Purchase Orders')} />
        <MiniStat label="POs past expected date" value={atRisk.length} tone={atRisk.length ? 'warn' : undefined} hint="Delivery date at risk" onClick={() => setTab('Purchase Orders')} />
        <MiniStat label="Below minimum stock" value={low.length} tone={low.length ? 'bad' : undefined} onClick={() => setTab('Stock')} />
        <MiniStat label="Material Ready sent" value={`${lots.filter((l) => l.materialReadyAt).length} / ${lots.length}`} tone="good" onClick={() => setTab('Material Ready')} />
      </div>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'Lot BOM' && <LotBomTab />}
      {tab === 'Purchase Orders' && <PurchaseOrdersTab />}
      {tab === 'Stock' && <StockTab />}
      {tab === 'Transfers' && <TransfersTab />}
      {tab === 'IP Returns' && <IpReturnsTab />}
      {tab === 'Stock Count' && <StockCountTab />}
      {tab === 'Material Ready' && <MaterialReadyTab />}
    </div>
  )
}

// ---------------- Lot BOM ----------------

function LotBomTab() {
  const lots = useLots()
  const bens = useBeneficiaries()
  const boms = useBomTemplates()
  const moves = useStockMoves()
  const dispatches = useDispatches()
  const pos = usePurchaseOrders()
  const items = useItems()
  const whs = useWarehouses()
  const [lotId, setLotId] = useState('')
  const [wh, setWh] = useState('')
  const [request, setRequest] = useState<PurchaseOrder | null>(null)

  const lot = lots.find((l) => l.id === lotId) || lots[0]
  const data = useMemo(() => (lot ? lotBomRows(lot, lots, bens, boms, moves, dispatches, pos, wh) : null), [lot, lots, bens, boms, moves, dispatches, pos, wh])

  if (!lots.length) return <EmptyBlock icon={Boxes} title="No lots yet" text="The lot BOM is built as soon as a lot and its beneficiary list exist (D0)." />
  if (!lot || !data) return null

  const itemName = (c: string) => items.find((i) => i.code === c)?.name || c
  const shortRows = data.rows.filter((r) => r.shortfall > 0)
  const flagged = shortRows.length > 0 && daysBetween(lot.allotmentDate, today()) >= 1

  const raise = () => {
    setRequest({
      id: '',
      poNo: '',
      lotId: lot.id,
      vendor: '',
      lines: shortRows.map((r) => ({ itemCode: r.itemCode, qty: r.shortfall, rate: 0 })),
      raisedAt: '',
      expectedDate: '',
      status: 'Requested',
      remarks: `Shortfall for lot ${lot.lotNo}`,
    })
  }

  return (
    <div className="stack">
      <section className="card table-card">
        <div className="toolbar-row">
          <div className="row">
            <select className="filter-select" value={lot.id} onChange={(e) => setLotId(e.target.value)} aria-label="Lot">
              {lots.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.lotNo} · {l.district}
                </option>
              ))}
            </select>
            <select className="filter-select" value={wh} onChange={(e) => setWh(e.target.value)} aria-label="Warehouse">
              <option value="">Stock: all warehouses</option>
              {whs.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <span className="muted" style={{ fontSize: 11 }}>
              {data.sites} active site(s){data.fromCapacityMix ? ' (from D0 allotted capacity mix)' : ''} · D0 {fmtDate(lot.allotmentDate)}
            </span>
          </div>
          <div className="row">
            <button
              type="button"
              className="outline-btn"
              disabled={!data.rows.length}
              onClick={() =>
                downloadCsv(`${lot.lotNo}-bom.csv`, [
                  ['Item', 'Name', 'Required', 'Dispatched', 'Remaining', 'Stock', 'Kept for this lot', 'On order', 'Shortfall'],
                  ...data.rows.map((r) => [r.itemCode, itemName(r.itemCode), r.required, r.dispatched, r.remaining, r.stock, r.reserved, r.onOrder, r.shortfall]),
                ])
              }
            >
              Export
            </button>
            <button type="button" className="primary-btn" disabled={!shortRows.length} onClick={raise}>
              <ShoppingCart className="w-4 h-4" /> Raise purchase request for shortfall
            </button>
          </div>
        </div>
        <div style={{ padding: '12px 18px 0' }} className="stack">
          {data.missingKw.length > 0 && (
            <div className="gate-box bad">
              <strong>
                <AlertTriangle className="w-4 h-4" /> {missingKwText(data.missingKw)} — those sites are not counted.{' '}
                <Link href="/settings" className="underline">
                  Define templates in Settings
                </Link>
              </strong>
            </div>
          )}
          {flagged && (
            <div className="gate-box bad">
              <strong>
                <AlertTriangle className="w-4 h-4" /> Shortfall on {shortRows.length} item(s) — flagged from D1 ({fmtDate(addDays(lot.allotmentDate, 1))}).
              </strong>
            </div>
          )}
        </div>
        {data.rows.length === 0 ? (
          <EmptyBlock title="Nothing to plan" text={data.sites ? 'No BOM template matches the site sizes in this lot.' : 'This lot has no active beneficiaries.'} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Item Code</th>
                  <th>Item Name</th>
                  <th>Required (lot)</th>
                  <th>Dispatched</th>
                  <th>Remaining Need</th>
                  <th>In Stock</th>
                  <th>Kept for This Lot</th>
                  <th>On Order</th>
                  <th>Shortfall</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.itemCode}>
                    <td data-label="Item Code"><strong>{r.itemCode}</strong></td>
                    <td data-label="Item Name">{itemName(r.itemCode)}</td>
                    <td data-label="Required (lot)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.required}</td>
                    <td data-label="Dispatched" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.dispatched}</td>
                    <td data-label="Remaining Need" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.remaining}</td>
                    <td data-label="In Stock" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.stock}</td>
                    <td data-label="Kept for This Lot" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.reserved}</td>
                    <td data-label="On Order" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.onOrder}</td>
                    <td data-label="Shortfall">{r.shortfall > 0 ? <Chip tone="bad">{r.shortfall}</Chip> : <Chip tone="good">Covered</Chip>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pager">The same stock is never counted for two lots: lots with Material Ready come first, then the oldest allotment date. On Order counts raised POs only, not purchase requests.</div>
      </section>
      {request && <PoFormModal initial={request} onClose={() => setRequest(null)} />}
    </div>
  )
}

// ---------------- Material Ready ----------------

function MaterialReadyTab() {
  const lots = useLots()
  const bens = useBeneficiaries()
  const boms = useBomTemplates()
  const moves = useStockMoves()
  const settings = useSettings()
  const [sending, setSending] = useState<Lot | null>(null)

  if (!lots.length) return <EmptyBlock icon={PackageCheck} title="No lots yet" />

  return (
    <section className="card table-card">
      <div className="toolbar-row">
        <strong style={{ fontSize: 13 }}>Material Ready per lot</strong>
        <span className="muted" style={{ fontSize: 11 }}>
          Target D{settings.sla.materialReadyTargetDay} · stock checked across all warehouses
        </span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Lot No.</th>
              <th>District</th>
              <th>Undispatched Sites</th>
              <th>Design-approved (part-lot)</th>
              <th>Full Lot Covered</th>
              <th>Part-lot Covered</th>
              <th>Target Date</th>
              <th>Days Left</th>
              <th>Status</th>
              <th>Sent At</th>
              <th className="text-right sticky-action-header">Action</th>
            </tr>
          </thead>
          <tbody>
            {[...lots].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '') || (b.id || '').localeCompare(a.id || '')).map((l) => {
              const r = materialReadiness(l, lots, bens, boms, moves)
              const target = addDays(l.allotmentDate, settings.sla.materialReadyTargetDay)
              return (
                <tr key={l.id}>
                  <td data-label="Lot No." className="strong-cell">
                    <Link href={`/lots/${l.id}`}>{l.lotNo}</Link>
                  </td>
                  <td data-label="District">{l.district || '—'}</td>
                  <td data-label="Undispatched Sites" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.full.sites}</td>
                  <td data-label="Design-approved (part-lot)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.part.sites}</td>
                  <td data-label="Full Lot Covered"><Coverage scope={r.full} /></td>
                  <td data-label="Part-lot Covered"><Coverage scope={r.part} /></td>
                  <td data-label="Target Date">{fmtDate(target)}</td>
                  <td data-label="Days Left">{l.materialReadyAt ? '—' : <DaysChip days={daysBetween(today(), target)} />}</td>
                  <td data-label="Status">
                    {l.materialReadyAt ? (
                      <Chip tone="good">{l.materialReadyPartial ? 'Part-lot' : 'Full lot'}</Chip>
                    ) : (
                      <Chip tone="warn">Not sent</Chip>
                    )}
                  </td>
                  <td data-label="Sent At">{l.materialReadyAt ? fmtDateTime(l.materialReadyAt) : '—'}</td>
                  <td data-label="Action" className="text-right sticky-action-cell">
                    <button type="button" className="primary-btn btn-sm" disabled={!!l.materialReadyAt && !l.materialReadyPartial} onClick={() => setSending(l)}>
                      <Send className="w-3 h-3" /> {l.materialReadyAt ? 'Upgrade to full' : 'Send Material Ready'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {sending && <MaterialReadyModal lot={sending} onClose={() => setSending(null)} />}
    </section>
  )
}

/** Never "Yes" while a size has no approved BOM: its material cannot be checked. */
function Coverage({ scope }: { scope: { sites: number; short: unknown[]; missingKw: number[] } }) {
  if (!scope.sites) return <>—</>
  if (scope.missingKw.length) return <Chip tone="bad">Not ready: {missingKwText(scope.missingKw)}</Chip>
  if (scope.short.length) return <Chip tone="bad">Not ready: {scope.short.length} item(s) short</Chip>
  return <Chip tone="good">Yes</Chip>
}

function MaterialReadyModal({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  const bens = useBeneficiaries()
  const boms = useBomTemplates()
  const moves = useStockMoves()
  const lots = useLots()
  const r = materialReadiness(lot, lots, bens, boms, moves)
  const [partial, setPartial] = useState(r.full.short.length > 0 || r.full.missingKw.length > 0)
  const [sending, setSending] = useState(false)
  const scope = partial ? r.part : r.full
  const missing = materialReadyProblems(lot, partial, r)

  const send = async () => {
    if (missing.length || sending) return
    setSending(true)
    try {
      const ok = await patchAsync<Lot>('lots', lot.id, (l) => ({ ...l, materialReadyAt: nowIso(), materialReadyPartial: partial }))
      if (ok) {
        toast(`Material Ready sent for ${lot.lotNo} (${partial ? 'part-lot' : 'full lot'}) to Dispatch and Project`, 'success')
        onClose()
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal
      size="narrow"
      eyebrow={`Lot ${lot.lotNo}`}
      title="Send Material Ready"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose} disabled={sending}>
            Cancel
          </button>
          <button type="button" className="primary-btn" disabled={missing.length > 0 || sending} onClick={() => void send()}>
            <Send className="w-4 h-4" /> {sending ? 'Sending…' : 'Send'}
          </button>
        </>
      }
    >
      <NoteBanner>Material Ready notifies Dispatch and Project that stock covers the scope below. Dispatch plans can be made only after it is sent.</NoteBanner>
      <CheckField label={`Part-lot only (${r.part.sites} design-approved site(s))`} checked={partial} onChange={setPartial} />
      <GateBox missing={missing} okText={`Stock covers ${scope.sites} site(s)`} title="Cannot send yet" />
    </Modal>
  )
}
