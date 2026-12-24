'use client'

import React, { useMemo, useState } from 'react'
import { WalletCards, Search, Download, FolderOpen, Ban } from 'lucide-react'
import { PageHeader, MiniStat, Tabs, EmptyBlock, Chip, NoteBanner, usePaged, Pager, SerialBadge, RegDateCell, RegDateRangeFilter, matchesRegDate } from '../ui'
import { useBeneficiaries, useLots, useContracts } from '@/lib/ula/data'
import { useCollection } from '@/lib/ula/storage'
import { useSettings, lotDistrictShareTotals, fmtDate, fmtInr, fmtInrShort, downloadCsv, today } from '@/lib/ula/workflow'
import type { PaymentFollowUp, Docket } from '@/lib/ula/types'
import { paymentStats } from './payment-logic'
import { PaymentModal } from './PaymentModal'

const TABS = ['Open files', 'Weekly follow-up', 'Closed'] as const
type Tab = (typeof TABS)[number]

export function PaymentTrackerView() {
  const payments = useCollection<PaymentFollowUp>('payments')
  const dockets = useCollection<Docket>('dockets')
  const lots = useLots()
  const bens = useBeneficiaries()
  const contracts = useContracts()
  const settings = useSettings()
  const [tab, setTab] = useState<Tab>('Open files')
  const [q, setQ] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const rows = useMemo(
    () =>
      payments.map((p) => {
        const lot = lots.find((l) => l.id === p.lotId)
        const docket = dockets.find((d) => d.lotId === p.lotId)
        const ds = lot ? lotDistrictShareTotals(lot.id, bens) : { applicable: 0, received: 0, pending: 0, count: 0, receivedCount: 0, partialCount: 0, pendingCount: 0 }
        return { p, lot, docket, ds, s: paymentStats(p, docket, settings.sla.paymentIdleDays) }
      }),
    [payments, lots, bens, dockets, settings.sla.paymentIdleDays]
  )
  const openRows = rows.filter((r) => !r.p.closed)
  const idle = openRows.filter((r) => r.s.idle)
  const closed = rows.filter((r) => r.p.closed)
  const totals = {
    expected: openRows.reduce((a, r) => a + r.s.expected, 0),
    outstanding: openRows.reduce((a, r) => a + r.s.outstanding, 0),
    received: rows.reduce((a, r) => a + r.s.net, 0),
    cfa: openRows.reduce((a, r) => a + r.s.bySource['CFA (MNRE)'].outstanding, 0),
    sfa: openRows.reduce((a, r) => a + r.s.bySource['SFA + District share (CSPDCL)'].outstanding, 0),
  }

  const base = tab === 'Open files' ? openRows : tab === 'Closed' ? closed : [...openRows].sort((a, b) => b.s.idleDays - a.s.idleDays)
  const filtered = base
    .filter((r) => {
      const t = q.toLowerCase()
      return (
        (!t || [contracts.find((c) => c.id === r.lot?.contractId)?.serialNo, r.p.serialNo, r.p.id, r.lot?.lotNo, r.lot?.district, r.docket?.invoiceNo, r.s.desk].some((x) => x?.toLowerCase().includes(t))) &&
        matchesRegDate(r.p.createdAt || r.lot?.createdAt, fromDate, toDate)
      )
    })
    .sort((a, b) => (b.p.createdAt || b.lot?.createdAt || '').localeCompare(a.p.createdAt || a.lot?.createdAt || ''))
  const paged = usePaged(filtered, 20)

  const exportFollowUp = () =>
    downloadCsv(`payment-follow-up-${today()}.csv`, [
      ['Lot', 'District', 'Invoice', 'Current desk', 'Last action', 'Idle days', 'Expected', 'Received (gross)', 'Outstanding', 'CFA outstanding', 'SFA+district outstanding', 'Open queries'],
      ...filtered.map((r) => [
        r.lot?.lotNo,
        r.lot?.district,
        r.docket?.invoiceNo,
        r.s.desk,
        r.s.lastActivity,
        r.s.idleDays,
        Math.round(r.s.expected),
        Math.round(r.s.gross),
        Math.round(r.s.outstanding),
        Math.round(r.s.bySource['CFA (MNRE)'].outstanding),
        Math.round(r.s.bySource['SFA + District share (CSPDCL)'].outstanding),
        r.s.openQueries,
      ]),
    ])

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="Billing & Payment · Stage 13"
        title="Payment Tracker"
        description="Follow each lot's payment after docket submission: CFA from MNRE and SFA + district share from CSPDCL, file movement between desks, queries, receipts with TDS / LD deductions."
        actions={
          <button type="button" className="outline-btn" onClick={exportFollowUp} disabled={!filtered.length}>
            <Download className="w-4 h-4" /> {tab === 'Weekly follow-up' ? 'Follow-up list' : 'Export'}
          </button>
        }
      />

      <NoteBanner>
        <Ban className="w-3.5 h-3.5 inline mr-1" />
        Receipts are recorded only from MNRE (CFA) and CSPDCL (SFA + district share), per lot. No money may be collected from beneficiaries (Sec-1 cl. 2.4), so there is no beneficiary-level receipt entry.
      </NoteBanner>

      <div className="mini-stats" style={{ marginTop: 14 }}>
        <MiniStat label="Open payment files" value={openRows.length} onClick={() => setTab('Open files')} active={tab === 'Open files'} />
        <MiniStat label="Outstanding" value={fmtInrShort(totals.outstanding)} tone={totals.outstanding ? 'warn' : undefined} hint={`of ${fmtInrShort(totals.expected)} expected`} />
        <MiniStat label="Due from MNRE (CFA)" value={fmtInrShort(totals.cfa)} />
        <MiniStat label="Due from CSPDCL" value={fmtInrShort(totals.sfa)} hint="SFA + district share" />
        <MiniStat label={`Idle > ${settings.sla.paymentIdleDays} days`} value={idle.length} tone={idle.length ? 'bad' : undefined} onClick={() => setTab('Weekly follow-up')} active={tab === 'Weekly follow-up'} />
        <MiniStat label="Net received (all)" value={fmtInrShort(totals.received)} tone="good" />
      </div>

      <Tabs tabs={TABS} value={tab} onChange={setTab} counts={{ 'Open files': openRows.length, 'Weekly follow-up': idle.length, Closed: closed.length }} />

      <section className="card table-card">
        <div className="toolbar-row">
          <div className="search-box table-search grow">
            <Search className="w-4 h-4 text-slate-400" />
            <input placeholder="Search serial no., lot, district, invoice no., desk…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="row">
            <RegDateRangeFilter fromDate={fromDate} toDate={toDate} onFrom={setFromDate} onTo={setToDate} onClear={() => { setFromDate(''); setToDate('') }} />
          </div>
        </div>
        {payments.length === 0 ? (
          <EmptyBlock icon={WalletCards} title="No payment files yet" text="A payment file opens automatically when a lot docket is recorded as submitted in Lot Docket & Billing." />
        ) : filtered.length === 0 ? (
          <EmptyBlock title="Nothing in this view" />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Serial No.</th>
                    <th>Register Date</th>
                    <th>Lot No.</th>
                    <th>Package Code</th>
                    <th>Invoice No.</th>
                    <th>Expected</th>
                    <th>Received (gross)</th>
                    <th>Latest UTR</th>
                    <th>Deductions</th>
                    <th>District Share (Tracked)</th>
                    <th>Outstanding</th>
                    <th>Current Desk</th>
                    <th>Open Queries</th>
                    <th>Last Action</th>
                    <th>Idle Days</th>
                    <th className="text-right sticky-action-header">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map(({ p, lot, docket, ds, s }) => (
                    <tr key={p.id}>
                      <td data-label="Serial No."><SerialBadge value={contracts.find((c) => c.id === lot?.contractId)?.serialNo || contracts.find((c) => c.id === lot?.contractId)?.id || p.serialNo} fallback={p.id} /></td>
                      <td data-label="Register Date"><RegDateCell value={p.createdAt || lot?.createdAt} /></td>
                      <td data-label="Lot No."><strong>{lot?.lotNo || 'Deleted lot'}</strong></td>
                      <td data-label="Package Code">{contracts.find((c) => c.id === lot?.contractId)?.packageCode || '—'}</td>
                      <td data-label="Invoice No.">{docket?.invoiceNo || '—'}</td>
                      <td data-label="Expected" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtInr(s.expected)}</td>
                      <td data-label="Received (gross)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtInr(s.gross)}</td>
                      <td data-label="Latest UTR">{p.receipts.length > 0 && p.receipts[p.receipts.length - 1].utr ? p.receipts[p.receipts.length - 1].utr : '—'}</td>
                      <td data-label="Deductions" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{s.deductions ? fmtInr(s.deductions) : '—'}</td>
                      <td data-label="District Share (Tracked)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }} title="Sub-breakdown synced from beneficiary records (NOT double-counted in lot expected/received totals)">
                        {ds.count > 0 ? `${fmtInrShort(ds.received)} / ${fmtInrShort(ds.applicable)}` : '—'}
                      </td>
                      <td data-label="Outstanding">{p.closed ? <Chip tone="good">Closed</Chip> : <Chip tone={s.outstanding > 0 ? 'warn' : 'good'}>{fmtInr(s.outstanding)}</Chip>}</td>
                      <td data-label="Current Desk">{s.desk || '—'}</td>
                      <td data-label="Open Queries">{s.openQueries > 0 ? <Chip tone="warn">{s.openQueries}</Chip> : '0'}</td>
                      <td data-label="Last Action">{fmtDate(s.lastActivity)}</td>
                      <td data-label="Idle Days">{!p.closed ? (s.idle ? <Chip tone="bad">{s.idleDays}d</Chip> : `${s.idleDays}d`) : '—'}</td>
                      <td data-label="Action" className="text-right sticky-action-cell">
                        <button type="button" className="outline-btn btn-sm" onClick={() => setOpen(p.id)}>
                          <FolderOpen className="w-3 h-3" /> Open file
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
      </section>

      {open && <PaymentModal id={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
