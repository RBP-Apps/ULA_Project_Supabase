'use client'

import React, { useMemo, useState } from 'react'
import { Plus, Search, Eye, Pencil, CheckCircle2, XCircle, Lock, Trash2, ClipboardList, Download, AlertTriangle } from 'lucide-react'
import { PageHeader, MiniStat, EmptyBlock, Chip, DaysChip, ProgressBar, Modal, usePaged, Pager, confirmAction, reportSave, useUserName, toast, SerialBadge, RegDateCell, RegDateRangeFilter, matchesRegDate, sortLatestFirst } from '../ui'
import { StatusPill } from '@/components/contracts/StatusPill'
import { BeneficiaryDrawer } from '../BeneficiaryDrawer'
import { WorkOrderFormModal } from './WorkOrderFormModal'
import { ProcessActionButton } from '../ProcessAction'
import { useWorkOrders, useBeneficiaries, useLotMap, useIpMap, useContractSerial, updateBeneficiariesAsync } from '@/lib/ula/data'
import { patch, patchAsync, removeAsync, logActivity } from '@/lib/ula/storage'
import { useSettings, stageOf, STAGE_TONE, fmtDate, fmtDateTime, daysBetween, today, hoursSince, nowIso, downloadCsv } from '@/lib/ula/workflow'
import type { WorkOrder, Beneficiary } from '@/lib/ula/types'

const STATUS = ['All', 'Issued', 'Accepted', 'Declined', 'Closed'] as const

export function WorkOrdersView() {
  const wos = useWorkOrders()
  const bens = useBeneficiaries()
  const lots = useLotMap()
  const ips = useIpMap()
  const cSerial = useContractSerial()
  const settings = useSettings()
  const user = useUserName()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<(typeof STATUS)[number]>('All')
  const [lotId, setLotId] = useState('')
  const [ipId, setIpId] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [editing, setEditing] = useState<WorkOrder | 'new' | null>(null)
  const [detail, setDetail] = useState<string | null>(null)
  const [viewBen, setViewBen] = useState<string | null>(null)

  const benMap = useMemo(() => new Map(bens.map((b) => [b.id, b])), [bens])
  const siteList = (w: WorkOrder) => w.beneficiaryIds.map((id) => benMap.get(id)).filter(Boolean) as Beneficiary[]

  const rows = useMemo(
    () =>
      wos.map((w) => {
        const sites = siteList(w)
        const done = sites.filter((b) => ['Commissioned', 'Dropped'].includes(stageOf(b))).length
        const commissioned = sites.filter((b) => stageOf(b) === 'Commissioned').length
        const kw = sites.reduce((a, b) => a + (b.sanctionedKw || 0), 0)
        const lateAccept = w.status === 'Issued' && hoursSince(w.issuedAt) > settings.sla.workOrderAcceptHours
        return { w, sites, done, commissioned, kw, lateAccept }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wos, benMap, settings]
  )

  const filtered = rows
    .filter((r) => {
      const t = q.toLowerCase()
      const lot = lots.get(r.w.lotId)
      return (
        (!t || [cSerial.forLot(r.w.lotId), r.w.serialNo, r.w.id, r.w.woNo, r.w.cluster, lot?.lotNo, ips.get(r.w.ipId)?.name].some((x) => x?.toLowerCase().includes(t))) &&
        (status === 'All' || r.w.status === status) &&
        (!lotId || r.w.lotId === lotId) &&
        (!ipId || r.w.ipId === ipId) &&
        matchesRegDate(r.w.createdAt || r.w.issuedAt, fromDate, toDate)
      )
    })
    .sort((a, b) => (b.w.createdAt || b.w.issuedAt || '').localeCompare(a.w.createdAt || a.w.issuedAt || ''))
  const paged = usePaged(filtered, 20)
  const lotOptions = Array.from(new Set(wos.map((w) => w.lotId))).map((id) => lots.get(id)).filter(Boolean)
  const ipOptions = Array.from(new Set(wos.map((w) => w.ipId))).map((id) => ips.get(id)).filter(Boolean)

  const accept = (w: WorkOrder) => {
    if (reportSave(patch<WorkOrder>('workOrders', w.id, (x) => ({ ...x, status: 'Accepted', acceptedAt: nowIso() })), `${w.woNo} accepted`))
      logActivity(user, 'WorkOrder', w.id, 'Accepted by IP')
  }
  const decline = async (w: WorkOrder) => {
    const sites = siteList(w)
    if (sites.some((b) => b.dispatchId)) return toast('Some sites are already dispatched — this work order cannot be declined.', 'error')
    const reason = window.prompt(`Reason ${w.woNo} is declined (sites will be unassigned):`)
    if (reason === null) return
    const ok = await patchAsync<WorkOrder>('workOrders', w.id, (x) => ({ ...x, status: 'Declined', remarks: [x.remarks, `Declined: ${reason}`].filter(Boolean).join('\n') }))
    if (!ok) return
    const unlinkOk = await updateBeneficiariesAsync(
      w.beneficiaryIds,
      (b) => (b.workOrderId === w.id ? { ...b, workOrderId: null as unknown as undefined, ipId: null as unknown as undefined } : b),
      user,
      `Unassigned — ${w.woNo} declined`
    )
    if (!unlinkOk) return
    if (reportSave(true, `${w.woNo} declined; ${sites.length} site(s) are unassigned again`)) logActivity(user, 'WorkOrder', w.id, `Declined: ${reason}`)
  }
  const close = (w: WorkOrder, done: number, total: number) => {
    if (done < total) {
      const pending = siteList(w).filter((b) => !['Commissioned', 'Dropped'].includes(stageOf(b)))
      const preview = pending
        .slice(0, 3)
        .map((b) => `${b.name} (currently at: ${stageOf(b)})`)
        .join(', ')
      const more = pending.length > 3 ? ` and ${pending.length - 3} more` : ''
      return toast(
        `${total - done} site(s) are not yet commissioned or dropped: ${preview}${more}.`,
        'error'
      )
    }
    if (!confirmAction(`Close ${w.woNo}?`)) return
    if (reportSave(patch<WorkOrder>('workOrders', w.id, (x) => ({ ...x, status: 'Closed' })), `${w.woNo} closed`)) logActivity(user, 'WorkOrder', w.id, 'Closed')
  }
  const cancel = async (w: WorkOrder) => {
    const sites = siteList(w)
    if (sites.some((b) => b.dispatchId || b.survey.status !== 'Pending')) return toast('Sites already have survey or dispatch data — decline or edit sites instead of deleting.', 'error')
    if (!confirmAction(`Delete ${w.woNo} and unassign its ${sites.length} site(s)?`)) return
    // Unlink beneficiaries BEFORE deleting the work order row so the FK constraint allows deletion.
    const unlinkOk = await updateBeneficiariesAsync(
      w.beneficiaryIds,
      (b) => (b.workOrderId === w.id ? { ...b, workOrderId: null as unknown as undefined, ipId: null as unknown as undefined } : b),
      user,
      `Unassigned — ${w.woNo} cancelled`
    )
    if (!unlinkOk) return
    const delOk = await removeAsync('workOrders', w.id)
    if (!delOk) return
    if (reportSave(true, `${w.woNo} deleted`)) logActivity(user, 'WorkOrder', w.id, 'Cancelled and deleted')
  }

  const exportCsv = () =>
    downloadCsv('work-orders.csv', [
      ['WO', 'Lot', 'IP', 'Cluster', 'Issued', 'Due', 'Status', 'Accepted at', 'Sites', 'kW', 'Commissioned'],
      ...filtered.map((r) => [r.w.woNo, lots.get(r.w.lotId)?.lotNo, ips.get(r.w.ipId)?.name, r.w.cluster, r.w.issuedAt.slice(0, 10), r.w.dueDate, r.w.status, r.w.acceptedAt?.slice(0, 10), r.sites.length, r.kw, r.commissioned]),
    ])

  const detailRow = rows.find((r) => r.w.id === detail)
  const unassigned = bens.filter((b) => lots.get(b.lotId)?.listLocked && !b.workOrderId && stageOf(b) !== 'Dropped').length

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="Project Setup · Work orders"
        title="Work Orders"
        description="Split each locked lot into installation-partner work orders by district or cluster, with site count, kW and due dates."
        actions={
          <>
            <button type="button" className="outline-btn" onClick={exportCsv} disabled={!wos.length}>
              <Download className="w-4 h-4" /> Export
            </button>
            <button type="button" className="primary-btn" onClick={() => setEditing('new')}>
              <Plus className="w-4 h-4" /> Issue work order
            </button>
          </>
        }
      />

      <div className="mini-stats">
        <MiniStat label="Work orders" value={wos.length} active={status === 'All'} onClick={() => setStatus('All')} />
        <MiniStat label="Awaiting IP acceptance" value={rows.filter((r) => r.w.status === 'Issued').length} tone={rows.some((r) => r.lateAccept) ? 'bad' : 'warn'} hint={`${rows.filter((r) => r.lateAccept).length} over ${settings.sla.workOrderAcceptHours} h`} active={status === 'Issued'} onClick={() => setStatus('Issued')} />
        <MiniStat label="Accepted" value={rows.filter((r) => r.w.status === 'Accepted').length} tone="good" active={status === 'Accepted'} onClick={() => setStatus('Accepted')} />
        <MiniStat label="Sites in work orders" value={rows.filter((r) => r.w.status !== 'Declined').reduce((a, r) => a + r.sites.length, 0)} hint={`${rows.filter((r) => r.w.status !== 'Declined').reduce((a, r) => a + r.kw, 0)} kW`} />
        <MiniStat label="Unassigned sites (locked lots)" value={unassigned} tone={unassigned ? 'warn' : undefined} />
      </div>

      <section className="card table-card">
        <div className="toolbar-row">
          <div className="search-box table-search grow">
            <Search className="w-4 h-4 text-slate-400" />
            <input placeholder="Search WO no., cluster, lot, IP…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="row">
            <select className="filter-select" value={lotId} onChange={(e) => setLotId(e.target.value)} aria-label="Lot">
              <option value="">All lots</option>
              {lotOptions.map((l) => (
                <option key={l!.id} value={l!.id}>
                  {l!.lotNo}
                </option>
              ))}
            </select>
            <select className="filter-select" value={ipId} onChange={(e) => setIpId(e.target.value)} aria-label="IP">
              <option value="">All IPs</option>
              {ipOptions.map((i) => (
                <option key={i!.id} value={i!.id}>
                  {i!.name}
                </option>
              ))}
            </select>
            <select className="filter-select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
              {STATUS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <RegDateRangeFilter fromDate={fromDate} toDate={toDate} onFrom={setFromDate} onTo={setToDate} onClear={() => { setFromDate(''); setToDate('') }} />
          </div>
        </div>
        {wos.length === 0 ? (
          <EmptyBlock
            icon={ClipboardList}
            title="No work orders yet"
            text="After a lot's beneficiary list is locked, split it among installation partners here."
            action={
              <button type="button" className="primary-btn" onClick={() => setEditing('new')}>
                <Plus className="w-4 h-4" /> Issue first work order
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Serial No.</th>
                    <th>Register Date</th>
                    <th>Work Order No.</th>
                    <th>Cluster</th>
                    <th>Remarks</th>
                    <th>Lot</th>
                    <th>IP</th>
                    <th>Sites</th>
                    <th>Capacity (kW)</th>
                    <th>Issued Date</th>
                    <th>Acceptance SLA</th>
                    <th>Due Date</th>
                    <th>Days Left</th>
                    <th>Progress</th>
                    <th>Status</th>
                    <th className="text-right sticky-action-header">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map(({ w, sites, done, commissioned, kw, lateAccept }) => (
                    <tr key={w.id}>
                      <td data-label="Serial No."><SerialBadge value={cSerial.forLot(w.lotId) || w.serialNo} fallback={w.id} /></td>
                      <td data-label="Register Date"><RegDateCell value={w.createdAt || w.issuedAt} /></td>
                      <td data-label="Work Order No.">
                        <button type="button" className="cell-title" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setDetail(w.id)}>
                          <strong>{w.woNo}</strong>
                        </button>
                      </td>
                      <td data-label="Cluster">{w.cluster || '—'}</td>
                      <td data-label="Remarks" style={{ maxWidth: 220, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{w.remarks || '—'}</td>
                      <td data-label="Lot">{lots.get(w.lotId)?.lotNo || '—'}</td>
                      <td data-label="IP">{ips.get(w.ipId)?.name || 'Unknown IP'}</td>
                      <td data-label="Sites" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{sites.length}</td>
                      <td data-label="Capacity (kW)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{kw}</td>
                      <td data-label="Issued Date">{fmtDate(w.issuedAt)}</td>
                      <td data-label="Acceptance SLA">
                        {lateAccept ? (
                          <Chip tone="bad">
                            <AlertTriangle className="w-3 h-3" /> Over {settings.sla.workOrderAcceptHours} h
                          </Chip>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td data-label="Due Date"><strong>{fmtDate(w.dueDate)}</strong></td>
                      <td data-label="Days Left">
                        {w.status !== 'Closed' && w.status !== 'Declined' ? (
                          <DaysChip days={daysBetween(today(), w.dueDate)} doneText={sites.length && done === sites.length ? 'Done' : undefined} />
                        ) : (
                          '—'
                        )}
                      </td>
                      <td data-label="Progress">
                        <ProgressBar pct={sites.length ? Math.round((commissioned / sites.length) * 100) : 0} />
                      </td>
                      <td data-label="Status">
                        <Chip tone={w.status === 'Accepted' || w.status === 'Closed' ? 'good' : w.status === 'Declined' ? 'bad' : 'warn'}>{w.status}</Chip>
                      </td>
                      <td data-label="Actions" className="text-right sticky-action-cell">
                        <div className="row-actions">
                          {w.status === 'Issued' && (
                            <ProcessActionButton
                              status={lateAccept ? 'overdue' : 'action-required'}
                              basePath="/work-orders"
                              responsibleRole="IP (Installation Partner)"
                              reason={lateAccept ? `Unaccepted > ${settings.sla.workOrderAcceptHours}h` : 'Awaiting IP acceptance'}
                              onClick={() => accept(w)}
                              compact
                            />
                          )}
                          <button type="button" className="action-icon-btn" title="View sites" onClick={() => setDetail(w.id)}>
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {(w.status === 'Issued' || w.status === 'Accepted') && (
                            <button type="button" className="action-icon-btn" title="Edit sites" onClick={() => setEditing(w)}>
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {w.status === 'Issued' && (
                            <>
                              <button type="button" className="action-icon-btn" title="Mark accepted by IP" onClick={() => accept(w)}>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" className="action-icon-btn danger" title="Mark declined by IP" onClick={() => decline(w)}>
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {w.status === 'Accepted' && (
                            <button type="button" className="action-icon-btn" title="Close work order" onClick={() => close(w, done, sites.length)}>
                              <Lock className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {w.status !== 'Closed' && (
                            <button type="button" className="action-icon-btn danger" title="Delete (only before survey starts)" onClick={() => cancel(w)}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && <EmptyBlock title="No work orders match these filters" />}
            </div>
            <Pager {...paged} />
          </>
        )}
      </section>

      {editing && <WorkOrderFormModal initial={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}

      {detailRow && (
        <Modal
          size="wide"
          eyebrow={`${lots.get(detailRow.w.lotId)?.lotNo || ''} · ${ips.get(detailRow.w.ipId)?.name || ''}`}
          title={`Work order ${detailRow.w.woNo}`}
          subtitle={`${detailRow.sites.length} sites · ${detailRow.kw} kW · issued ${fmtDateTime(detailRow.w.issuedAt)}${detailRow.w.acceptedAt ? ` · accepted ${fmtDateTime(detailRow.w.acceptedAt)}` : ''} · due ${fmtDate(detailRow.w.dueDate)}`}
          onClose={() => setDetail(null)}
        >
          {detailRow.w.remarks && <p style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>{detailRow.w.remarks}</p>}
          <div className="table-wrap card">
            <table>
              <thead>
                <tr>
                  <th>Beneficiary Name</th>
                  <th>Application No.</th>
                  <th>Capacity (kW)</th>
                  <th>Sub-division</th>
                  <th>Stage</th>
                </tr>
              </thead>
              <tbody>
                {detailRow.sites.map((b) => {
                  const st = stageOf(b)
                  return (
                    <tr key={b.id}>
                      <td data-label="Beneficiary Name">
                        <button type="button" className="cell-title" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setViewBen(b.id)}>
                          <strong>{b.name}</strong>
                        </button>
                      </td>
                      <td data-label="Application No.">{b.appNo || '—'}</td>
                      <td data-label="Capacity (kW)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{b.sanctionedKw}</td>
                      <td data-label="Sub-division">{b.subDivision || '—'}</td>
                      <td data-label="Stage">
                        <Chip tone={st === 'Commissioned' ? 'good' : st === 'Dropped' ? 'bad' : st === 'CSPDCL Review' ? 'warn' : 'info'}>{st}</Chip>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
      {viewBen && <BeneficiaryDrawer id={viewBen} onClose={() => setViewBen(null)} />}
    </div>
  )
}
