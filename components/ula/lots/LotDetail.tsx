'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Upload,
  Plus,
  Lock,
  Pencil,
  Trash2,
  Eye,
  Search,
  Download,
  Users,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShieldAlert,
} from 'lucide-react'
import {
  MiniStat,
  EmptyBlock,
  DaysChip,
  Chip,
  ProgressBar,
  FileChip,
  usePaged,
  Pager,
  confirmAction,
  toast,
  useUserName,
  NoteBanner,
  Modal,
  TextArea,
  SerialBadge,
  RegDateCell,
} from '../ui'
import { StatusPill } from '@/components/contracts/StatusPill'
import { BeneficiaryDrawer } from '../BeneficiaryDrawer'
import { BeneficiaryImport } from './BeneficiaryImport'
import { BeneficiaryFormModal } from './BeneficiaryFormModal'
import { LotFormModal } from './LotFormModal'
import {
  useBeneficiaries,
  useContracts,
  useLots,
  useIpMap,
  usePurchaseOrders,
  useDispatches,
  useWorkOrders,
} from '@/lib/ula/data'
import { patchAsync, removeAsync, upsertAsync, newId, logActivity } from '@/lib/ula/storage'
import { useAuth } from '@/lib/auth-context'
import {
  ldLabel,
  summarizeLot,
  lotDistrictShareTotals,
  useSettings,
  stageOf,
  STAGES,
  completeness,
  completenessPct,
  fmtDate,
  fmtDateTime,
  fmtInr,
  fmtInrShort,
  nowIso,
  downloadCsv,
  blankBeneficiary,
  type Stage,
} from '@/lib/ula/workflow'
import { lotLockWarnings } from '@/lib/ula/rules'
import type { Beneficiary, Lot, LotCorrectionRequest } from '@/lib/ula/types'

const STAGE_COLORS: Partial<Record<Stage, string>> = {
  Survey: '#d6a03a',
  'CSPDCL Review': '#c66d2f',
  Design: '#8a78d1',
  'Awaiting Dispatch': '#b2bec3',
  'In Transit': '#5b8bd8',
  Installation: '#3d74c9',
  QC: '#2d97b5',
  'Portal Update': '#2aa59a',
  Inspection: '#239485',
  Commissioning: '#1b8573',
  Commissioned: '#127a5f',
  Dropped: '#d6575b',
}

export function LotDetail({ lot }: { lot: Lot }) {
  const { user: authUser } = useAuth()
  const all = useBeneficiaries()
  const contracts = useContracts()
  const allLots = useLots()
  const ips = useIpMap()
  const pos = usePurchaseOrders()
  const dispatches = useDispatches()
  const wos = useWorkOrders()
  const settings = useSettings()
  const user = useUserName()
  const [q, setQ] = useState('')
  const [stage, setStage] = useState<Stage | ''>('')
  const [view, setView] = useState<string | null>(null)
  const [editBen, setEditBen] = useState<{ ben?: Beneficiary; correction?: boolean } | null>(null)
  const [importing, setImporting] = useState(false)
  const [editLot, setEditLot] = useState(false)
  const [lockWarnings, setLockWarnings] = useState<string[] | null>(null)
  const [lockReason, setLockReason] = useState('')
  const [locking, setLocking] = useState(false)

  const canApproveCorrections = Boolean(
    authUser?.isAdmin ||
      authUser?.ulaRole === 'Director / Management' ||
      authUser?.ulaRole === 'Project Head'
  )

  const list = useMemo(
    () =>
      all
        .filter((b) => b.lotId === lot.id)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    [all, lot.id]
  )
  const contract = contracts.find((c) => c.id === lot.contractId)
  const summary = summarizeLot(lot, all, settings, undefined, contract)
  const dsTotals = useMemo(() => lotDistrictShareTotals(lot.id, all), [lot.id, all])
  const lotPos = pos.filter((p) => p.lotId === lot.id && p.status === 'Received')
  const correctionRequests = lot.correctionRequests || []
  const pendingCorrections = correctionRequests.filter((r) => r.status === 'Pending')

  const rows = useMemo(
    () =>
      list.map((b) => {
        const items = completeness(
          b,
          { lotPos, dispatch: dispatches.find((d) => d.id === b.dispatchId) },
          settings
        )
        return { b, stage: stageOf(b), pct: completenessPct(items) }
      }),
    [list, lotPos, dispatches, settings]
  )
  const avgPct = rows.length ? Math.round(rows.reduce((a, r) => a + r.pct, 0) / rows.length) : 0

  const filtered = rows.filter((r) => {
    const t = q.toLowerCase()
    return (
      (!t ||
        [
          contract?.serialNo,
          lot.serialNo,
          r.b.referenceNo,
          r.b.appNo,
          r.b.name,
          r.b.consumerNo,
          r.b.mobile,
          r.b.subDivision,
        ].some((x) => x?.toLowerCase().includes(t))) &&
      (!stage || r.stage === stage)
    )
  })
  const paged = usePaged(filtered, 25)

  const lockList = async () => {
    if (!list.length || locking) return
    const warnings = lotLockWarnings(lot, allLots, all, contract)
    if (warnings.length) {
      setLockReason('')
      setLockWarnings(warnings)
      return
    }
    if (
      !confirmAction(
        `Lock the beneficiary list of ${lot.lotNo}? ${list.length} beneficiaries will be frozen — additions, imports, deletions, and identity edits will require authorized approval (Sec-1 cl. 2.4).`
      )
    )
      return
    await saveLock('')
  }

  const saveLock = async (reason: string) => {
    if (locking) return
    setLocking(true)
    // The server checks the limits again and keeps the reason in the lot remarks
    const ok = await patchAsync<Lot & { overrideReason?: string }>('lots', lot.id, (l) => ({
      ...l,
      listLocked: true,
      lockedAt: nowIso(),
      ...(reason ? { overrideReason: reason } : {}),
    }))
    setLocking(false)
    if (ok) {
      setLockWarnings(null)
      toast(`Beneficiary list of ${lot.lotNo} locked`, 'success')
      logActivity(user, 'Lot', lot.id, `Beneficiary list locked (${list.length} records)${reason ? `. Limits exceeded, reason: ${reason}` : ''}`)
    }
  }

  const deleteBen = async (b: Beneficiary) => {
    if (lot.listLocked) {
      toast('Locked beneficiary list cannot be deleted directly (Sec-1 cl. 2.4).', 'error')
      return
    }
    if (!confirmAction(`Remove ${b.name} (${b.appNo}) from ${lot.lotNo}?`)) return
    const ok = await removeAsync('beneficiaries', b.id)
    if (ok) {
      toast(`${b.name} removed`, 'success')
      logActivity(user, 'Lot', lot.id, `Removed beneficiary ${b.appNo}`)
    }
  }

  const reviewCorrection = async (reqItem: LotCorrectionRequest, decision: 'Approved' | 'Rejected') => {
    if (!canApproveCorrections) return
    if (
      !confirmAction(
        `${decision === 'Approved' ? 'Approve' : 'Reject'} correction request for ${reqItem.beneficiaryLabel}?`
      )
    )
      return

    if (decision === 'Approved') {
      if (reqItem.type === 'add') {
        const fc = reqItem.fieldChanges
        const newBen = blankBeneficiary({
          id: newId('BEN'),
          lotId: lot.id,
          appNo: fc.appNo?.newValue || '',
          name: fc.name?.newValue || '',
          mobile: fc.mobile?.newValue || '',
          consumerNo: fc.consumerNo?.newValue || '',
          sanctionedKw: Number(fc.sanctionedKw?.newValue || 0),
          address: fc.address?.newValue || '',
          district: fc.district?.newValue || lot.district,
          division: fc.division?.newValue || lot.division,
          subDivision: fc.subDivision?.newValue || '',
          aeName: fc.aeName?.newValue || '',
        })
        const okAdd = await upsertAsync('beneficiaries', newBen)
        if (!okAdd) return
      } else if (reqItem.type === 'edit' && reqItem.beneficiaryId) {
        const existing = all.find((x) => x.id === reqItem.beneficiaryId)
        if (existing) {
          const updated: Beneficiary = { ...existing, updatedAt: nowIso() }
          for (const [k, v] of Object.entries(reqItem.fieldChanges)) {
            if (k === 'sanctionedKw') {
              updated.sanctionedKw = Number(v.newValue) || updated.sanctionedKw
            } else {
              ;(updated as any)[k] = v.newValue
            }
          }
          const okEdit = await upsertAsync('beneficiaries', updated)
          if (!okEdit) return
        }
      }
    }

    const ok = await patchAsync<Lot>('lots', lot.id, (l) => ({
      ...l,
      correctionRequests: (l.correctionRequests || []).map((r) =>
        r.id === reqItem.id
          ? { ...r, status: decision, reviewedBy: user, reviewedAt: nowIso() }
          : r
      ),
    }))
    if (ok) {
      toast(`Correction request ${decision.toLowerCase()}.`, 'success')
      logActivity(user, 'Lot', lot.id, `Correction request ${reqItem.id} ${decision} (${reqItem.beneficiaryLabel})`)
    }
  }

  const exportCsv = () =>
    downloadCsv(`${lot.lotNo}-beneficiaries.csv`, [
      [
        'Contract Serial No.',
        'Lot Serial No.',
        'Workflow Reference',
        'Application No',
        'Name',
        'Mobile',
        'Consumer No',
        'kW',
        'District',
        'Division',
        'Sub-division',
        'AE',
        'IP',
        'Stage',
        'Checklist %',
        'DS Applicable',
        'DS Received',
        'DS Pending',
        'DS Status',
      ],
      ...rows.map((r) => [
        contract?.serialNo || contract?.id || '',
        lot.serialNo && !lot.serialNo.startsWith('CTR-') ? lot.serialNo : lot.id,
        r.b.referenceNo || '',
        r.b.appNo,
        r.b.name,
        r.b.mobile,
        r.b.consumerNo,
        r.b.sanctionedKw,
        r.b.district,
        r.b.division,
        r.b.subDivision,
        r.b.aeName,
        r.b.ipId ? ips.get(r.b.ipId)?.name : '',
        r.stage,
        r.pct,
        r.b.districtShare?.applicableAmount || 0,
        r.b.districtShare?.receivedAmount || 0,
        r.b.districtShare?.pendingAmount || 0,
        r.b.districtShare?.status || 'Pending',
      ]),
    ])

  const mixEntries = Object.entries(lot.capacityMix || {}).filter(([, c]) => Number(c) > 0)

  return (
    <div className="page-wrap">
      <div className="page-heading">
        <div>
          <Link href="/lots" className="back-link">
            <ArrowLeft className="w-4 h-4" /> Back to lot register
          </Link>
          <h1 className="mt-2">Lot {lot.lotNo}</h1>
          <p className="flex flex-wrap items-center gap-2">
            <span>
              Contract: <strong>{contract?.serialNo || contract?.id || '—'}</strong> · Lot Serial:{' '}
              <strong>{lot.serialNo && !lot.serialNo.startsWith('CTR-') ? lot.serialNo : lot.id}</strong>
            </span>
            <span>
              · Letter {lot.allotmentLetterNo} · {lot.district}
              {lot.circle ? ` · ${lot.circle}` : ''}
              {lot.division ? ` · ${lot.division}` : ''}
            </span>
          </p>
        </div>
        <div className="heading-actions">
          <StatusPill
            value={
              summary.status === 'Commissioned'
                ? 'Completed'
                : summary.status === 'Overdue'
                ? 'Overdue'
                : summary.status === 'In Execution'
                ? 'In Progress'
                : 'Pending'
            }
          />
          <button type="button" className="outline-btn" onClick={() => setEditLot(true)}>
            <Pencil className="w-3.5 h-3.5" /> Edit lot
          </button>
          {(!lot.listLocked || canApproveCorrections) && (
            <button type="button" className="outline-btn" onClick={() => setImporting(true)}>
              <Upload className="w-3.5 h-3.5" /> Import Excel/CSV
            </button>
          )}
          {!lot.listLocked ? (
            <button
              type="button"
              className="primary-btn"
              onClick={() => void lockList()}
              disabled={!list.length}
              title={list.length ? '' : 'Import the beneficiary list first'}
            >
              <Lock className="w-3.5 h-3.5" /> Lock list
            </button>
          ) : !canApproveCorrections ? (
            <button
              type="button"
              className="outline-btn"
              onClick={() => setEditBen({ correction: true })}
              title="Submit authorized correction request for adding a beneficiary"
            >
              <ShieldAlert className="w-3.5 h-3.5" /> Request addition
            </button>
          ) : null}
        </div>
      </div>

      {lockWarnings && (
        <Modal
          size="narrow"
          eyebrow={`Lot ${lot.lotNo}`}
          title="Lock list above the allotted limits?"
          onClose={() => setLockWarnings(null)}
          onSubmit={() => void saveLock(lockReason.trim())}
          footer={
            <>
              <button type="button" className="secondary-btn" onClick={() => setLockWarnings(null)} disabled={locking}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={locking || !lockReason.trim()}>
                <Lock className="w-4 h-4" /> {locking ? 'Locking…' : 'Confirm and lock'}
              </button>
            </>
          }
        >
          <div className="gate-box bad">
            {lockWarnings.map((w) => (
              <strong key={w}>
                <AlertTriangle className="w-4 h-4" /> {w}
              </strong>
            ))}
          </div>
          <p style={{ fontSize: 12 }}>{list.length} beneficiaries will be frozen. Later changes need authorized approval (Sec-1 cl. 2.4).</p>
          <TextArea label="Reason" required value={lockReason} onChange={setLockReason} rows={3} />
        </Modal>
      )}

      <div className="mini-stats">
        <MiniStat label="D0 allotment" value={fmtDate(lot.allotmentDate)} />
        <MiniStat
          label="D5 feasibility report"
          value={lot.feasibilityReportDate ? fmtDate(lot.feasibilityReportDate) : fmtDate(summary.d5)}
          hint={lot.feasibilityReportDate ? 'Sent to CSPDCL' : `${summary.surveyPending} survey(s) pending`}
          tone={lot.feasibilityReportDate ? 'good' : undefined}
        />
        <MiniStat
          label="Commissioning due"
          value={fmtDate(summary.dueDate)}
          hint={lot.feasibilityReportDate ? 'Report date + 25 days' : 'Provisional: D0 + 30'}
          tone={summary.overdue ? 'bad' : summary.daysLeft <= 5 ? 'warn' : undefined}
        />
        <MiniStat
          label="Active sites / kW"
          value={`${summary.activeSites} / ${summary.kw}`}
          hint={
            mixEntries.length
              ? `D0 mix: ${mixEntries.map(([k, v]) => `${v}×${k}kW`).join(', ')}`
              : summary.stageCounts.Dropped
              ? `${summary.stageCounts.Dropped} dropped`
              : undefined
          }
        />
        <MiniStat
          label="Lot value (excl. GST)"
          value={fmtInrShort(summary.value)}
          hint={`${fmtInrShort(summary.unfinishedValue)} unfinished`}
        />
        <MiniStat
          label="LD (unfinished / accrued)"
          value={ldLabel(summary, fmtInr)}
          tone={summary.ldWeeks ? 'bad' : 'good'}
          hint={
            summary.ldAccrued > summary.ldAmount
              ? `Total accrued ${fmtInrShort(summary.ldAccrued)}`
              : summary.ldWeeks
              ? `${summary.ldWeeks} wk late`
              : 'Not late'
          }
        />
      </div>

      {/* Unsupported Capacity Warning */}
      {summary.unsupportedSites > 0 && (
        <div className="mt-3 p-3 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-900 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
          <span>
            <strong>{summary.unsupportedSites} site(s)</strong> have unsupported capacity ({summary.unsupportedKwList.join(', ')} kW) not found in the approved contract rate card. No rate is assumed: lot value and LD leave these sites out until the rate is added.
          </span>
        </div>
      )}

      {/* Government District Share Sync Summary */}
      <section className="card section-card" style={{ marginTop: 14 }}>
        <div className="section-title">
          <div>
            <h3>District Share Tracker (Govt / CSPDCL — Synced with Payment Tracker)</h3>
            <p>
              Applicable: <strong>{fmtInr(dsTotals.applicable)}</strong> · Received:{' '}
              <strong>{fmtInr(dsTotals.received)}</strong> · Pending:{' '}
              <strong>{fmtInr(dsTotals.pending)}</strong> · Tracked Sites: {dsTotals.count} (no beneficiary payment allowed — Sec-1 cl. 2.4)
            </p>
          </div>
          <Link href="/payment-tracker" className="outline-btn btn-sm">
            Open Payment Tracker
          </Link>
        </div>
      </section>

      <section className="card section-card" style={{ marginTop: 14 }}>
        <div className="section-title">
          <div>
            <h3>Stage distribution</h3>
            <p>
              {summary.commissioned} of {summary.activeSites} sites commissioned · average billing checklist {avgPct}% ·{' '}
              <DaysChip days={summary.daysLeft} doneText={summary.allCommissioned ? 'All commissioned' : undefined} />
            </p>
          </div>
          {lot.allotmentLetter && <FileChip file={lot.allotmentLetter} />}
        </div>
        {list.length > 0 && (
          <>
            <div className="stage-bar">
              {STAGES.filter((s) => summary.stageCounts[s]).map((s) => (
                <span
                  key={s}
                  title={`${s}: ${summary.stageCounts[s]}`}
                  style={{ width: `${(summary.stageCounts[s] / list.length) * 100}%`, background: STAGE_COLORS[s] }}
                />
              ))}
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              {STAGES.filter((s) => summary.stageCounts[s]).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`chip ${stage === s ? 'info' : ''}`}
                  style={{ border: 0, cursor: 'pointer' }}
                  onClick={() => setStage(stage === s ? '' : s)}
                >
                  <span style={{ width: 7, height: 7, borderRadius: 4, background: STAGE_COLORS[s], display: 'inline-block' }} /> {s}: {summary.stageCounts[s]}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {!lot.listLocked && list.length > 0 && (
        <div style={{ margin: '14px 0' }}>
          <NoteBanner>
            The list is not locked yet. Verify it against the CSPDCL allotment letter, then lock it — once locked, additions/edits require authorized approval.
          </NoteBanner>
        </div>
      )}

      {lot.listLocked && (
        <div style={{ margin: '14px 0' }}>
          <NoteBanner>
            <Lock className="w-3.5 h-3.5 inline mr-1" />
            Official beneficiary list is <strong>LOCKED</strong> (Sec-1 cl. 2.4). Direct additions, imports, deletions, and identity edits are disabled.
            {pendingCorrections.length > 0 && ` ${pendingCorrections.length} correction request(s) awaiting approval below.`}
          </NoteBanner>
        </div>
      )}

      {/* Authorized Correction Requests & Audit History */}
      {correctionRequests.length > 0 && (
        <section className="card table-card" style={{ marginTop: 14 }}>
          <div className="toolbar-row">
            <div>
              <strong style={{ fontSize: 13 }}>Correction Requests &amp; Audit History</strong>
              <p className="muted" style={{ fontSize: 10, margin: '2px 0 0' }}>
                Director / Project Head approval required to modify a locked beneficiary list.
              </p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Beneficiary</th>
                  <th>Changes</th>
                  <th>Reason</th>
                  <th>Requested By</th>
                  <th>Status</th>
                  <th>Reviewed By</th>
                  <th className="text-right sticky-action-header">Action</th>
                </tr>
              </thead>
              <tbody>
                {correctionRequests.map((req) => (
                  <tr key={req.id}>
                    <td data-label="Type" className="capitalize font-semibold">{req.type}</td>
                    <td data-label="Beneficiary">{req.beneficiaryLabel}</td>
                    <td data-label="Changes" style={{ maxWidth: 260, whiteSpace: 'normal', fontSize: 11 }}>
                      {Object.entries(req.fieldChanges)
                        .map(([k, v]) => `${k}: ${v.oldValue || '—'} → ${v.newValue || '—'}`)
                        .join('; ') || '—'}
                    </td>
                    <td data-label="Reason" style={{ maxWidth: 220, whiteSpace: 'normal' }}>{req.reason}</td>
                    <td data-label="Requested By">
                      {req.requestedBy}
                      <div className="text-[10px] text-slate-400">{fmtDateTime(req.requestedAt)}</div>
                    </td>
                    <td data-label="Status">
                      <Chip tone={req.status === 'Approved' ? 'good' : req.status === 'Rejected' ? 'bad' : 'warn'}>
                        {req.status}
                      </Chip>
                    </td>
                    <td data-label="Reviewed By">
                      {req.reviewedBy ? (
                        <>
                          {req.reviewedBy}
                          <div className="text-[10px] text-slate-400">{fmtDateTime(req.reviewedAt)}</div>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td data-label="Action" className="text-right sticky-action-cell">
                      {req.status === 'Pending' && canApproveCorrections ? (
                        <div className="row-actions">
                          <button
                            type="button"
                            className="action-icon-btn"
                            title="Approve correction"
                            onClick={() => void reviewCorrection(req, 'Approved')}
                          >
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          </button>
                          <button
                            type="button"
                            className="action-icon-btn danger"
                            title="Reject correction"
                            onClick={() => void reviewCorrection(req, 'Rejected')}
                          >
                            <XCircle className="w-4 h-4 text-rose-600" />
                          </button>
                        </div>
                      ) : (
                        <span className="muted text-xs">{req.status === 'Pending' ? 'Awaiting approval' : 'Closed'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="card table-card" style={{ marginTop: 14 }}>
        <div className="toolbar-row">
          <div className="search-box table-search grow">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              placeholder="Search contract/lot serial, workflow ref, app no., name…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="row">
            <select className="filter-select" value={stage} onChange={(e) => setStage(e.target.value as Stage)} aria-label="Stage">
              <option value="">All stages</option>
              {STAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <button type="button" className="outline-btn" onClick={exportCsv} disabled={!list.length}>
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            {(!lot.listLocked || canApproveCorrections) && (
              <button type="button" className="outline-btn" onClick={() => setEditBen({})}>
                <Plus className="w-3.5 h-3.5" /> Add one
              </button>
            )}
          </div>
        </div>
        {list.length === 0 ? (
          <EmptyBlock
            icon={Users}
            title="No beneficiaries in this lot"
            text="Import the Excel/CSV list received from CSPDCL / district administration."
            action={
              !lot.listLocked ? (
                <button type="button" className="primary-btn" onClick={() => setImporting(true)}>
                  <Upload className="w-4 h-4" /> Import beneficiary list
                </button>
              ) : undefined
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
                    <th>Register Date</th>
                    <th>Beneficiary Name</th>
                    <th>Reference No.</th>
                    <th>Application No.</th>
                    <th>Mobile</th>
                    <th>Consumer No.</th>
                    <th>Capacity (kW)</th>
                    <th>Sub-division</th>
                    <th>AE Name</th>
                    <th>IP Name</th>
                    <th>Work Order</th>
                    <th>Stage</th>
                    <th>Billing Checklist</th>
                    <th>DS Applicable</th>
                    <th>DS Received</th>
                    <th>DS Pending</th>
                    <th>DS Status</th>
                    <th className="text-right sticky-action-header">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map(({ b, stage: st, pct }) => {
                    const wo = wos.find((w) => w.id === b.workOrderId)
                    const ds = b.districtShare
                    return (
                      <tr key={b.id}>
                        <td data-label="Contract Serial No."><SerialBadge value={contract?.serialNo || contract?.id} fallback="—" /></td>
                        <td data-label="Lot Serial No."><SerialBadge value={lot.serialNo && !lot.serialNo.startsWith('CTR-') ? lot.serialNo : lot.id} fallback={lot.id} /></td>
                        <td data-label="Register Date"><RegDateCell value={b.createdAt} /></td>
                        <td data-label="Beneficiary Name">
                          <button
                            type="button"
                            className="cell-title"
                            style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }}
                            onClick={() => setView(b.id)}
                          >
                            <strong>{b.name}</strong>
                          </button>
                        </td>
                        <td data-label="Reference No.">{b.referenceNo || '—'}</td>
                        <td data-label="Application No.">{b.appNo || '—'}</td>
                        <td data-label="Mobile">{b.mobile || '—'}</td>
                        <td data-label="Consumer No.">{b.consumerNo || '—'}</td>
                        <td data-label="Capacity (kW)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{b.sanctionedKw}</td>
                        <td data-label="Sub-division">{b.subDivision || '—'}</td>
                        <td data-label="AE Name">{b.aeName || '—'}</td>
                        <td data-label="IP Name">{b.ipId ? ips.get(b.ipId)?.name || 'Unknown IP' : <Chip>Unassigned</Chip>}</td>
                        <td data-label="Work Order">{wo?.woNo || '—'}</td>
                        <td data-label="Stage">
                          <Chip tone={st === 'Commissioned' ? 'good' : st === 'Dropped' ? 'bad' : st === 'CSPDCL Review' ? 'warn' : 'info'}>{st}</Chip>
                        </td>
                        <td data-label="Billing Checklist">
                          <ProgressBar pct={pct} />
                        </td>
                        <td data-label="DS Applicable" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{ds?.applicableAmount ? fmtInr(ds.applicableAmount) : '—'}</td>
                        <td data-label="DS Received" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{ds?.receivedAmount ? fmtInr(ds.receivedAmount) : '—'}</td>
                        <td data-label="DS Pending" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{ds?.applicableAmount ? fmtInr(ds.pendingAmount) : '—'}</td>
                        <td data-label="DS Status">
                          {ds ? (
                            <Chip tone={ds.status === 'Received' ? 'good' : ds.status === 'Partial' ? 'info' : ds.status === 'Not Applicable' ? undefined : 'warn'}>
                              {ds.status}
                            </Chip>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td data-label="Actions" className="text-right sticky-action-cell">
                          <div className="row-actions">
                            <button type="button" className="action-icon-btn" title="View record" onClick={() => setView(b.id)}>
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              className="action-icon-btn"
                              title={lot.listLocked ? 'Edit mapping / District Share' : 'Edit'}
                              onClick={() => setEditBen({ ben: b })}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {lot.listLocked ? (
                              <button
                                type="button"
                                className="action-icon-btn"
                                title="Request identity correction (requires approval)"
                                onClick={() => setEditBen({ ben: b, correction: true })}
                              >
                                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="action-icon-btn danger"
                                title="Remove"
                                onClick={() => void deleteBen(b)}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {filtered.length === 0 && <EmptyBlock title="No beneficiaries match" />}
            </div>
            <Pager {...paged} />
          </>
        )}
      </section>

      {importing && (!lot.listLocked || canApproveCorrections) && <BeneficiaryImport lot={lot} onClose={() => setImporting(false)} />}
      {editBen && (
        <BeneficiaryFormModal
          lot={lot}
          initial={editBen.ben}
          requestCorrectionMode={Boolean(editBen.correction)}
          canBypassLock={canApproveCorrections}
          onClose={() => setEditBen(null)}
        />
      )}
      {editLot && <LotFormModal initial={lot} onClose={() => setEditLot(false)} />}
      {view && <BeneficiaryDrawer id={view} onClose={() => setView(null)} />}
    </div>
  )
}
