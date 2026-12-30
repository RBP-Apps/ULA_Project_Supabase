'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { Plus, Search, Eye, Pencil, Trash2, BriefcaseBusiness, Lock, Download } from 'lucide-react'
import { PageHeader, MiniStat, EmptyBlock, DaysChip, ProgressBar, Chip, usePaged, Pager, useSort, confirmAction, reportSave, toast, useUserName, SerialBadge, RegDateCell, RegDateRangeFilter, matchesRegDate } from '../ui'
import { LotFormModal } from './LotFormModal'
import { ProcessActionButton } from '../ProcessAction'
import { useContracts, useLotSummaries, useBeneficiaries, useWorkOrders } from '@/lib/ula/data'
import { removeWhere, remove, logActivity } from '@/lib/ula/storage'
import { isLotAtRisk, isLotPastDue, ldLabel, fmtDate, fmtInrShort, downloadCsv, useSettings, ldRefundTracker, portfolioLdSummary, LD_REFUND_DEADLINE } from '@/lib/ula/workflow'
import { deleteFile } from '@/lib/ula/files'
import type { Lot, Beneficiary, WorkOrder } from '@/lib/ula/types'

const STATUS_FILTERS = ['All', 'Allotted', 'In Execution', 'Overdue', 'At risk', 'Commissioned'] as const

export function LotRegister() {
  const summaries = useLotSummaries()
  const contracts = useContracts()
  const bens = useBeneficiaries()
  const wos = useWorkOrders()
  const settings = useSettings()
  const user = useUserName()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<(typeof STATUS_FILTERS)[number]>('All')
  const [pkg, setPkg] = useState('')
  const [district, setDistrict] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [editing, setEditing] = useState<Lot | null | 'new'>(null)

  const districts = useMemo(() => Array.from(new Set(summaries.map((s) => s.lot.district).filter(Boolean))).sort(), [summaries])
  const cSerial = (contractId?: string) => {
    const c = contracts.find((x) => x.id === contractId)
    return c ? c.serialNo || c.id : undefined
  }

  const ldPortfolio = useMemo(
    () => portfolioLdSummary(contracts, summaries, bens, settings),
    [contracts, summaries, bens, settings]
  )

  const filtered = summaries.filter((s) => {
    const t = q.toLowerCase()
    const hit =
      !t ||
      [
        cSerial(s.lot.contractId),
        s.lot.serialNo,
        s.lot.id,
        s.lot.lotNo,
        s.lot.allotmentLetterNo,
        s.lot.district,
        s.lot.division,
        s.lot.circle,
      ].some((x) => x?.toLowerCase().includes(t))
    return hit && (status === 'All' || (status === 'At risk' ? isLotAtRisk(s) : s.status === status)) && (!pkg || s.lot.contractId === pkg) && (!district || s.lot.district === district) && matchesRegDate(s.lot.createdAt, fromDate, toDate)
  })
  const { sorted, header } = useSort(filtered, { key: 'created', dir: -1 }, (s, k) =>
    k === 'lot' ? s.lot.lotNo : k === 'created' ? s.lot.createdAt : k === 'd0' ? s.lot.allotmentDate : k === 'kw' ? s.kw : k === 'ld' ? s.ldAmount : s.dueDate
  )
  const paged = usePaged(sorted, 20)

  const totals = {
    lots: summaries.length,
    sites: summaries.reduce((a, s) => a + s.activeSites, 0),
    kw: summaries.reduce((a, s) => a + s.kw, 0),
    overdue: summaries.filter(isLotPastDue).length,
    atRisk: summaries.filter(isLotAtRisk).length,
    ldApplied: ldPortfolio.applied,
    ldAccrued: ldPortfolio.accrued,
    ldRefund: ldPortfolio.refundEligible,
    ldNet: ldPortfolio.net,
    commissioned: summaries.reduce((a, s) => a + s.commissioned, 0),
  }

  const deleteLot = (lot: Lot) => {
    if (lot.listLocked) return toast(`Lot ${lot.lotNo} cannot be deleted: its beneficiary list is locked.`, 'error')
    const list = bens.filter((b) => b.lotId === lot.id)
    const progressed = list.filter((b) => b.survey.status !== 'Pending' || b.dispatchId)
    if (progressed.length) {
      toast(`Lot ${lot.lotNo} cannot be deleted: ${progressed.length} beneficiary record(s) already have survey or dispatch data.`, 'error')
      return
    }
    if (!confirmAction(`Delete lot ${lot.lotNo} and its ${list.length} beneficiary record(s)? This cannot be undone.`)) return
    const ok =
      removeWhere<Beneficiary>('beneficiaries', (b) => b.lotId === lot.id) &&
      removeWhere<WorkOrder>('workOrders', (w) => w.lotId === lot.id) &&
      remove('lots', lot.id)
    if (lot.allotmentLetter) deleteFile(lot.allotmentLetter.id)
    if (reportSave(ok, `Lot ${lot.lotNo} deleted`)) logActivity(user, 'Lot', lot.id, `Lot ${lot.lotNo} deleted`)
  }

  const exportCsv = () => {
    downloadCsv('lot-register.csv', [
      ['Contract Serial No.', 'Lot Serial No.', 'Lot', 'Package', 'Letter no.', 'D0', 'D5', 'Due', 'One month from allotment', 'District', 'Circle', 'Division', 'Active Sites', 'kW', 'Value', 'Commissioned', 'Status', 'Unfinished LD', 'Accrued LD'],
      ...sorted.map((s) => [
        cSerial(s.lot.contractId) || '',
        s.lot.serialNo || s.lot.id,
        s.lot.lotNo,
        contracts.find((c) => c.id === s.lot.contractId)?.packageCode || '',
        s.lot.allotmentLetterNo,
        s.lot.allotmentDate,
        s.d5,
        s.dueDate,
        s.monthDueDate,
        s.lot.district,
        s.lot.circle,
        s.lot.division,
        s.activeSites,
        s.kw,
        Math.round(s.value),
        s.commissioned,
        s.status,
        ldLabel(s, (n) => String(Math.round(n))),
        Math.round(s.ldAccrued),
      ]),
    ])
  }

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="Project Setup · Stage 1"
        title="Lots & Beneficiaries"
        description="Lot register by package, circle and division. Each lot carries its own 30-day clock; the CSPDCL beneficiary list is imported and locked."
        actions={
          <>
            <button type="button" className="outline-btn" onClick={exportCsv} disabled={!summaries.length}>
              <Download className="w-4 h-4" /> Export
            </button>
            <button type="button" className="primary-btn" onClick={() => setEditing('new')}>
              <Plus className="w-4 h-4" /> Register lot
            </button>
          </>
        }
      />

      <div className="mini-stats">
        <MiniStat label="Lots" value={totals.lots} onClick={() => setStatus('All')} active={status === 'All'} />
        <MiniStat label="Active sites" value={totals.sites} hint={`${totals.kw.toLocaleString('en-IN')} kW (excl. dropped)`} />
        <MiniStat label="Commissioned sites" value={totals.commissioned} tone="good" onClick={() => setStatus('Commissioned')} active={status === 'Commissioned'} />
        <MiniStat label="Lots past due" value={totals.overdue} tone={totals.overdue ? 'bad' : undefined} onClick={() => setStatus('Overdue')} active={status === 'Overdue'} />
        <MiniStat label="Lots at risk" value={totals.atRisk} tone={totals.atRisk ? 'warn' : undefined} hint="Overdue or due within 7 days" onClick={() => setStatus('At risk')} active={status === 'At risk'} />
        <MiniStat label="LD (live, capped)" value={fmtInrShort(totals.ldApplied)} tone={totals.ldApplied ? 'bad' : undefined} hint={`${settings.sla.ldPercentPerWeek}% unfinished / wk · ${settings.sla.ldCapPercent}% cap`} />
        <MiniStat label="Accrued / Net LD" value={fmtInrShort(totals.ldNet)} tone={totals.ldNet ? 'warn' : 'good'} hint={`Accrued ${fmtInrShort(totals.ldAccrued)} · Refund ${fmtInrShort(totals.ldRefund)}`} />
      </div>

      <section className="card table-card">
        <div className="toolbar-row">
          <div className="search-box table-search grow">
            <Search className="w-4 h-4 text-slate-400" />
            <input placeholder="Search lot no., letter no., district, division…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="row">
            <select className="filter-select" value={pkg} onChange={(e) => setPkg(e.target.value)} aria-label="Package">
              <option value="">All packages</option>
              {contracts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.packageCode || c.contractName}
                </option>
              ))}
            </select>
            <select className="filter-select" value={district} onChange={(e) => setDistrict(e.target.value)} aria-label="District">
              <option value="">All districts</option>
              {districts.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <RegDateRangeFilter fromDate={fromDate} toDate={toDate} onFrom={setFromDate} onTo={setToDate} onClear={() => { setFromDate(''); setToDate('') }} />
            <select className="filter-select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
              {STATUS_FILTERS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {summaries.length === 0 ? (
          <EmptyBlock
            icon={BriefcaseBusiness}
            title="No lots registered"
            text="When CSPDCL issues an allotment letter, register the lot here and import its beneficiary list."
            action={
              <button type="button" className="primary-btn" onClick={() => setEditing('new')}>
                <Plus className="w-4 h-4" /> Register first lot
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Contract Serial No.</th>
                    <th>Lot Serial No.</th>
                    {header('created', 'Register Date')}
                    {header('lot', 'Lot No.')}
                    <th>Allotment Letter No.</th>
                    <th>Package Code</th>
                    <th>District</th>
                    <th>Circle</th>
                    <th>Division</th>
                    <th>Remarks</th>
                    {header('d0', 'D0 Allotment Date')}
                    <th>Allotment Letter</th>
                    <th>D5 Report</th>
                    {header('due', 'Due Date')}
                    <th>1 Month From D0</th>
                    <th>Days Left</th>
                    <th>Active Sites</th>
                    {header('kw', 'Capacity (kW)')}
                    <th>Dropped Sites</th>
                    <th>Value</th>
                    <th>Commissioned</th>
                    {header('ld', 'LD')}
                    <th>List Status</th>
                    <th>Work Orders</th>
                    <th className="text-right sticky-action-header">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map((s) => {
                    const c = contracts.find((x) => x.id === s.lot.contractId)
                    const pct = s.activeSites ? Math.round((s.commissioned / s.activeSites) * 100) : 0
                    const woCount = wos.filter((w) => w.lotId === s.lot.id).length
                    return (
                      <tr key={s.lot.id}>
                        <td data-label="Contract Serial No."><SerialBadge value={c?.serialNo || c?.id} fallback="—" /></td>
                        <td data-label="Lot Serial No."><SerialBadge value={s.lot.serialNo && !s.lot.serialNo.startsWith('CTR-') ? s.lot.serialNo : s.lot.id} fallback={s.lot.id} /></td>
                        <td data-label="Register Date"><RegDateCell value={s.lot.createdAt} /></td>
                        <td data-label="Lot No.">
                          <Link href={`/lots/${s.lot.id}`} className="cell-title">
                            <strong>{s.lot.lotNo}</strong>
                          </Link>
                        </td>
                        <td data-label="Allotment Letter No.">{s.lot.allotmentLetterNo || '—'}</td>
                        <td data-label="Package Code">{c?.packageCode || <span className="muted">—</span>}</td>
                        <td data-label="District">{s.lot.district || '—'}</td>
                        <td data-label="Circle">{s.lot.circle || '—'}</td>
                        <td data-label="Division">{s.lot.division || '—'}</td>
                        <td data-label="Remarks" style={{ maxWidth: 220, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{s.lot.remarks || '—'}</td>
                        <td data-label="D0 Allotment Date">{fmtDate(s.lot.allotmentDate)}</td>
                        <td data-label="Allotment Letter">
                          {s.lot.allotmentLetter ? (
                            <span style={{ color: '#097969', fontWeight: 600, fontSize: 11 }}>{s.lot.allotmentLetter.name}</span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td data-label="D5 Report">
                          {s.lot.feasibilityReportDate ? (
                            <Chip tone="good">Sent {fmtDate(s.lot.feasibilityReportDate)}</Chip>
                          ) : (
                            <span>{fmtDate(s.d5)}</span>
                          )}
                        </td>
                        <td data-label="Due Date"><strong>{fmtDate(s.dueDate)}</strong></td>
                        <td data-label="1 Month From D0">{fmtDate(s.monthDueDate)}</td>
                        <td data-label="Days Left"><DaysChip days={s.daysLeft} doneText={s.allCommissioned ? 'Completed' : undefined} /></td>
                        <td data-label="Active Sites" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{s.activeSites}</td>
                        <td data-label="Capacity (kW)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{s.kw}</td>
                        <td data-label="Dropped Sites" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{s.stageCounts.Dropped || 0}</td>
                        <td data-label="Value" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtInrShort(s.value)}</td>
                        <td data-label="Commissioned"><ProgressBar pct={pct} /></td>
                        <td data-label="LD">{s.ldWeeks ? <Chip tone="bad">{ldLabel(s, fmtInrShort)}</Chip> : '—'}</td>
                        <td data-label="List Status">
                          {s.lot.listLocked ? (
                            <Chip tone="good">
                              <Lock className="w-3 h-3" /> Locked
                            </Chip>
                          ) : (
                            <Chip tone="warn">{s.sites ? 'Not locked' : 'No list'}</Chip>
                          )}
                        </td>
                        <td data-label="Work Orders" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{woCount}</td>
                        <td data-label="Actions" className="text-right sticky-action-cell">
                          <div className="row-actions">
                            {!s.lot.listLocked ? (
                              <ProcessActionButton
                                status={s.sites === 0 ? 'blocked' : 'action-required'}
                                href={`/lots/${s.lot.id}?focus=${encodeURIComponent(s.lot.id)}`}
                                basePath="/lots"
                                responsibleRole="Project Coordinator"
                                reason={s.sites === 0 ? 'No beneficiaries imported' : 'Beneficiary list not locked'}
                                compact
                              />
                            ) : s.overdue ? (
                              <ProcessActionButton
                                status="overdue"
                                href={`/lots/${s.lot.id}?focus=${encodeURIComponent(s.lot.id)}`}
                                basePath="/lots"
                                responsibleRole="Project Head"
                                reason="Lot past commissioning due date"
                                dueDate={s.dueDate}
                                compact
                              />
                            ) : null}
                            <Link href={`/lots/${s.lot.id}`} className="action-icon-btn" title="Open lot">
                              <Eye className="w-3.5 h-3.5" />
                            </Link>
                            <button type="button" className="action-icon-btn" title="Edit lot" onClick={() => setEditing(s.lot)}>
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" className="action-icon-btn danger" title="Delete lot" onClick={() => deleteLot(s.lot)}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {filtered.length === 0 && <EmptyBlock title="No lots match these filters" />}
            </div>
            <Pager {...paged} />
          </>
        )}
      </section>

      <LdRefundSection />

      {editing && <LotFormModal initial={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

/** Sec-4 cl. 8.1: LD on a delayed lot is refunded if it and the next lot both finish on time (till 30.04.2027). */
function LdRefundSection() {
  const summaries = useLotSummaries()
  const bens = useBeneficiaries()
  const settings = useSettings()
  const rows = ldRefundTracker(summaries, bens, settings)
  if (!rows.length) return null
  return (
    <section className="card table-card" style={{ marginTop: 16 }}>
      <div className="toolbar-row">
        <div>
          <strong style={{ fontSize: 13 }}>LD catch-up tracker</strong>
          <p className="muted" style={{ fontSize: 10, margin: '3px 0 0' }}>
            LD on a delayed lot is refundable when the next lot of the same package finishes on time (until {fmtDate(LD_REFUND_DEADLINE)}).
          </p>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Delayed Lot</th>
              <th>Accrued LD</th>
              <th>Unfinished LD</th>
              <th>Completed</th>
              <th>Next Lot</th>
              <th>Next Lot Due Date</th>
              <th>Refund Status</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.lot.lot.id}>
                <td data-label="Delayed Lot" className="strong-cell">{r.lot.lot.lotNo}</td>
                <td data-label="Accrued LD">{fmtInrShort(r.lot.ldAccrued)}</td>
                <td data-label="Unfinished LD">{ldLabel(r.lot, fmtInrShort)}</td>
                <td data-label="Completed">{r.completedOn ? fmtDate(r.completedOn) : '—'}</td>
                <td data-label="Next Lot">{r.nextLot ? r.nextLot.lot.lotNo : '—'}</td>
                <td data-label="Next Lot Due Date">{r.nextLot ? fmtDate(r.nextLot.dueDate) : '—'}</td>
                <td data-label="Refund Status">
                  <Chip tone={r.status === 'Refund eligible' ? 'good' : r.status === 'Not eligible' ? 'bad' : 'warn'}>{r.status}</Chip>
                </td>
                <td data-label="Reason" style={{ maxWidth: 280, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{r.reason || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
