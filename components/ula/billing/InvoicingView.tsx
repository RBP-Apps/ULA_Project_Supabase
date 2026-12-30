'use client'

import React, { useMemo, useState } from 'react'
import { WalletCards, FolderOpen, Search, Download } from 'lucide-react'
import { PageHeader, MiniStat, EmptyBlock, Chip, ProgressBar, usePaged, Pager, Tabs, SerialBadge, RegDateCell, RegDateRangeFilter, matchesRegDate } from '../ui'
import { useLots, useBeneficiaries, usePurchaseOrders, useDispatches, useContracts } from '@/lib/ula/data'
import { useCollection } from '@/lib/ula/storage'
import { indiaDay, useSettings, fmtDate, fmtInrShort, downloadCsv } from '@/lib/ula/workflow'
import type { Docket } from '@/lib/ula/types'
import { lotBilling } from './docket-logic'
import { DocketModal } from './DocketModal'

const TABS = ['All lots', 'Ready to bill', 'Docket late', 'Submitted'] as const
type Tab = (typeof TABS)[number]

export function InvoicingView() {
  const lots = useLots()
  const bens = useBeneficiaries()
  const pos = usePurchaseOrders()
  const dispatches = useDispatches()
  const contracts = useContracts()
  const dockets = useCollection<Docket>('dockets')
  const settings = useSettings()
  const [tab, setTab] = useState<Tab>('All lots')
  const [q, setQ] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const rows = useMemo(
    () =>
      lots.map((lot) => {
        const docket = dockets.find((d) => d.lotId === lot.id)
        return { lot, docket, billing: lotBilling(lot, bens, pos, dispatches, settings, docket, contracts.find((c) => c.id === lot.contractId)) }
      }),
    [lots, bens, pos, dispatches, settings, dockets, contracts]
  )

  const ready = rows.filter((r) => r.billing.gateOpen && r.docket?.status !== 'Submitted')
  const late = rows.filter((r) => r.billing.docketLate)
  const submitted = rows.filter((r) => r.docket?.status === 'Submitted')
  const billedValue = submitted.reduce((a, r) => a + (r.docket?.invoiceAmount || 0), 0)

  const base = tab === 'Ready to bill' ? ready : tab === 'Docket late' ? late : tab === 'Submitted' ? submitted : rows
  const filtered = base
    .filter((r) => {
      const t = q.toLowerCase()
      return (
        (!t || [contracts.find((c) => c.id === r.lot.contractId)?.serialNo, r.docket?.serialNo, r.lot.serialNo, r.lot.id, r.lot.lotNo, r.lot.district, r.docket?.invoiceNo, r.docket?.inwardNo].some((x) => x?.toLowerCase().includes(t))) &&
        matchesRegDate(r.docket?.createdAt || r.lot.createdAt, fromDate, toDate)
      )
    })
    .sort((a, b) => (b.docket?.createdAt || b.lot.createdAt || '').localeCompare(a.docket?.createdAt || a.lot.createdAt || ''))
  const paged = usePaged(filtered, 20)

  const exportCsv = () =>
    downloadCsv('lot-dockets.csv', [
      ['Lot', 'District', 'Sites', 'Commissioned', 'Checklist %', 'Lot value', 'Docket status', 'Invoice no.', 'Invoice date', 'Amount', 'GST %', 'Inward no.', 'Submitted', 'Office'],
      ...filtered.map((r) => [
        r.lot.lotNo,
        r.lot.district,
        r.billing.summary.activeSites,
        r.billing.summary.commissioned,
        r.billing.avgPct,
        Math.round(r.billing.summary.value),
        r.docket?.status || 'Not started',
        r.docket?.invoiceNo,
        r.docket?.invoiceDate,
        r.docket?.invoiceAmount,
        r.docket?.gstPercent,
        r.docket?.inwardNo,
        indiaDay(r.docket?.submittedAt),
        r.docket?.office,
      ]),
    ])

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="Billing & Payment · Stage 12"
        title="Lot Docket & Billing"
        description="One invoice and one hard-bound docket (original + 2 copies) per lot. A lot can be billed only when every beneficiary is commissioned and its 22-item checklist is complete."
        actions={
          <button type="button" className="outline-btn" onClick={exportCsv} disabled={!filtered.length}>
            <Download className="w-4 h-4" /> Export
          </button>
        }
      />

      <div className="mini-stats">
        <MiniStat label="Lots" value={rows.length} onClick={() => setTab('All lots')} active={tab === 'All lots'} />
        <MiniStat label="Ready to bill" value={ready.length} tone={ready.length ? 'good' : undefined} onClick={() => setTab('Ready to bill')} active={tab === 'Ready to bill'} />
        <MiniStat label="Docket late" value={late.length} tone={late.length ? 'bad' : undefined} hint={`> ${settings.sla.docketDays} days after last commissioning`} onClick={() => setTab('Docket late')} active={tab === 'Docket late'} />
        <MiniStat label="Dockets submitted" value={submitted.length} hint={fmtInrShort(billedValue) + ' billed (excl. GST)'} onClick={() => setTab('Submitted')} active={tab === 'Submitted'} />
      </div>

      <Tabs tabs={TABS} value={tab} onChange={setTab} counts={{ 'All lots': rows.length, 'Ready to bill': ready.length, 'Docket late': late.length, Submitted: submitted.length }} />

      <section className="card table-card">
        <div className="toolbar-row">
          <div className="search-box table-search grow">
            <Search className="w-4 h-4 text-slate-400" />
            <input placeholder="Search serial no., lot, district, invoice no., inward no.…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="row">
            <RegDateRangeFilter fromDate={fromDate} toDate={toDate} onFrom={setFromDate} onTo={setToDate} onClear={() => { setFromDate(''); setToDate('') }} />
          </div>
        </div>
        {rows.length === 0 ? (
          <EmptyBlock icon={WalletCards} title="No lots yet" text="Lots appear here once registered in Lots & Beneficiaries." />
        ) : filtered.length === 0 ? (
          <EmptyBlock title="No lots in this view" />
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
                    <th>District</th>
                    <th>Sites</th>
                    <th>Commissioned</th>
                    <th>Billing Checklist</th>
                    <th>Lot Value</th>
                    <th>Billing Gate</th>
                    <th>Docket Status</th>
                    <th>Invoice No.</th>
                    <th>Invoice Amount</th>
                    <th>Inward No.</th>
                    <th>Submitted Date</th>
                    <th>Office</th>
                    <th className="text-right sticky-action-header">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map(({ lot, docket, billing }) => {
                    const s = billing.summary
                    const pct = s.activeSites ? Math.round((s.commissioned / s.activeSites) * 100) : 0
                    const pkgCode = contracts.find((c) => c.id === lot.contractId)?.packageCode
                    return (
                      <tr key={lot.id}>
                        <td data-label="Serial No."><SerialBadge value={contracts.find((c) => c.id === lot.contractId)?.serialNo || contracts.find((c) => c.id === lot.contractId)?.id || docket?.serialNo || lot.serialNo} fallback={docket?.id || lot.id} /></td>
                        <td data-label="Register Date"><RegDateCell value={docket?.createdAt || lot.createdAt} /></td>
                        <td data-label="Lot No."><strong>{lot.lotNo}</strong></td>
                        <td data-label="Package Code">{pkgCode || '—'}</td>
                        <td data-label="District">{lot.district || '—'}</td>
                        <td data-label="Sites" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{s.activeSites}</td>
                        <td data-label="Commissioned"><ProgressBar pct={pct} /></td>
                        <td data-label="Billing Checklist"><ProgressBar pct={billing.avgPct} /></td>
                        <td data-label="Lot Value" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtInrShort(s.value)}</td>
                        <td data-label="Billing Gate">
                          {billing.gateOpen ? (
                            <Chip tone="good">Open</Chip>
                          ) : !s.activeSites ? (
                            <Chip>No sites</Chip>
                          ) : !s.allCommissioned ? (
                            <Chip tone="warn">{s.activeSites - s.commissioned} not commissioned</Chip>
                          ) : (
                            <Chip tone="warn">{billing.incomplete.length} site(s) incomplete</Chip>
                          )}
                        </td>
                        <td data-label="Docket Status">
                          {docket?.status === 'Submitted' ? (
                            <Chip tone="good">Submitted</Chip>
                          ) : billing.docketLate ? (
                            <Chip tone="bad">Late — due {fmtDate(billing.docketDue)}</Chip>
                          ) : docket ? (
                            <Chip tone="info">{docket.status}</Chip>
                          ) : billing.docketDue ? (
                            <Chip tone="warn">Due {fmtDate(billing.docketDue)}</Chip>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                        <td data-label="Invoice No.">{docket?.invoiceNo || '—'}</td>
                        <td data-label="Invoice Amount" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{docket?.invoiceAmount ? `₹${Math.round(docket.invoiceAmount).toLocaleString('en-IN')}` : '—'}</td>
                        <td data-label="Inward No.">{docket?.inwardNo || '—'}</td>
                        <td data-label="Submitted Date">{docket?.submittedAt ? fmtDate(docket.submittedAt) : '—'}</td>
                        <td data-label="Office">{docket?.office || '—'}</td>
                        <td data-label="Action" className="text-right sticky-action-cell">
                          <button type="button" className={billing.gateOpen && docket?.status !== 'Submitted' ? 'primary-btn btn-sm' : 'outline-btn btn-sm'} onClick={() => setOpen(lot.id)}>
                            <FolderOpen className="w-3 h-3" /> {docket?.status === 'Submitted' ? 'View docket' : billing.gateOpen ? 'Build docket' : 'Check gate'}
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
      </section>

      {open && <DocketModal lotId={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
