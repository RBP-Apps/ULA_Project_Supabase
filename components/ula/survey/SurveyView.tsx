'use client'

import React, { useMemo, useState } from 'react'
import { ClipboardCheck, Eye, FileDown, Send, Gavel, Lock, AlertTriangle } from 'lucide-react'
import {
  PageHeader,
  MiniStat,
  Tabs,
  EmptyBlock,
  Chip,
  DaysChip,
  Modal,
  SelectField,
  DateField,
  TextField,
  TextArea,
  NoteBanner,
  usePaged,
  Pager,
  reportSave,
  toast,
  SerialBadge,
  RegDateCell,
} from '../ui'
import { BeneficiaryDrawer } from '../BeneficiaryDrawer'
import { SurveyFormModal } from './SurveyFormModal'
import { ProcessActionButton } from '../ProcessAction'
import { QueueFilters, applyQueueFilter, EMPTY_FILTER } from './QueueFilters'
import { useBeneficiaries, useLots, useIps, useIpMap, useLotMap, useWorkOrders, useContractSerial, updateBeneficiary } from '@/lib/ula/data'
import { patch } from '@/lib/ula/storage'
import { stageOf, useSettings, addDays, daysBetween, today, fmtDate, fmtDateTime, siteDueDate, downloadCsv, monthDueDate, summarizeLot } from '@/lib/ula/workflow'
import { feasibilityDateError, reviewDateError } from '@/lib/ula/rules'
import type { Beneficiary, Lot } from '@/lib/ula/types'

const TABS = ['To survey', 'Awaiting review', 'CSPDCL review', 'Approved', 'Dropped', 'Lot feasibility reports'] as const
type Tab = (typeof TABS)[number]

export function SurveyView() {
  const all = useBeneficiaries()
  const lots = useLots()
  const lotMap = useLotMap()
  const cSerial = useContractSerial()
  const ips = useIps()
  const ipMap = useIpMap()
  const wos = useWorkOrders()
  const settings = useSettings()
  const [tab, setTab] = useState<Tab>('To survey')
  const [filter, setFilter] = useState(EMPTY_FILTER)
  const [open, setOpen] = useState<string | null>(null)
  const [view, setView] = useState<string | null>(null)
  const [review, setReview] = useState<Beneficiary | null>(null)
  const [report, setReport] = useState<Lot | null>(null)

  const lockedLots = useMemo(
    () => lots.filter((l) => l.listLocked).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    [lots]
  )
  const inScope = useMemo(() => {
    const lockedIds = new Set(lots.filter((l) => l.listLocked).map((l) => l.id))
    return all.filter((b) => lockedIds.has(b.lotId))
  }, [all, lots])

  const buckets = useMemo(() => {
    const toSurvey: Beneficiary[] = []
    const awaiting: Beneficiary[] = []
    const cspdcl: Beneficiary[] = []
    const approved: Beneficiary[] = []
    const dropped: Beneficiary[] = []
    inScope.forEach((b) => {
      const st = stageOf(b)
      if (st === 'Survey') (b.survey.status === 'Submitted' ? awaiting : toSurvey).push(b)
      else if (st === 'CSPDCL Review') cspdcl.push(b)
      else if (st === 'Dropped') dropped.push(b)
      else if (b.survey.status === 'Accepted') approved.push(b)
    })
    return { toSurvey, awaiting, cspdcl, approved, dropped }
  }, [inScope])

  const surveyDue = (b: Beneficiary) => {
    const lot = lotMap.get(b.lotId)
    return lot ? addDays(lot.allotmentDate, settings.sla.surveyDays) : ''
  }
  const dayNo = (b: Beneficiary) => {
    const lot = lotMap.get(b.lotId)
    return lot ? daysBetween(lot.allotmentDate, today()) : 0
  }
  const assigned = (b: Beneficiary) => !!(b.workOrderId && b.ipId && wos.some((w) => w.id === b.workOrderId && w.status !== 'Declined'))

  const d4Pending = buckets.toSurvey.filter((b) => dayNo(b) >= settings.sla.surveyDays - 1).length
  const overdue = buckets.toSurvey.concat(buckets.awaiting).filter((b) => today() > surveyDue(b)).length
  const blocked = buckets.toSurvey.filter((b) => !assigned(b)).length

  const current =
    tab === 'To survey'
      ? buckets.toSurvey
      : tab === 'Awaiting review'
      ? buckets.awaiting
      : tab === 'CSPDCL review'
      ? buckets.cspdcl
      : tab === 'Approved'
      ? buckets.approved
      : tab === 'Dropped'
      ? buckets.dropped
      : []
  const rows = applyQueueFilter(current, filter).sort(
    (a, b) =>
      (b.createdAt || b.updatedAt || b.survey.surveyDate || '').localeCompare(a.createdAt || a.updatedAt || a.survey.surveyDate || '') ||
      (b.id || '').localeCompare(a.id || '')
  )
  const paged = usePaged(rows, 25)

  return (
    <div className="page-wrap work-first">
      <PageHeader
        eyebrow="Execution · Stage 2"
        title="Survey & Feasibility"
        description="Site survey with geotagged photos, roof and shade check, existing-RTS declaration and consumer signature. Feasibility report due 5 days from allotment."
      />

      <div className="mini-stats">
        <MiniStat label="To survey" value={buckets.toSurvey.length} hint={blocked ? `${blocked} blocked — no work order` : undefined} active={tab === 'To survey'} onClick={() => setTab('To survey')} />
        <MiniStat label="Pending at D4 or later" value={d4Pending} tone={d4Pending ? 'warn' : undefined} />
        <MiniStat label="Past D5 tender limit" value={overdue} tone={overdue ? 'bad' : 'good'} />
        <MiniStat label="Awaiting review" value={buckets.awaiting.length} active={tab === 'Awaiting review'} onClick={() => setTab('Awaiting review')} />
        <MiniStat label="With CSPDCL (not feasible)" value={buckets.cspdcl.length} tone={buckets.cspdcl.length ? 'warn' : undefined} active={tab === 'CSPDCL review'} onClick={() => setTab('CSPDCL review')} />
        <MiniStat label="Approved" value={buckets.approved.length} tone="good" active={tab === 'Approved'} onClick={() => setTab('Approved')} />
        <MiniStat label="Dropped" value={buckets.dropped.length} active={tab === 'Dropped'} onClick={() => setTab('Dropped')} />
      </div>

      <Tabs tabs={TABS} value={tab} onChange={setTab} counts={{ 'To survey': buckets.toSurvey.length, 'Awaiting review': buckets.awaiting.length, 'CSPDCL review': buckets.cspdcl.length, Approved: buckets.approved.length, Dropped: buckets.dropped.length, 'Lot feasibility reports': lockedLots.length }} />

      {tab === 'Lot feasibility reports' ? (
        <LotReports lots={lockedLots} onMark={setReport} />
      ) : (
        <section className="card table-card">
          <QueueFilters value={filter} onChange={setFilter} lots={lockedLots} ips={ips} beneficiaries={current} />
          {lockedLots.length === 0 ? (
            <EmptyBlock icon={Lock} title="No locked lots" text="Surveys start once a lot's beneficiary list is imported and locked, and sites are assigned through work orders." />
          ) : rows.length === 0 ? (
            <EmptyBlock icon={ClipboardCheck} title={current.length ? 'Nothing matches these filters' : `Nothing in “${tab}”`} />
          ) : (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Serial No.</th>
                      <th>Register Date</th>
                      <th>Beneficiary Name</th>
                      <th>Application No.</th>
                      <th>Sub-division</th>
                      <th>District</th>
                      <th>Lot</th>
                      <th>Capacity (kW)</th>
                      <th>IP</th>
                      {tab === 'CSPDCL review' ? (
                        <th>Reason Not Feasible</th>
                      ) : tab === 'Approved' ? (
                        <>
                          <th>Survey Date</th>
                          <th>Current Stage</th>
                        </>
                      ) : tab === 'Dropped' ? (
                        <th>Reason</th>
                      ) : (
                        <>
                          <th>Survey Due (D5)</th>
                          <th>Days Left</th>
                        </>
                      )}
                      {tab === 'CSPDCL review' ? (
                        <>
                          <th>Status</th>
                          <th>With CSPDCL Since</th>
                        </>
                      ) : tab === 'Approved' ? (
                        <>
                          <th>Feasible</th>
                          <th>Approved At</th>
                        </>
                      ) : (
                        <>
                          <th>Status</th>
                          {tab !== 'Dropped' && <th>Existing RTS</th>}
                          {tab === 'Awaiting review' && <th>Submitted At</th>}
                        </>
                      )}
                      <th className="text-right sticky-action-header">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.slice.map((b) => {
                      const due = surveyDue(b)
                      const ok = assigned(b)
                      return (
                        <tr key={b.id}>
                          <td data-label="Serial No."><SerialBadge value={cSerial.forLot(b.lotId) || b.serialNo || b.referenceNo} fallback={b.id} /></td>
                          <td data-label="Register Date"><RegDateCell value={b.createdAt} /></td>
                          <td data-label="Beneficiary Name">
                            <button type="button" className="cell-title" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setView(b.id)}>
                              <strong>{b.name}</strong>
                            </button>
                          </td>
                          <td data-label="Application No.">{b.appNo || '—'}</td>
                          <td data-label="Sub-division">{b.subDivision || '—'}</td>
                          <td data-label="District">{b.district || '—'}</td>
                          <td data-label="Lot">{lotMap.get(b.lotId)?.lotNo || '—'}</td>
                          <td data-label="Capacity (kW)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{b.sanctionedKw}</td>
                          <td data-label="IP">{b.ipId ? ipMap.get(b.ipId)?.name : <Chip tone="bad">No work order</Chip>}</td>
                          {tab === 'CSPDCL review' ? (
                            <td data-label="Reason Not Feasible" style={{ maxWidth: 260, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{b.survey.feasibilityRemarks || '—'}</td>
                          ) : tab === 'Approved' ? (
                            <>
                              <td data-label="Survey Date">{fmtDate(b.survey.surveyDate)}</td>
                              <td data-label="Current Stage"><Chip tone="info">{stageOf(b)}</Chip></td>
                            </>
                          ) : tab === 'Dropped' ? (
                            <td data-label="Reason" style={{ maxWidth: 260, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{b.survey.existingRts === 'Yes' ? 'Existing rooftop solar' : `CSPDCL rejected ${fmtDate(b.survey.cspdclReviewDate)}: ${b.survey.cspdclReviewRemarks || ''}`}</td>
                          ) : (
                            <>
                              <td data-label="Survey Due (D5)"><strong>{fmtDate(due)}</strong></td>
                              <td data-label="Days Left"><DaysChip days={daysBetween(today(), due)} /></td>
                            </>
                          )}
                          {tab === 'CSPDCL review' ? (
                            <>
                              <td data-label="Status"><Chip tone="warn">Awaiting CSPDCL</Chip></td>
                              <td data-label="With CSPDCL Since">{fmtDate(b.survey.acceptedAt)}</td>
                            </>
                          ) : tab === 'Approved' ? (
                            <>
                              <td data-label="Feasible">
                                <Chip tone="good">{b.survey.feasible === 'No' ? 'CSPDCL Approved' : 'Yes'}</Chip>
                              </td>
                              <td data-label="Approved At">{fmtDateTime(b.survey.cspdclReviewDate || b.survey.acceptedAt)}</td>
                            </>
                          ) : (
                            <>
                              <td data-label="Status">
                                <Chip tone={b.survey.status === 'Returned' ? 'bad' : b.survey.status === 'Submitted' ? 'info' : b.survey.status === 'Accepted' ? 'good' : 'warn'}>{b.survey.status}</Chip>
                              </td>
                              {tab !== 'Dropped' && (
                                <td data-label="Existing RTS">
                                  {b.survey.existingRts === 'Yes' ? <Chip tone="bad">Yes</Chip> : b.survey.existingRts || '—'}
                                </td>
                              )}
                              {tab === 'Awaiting review' && (
                                <td data-label="Submitted At">{b.survey.submittedAt ? fmtDateTime(b.survey.submittedAt) : '—'}</td>
                              )}
                            </>
                          )}
                          <td data-label="Action" className="text-right sticky-action-cell">
                            <div className="row-actions">
                              <button type="button" className="action-icon-btn" title="View record" onClick={() => setView(b.id)}>
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              {tab === 'CSPDCL review' ? (
                                <ProcessActionButton
                                  status="action-required"
                                  basePath="/survey"
                                  tab="CSPDCL review"
                                  responsibleRole="Liaison team (district)"
                                  reason="Awaiting CSPDCL feasibility decision"
                                  onClick={() => setReview(b)}
                                  compact
                                />
                              ) : tab === 'Dropped' || tab === 'Approved' ? null : !ok ? (
                                <ProcessActionButton
                                  status="blocked"
                                  href={`/work-orders?focus=${encodeURIComponent(b.lotId)}`}
                                  basePath="/work-orders"
                                  responsibleRole="Project Coordinator"
                                  reason="No active IP work order assigned"
                                  compact
                                />
                              ) : (
                                <ProcessActionButton
                                  status={today() > due ? 'overdue' : b.survey.status === 'Returned' ? 'action-required' : 'pending'}
                                  basePath="/survey"
                                  tab={tab}
                                  responsibleRole="Survey team / IP surveyor"
                                  reason={today() > due ? 'Survey past D5 deadline' : b.survey.status === 'Returned' ? 'Survey returned for correction' : 'Survey pending'}
                                  dueDate={due}
                                  onClick={() => setOpen(b.id)}
                                  compact
                                />
                              )}
                            </div>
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
      )}

      {open && <SurveyFormModal id={open} onClose={() => setOpen(null)} />}
      {view && <BeneficiaryDrawer id={view} onClose={() => setView(null)} />}
      {review && <CspdclReviewModal b={review} onClose={() => setReview(null)} />}
      {report && <MarkReportModal lot={report} onClose={() => setReport(null)} />}
    </div>
  )
}

// ---------------- CSPDCL review of non-feasible sites ----------------

function CspdclReviewModal({ b, onClose }: { b: Beneficiary; onClose: () => void }) {
  const lot = useLotMap().get(b.lotId)
  const settings = useSettings()
  const [decision, setDecision] = useState<'' | 'Approved' | 'Rejected'>('')
  const [date, setDate] = useState(today())
  const [remarks, setRemarks] = useState('')
  const dateError = reviewDateError(date, b.survey)
  const submit = () => {
    if (!decision) return toast('Select CSPDCL decision', 'error')
    if (dateError) return toast(dateError, 'error')
    if (decision === 'Rejected' && !remarks.trim()) return toast('Record CSPDCL remarks for a rejection', 'error')
    const ok = updateBeneficiary(
      b.id,
      (x) => ({ ...x, survey: { ...x.survey, cspdclReview: decision, cspdclReviewDate: date, cspdclReviewRemarks: remarks.trim() } })
    )
    if (reportSave(ok, decision === 'Approved' ? `${b.name} approved by CSPDCL — moves to Design` : `${b.name} rejected by CSPDCL — site dropped`)) onClose()
  }
  const dueIfApproved = lot && date ? siteDueDate({ ...b, survey: { ...b.survey, cspdclReview: 'Approved', cspdclReviewDate: date } }, lot, settings.sla) : ''
  return (
    <Modal
      size="narrow"
      eyebrow={`Application ${b.appNo}`}
      title="CSPDCL review decision"
      subtitle={`${b.name} · surveyed not feasible: ${b.survey.feasibilityRemarks}`}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn">
            <Gavel className="w-4 h-4" /> Save decision
          </button>
        </>
      }
    >
      <div className="form-grid">
        <SelectField label="CSPDCL decision" required value={decision} options={['Approved', 'Rejected']} onChange={(v) => setDecision(v as typeof decision)} />
        <DateField label="Decision date" required value={date} max={today()} error={dateError || undefined} onChange={setDate} />
        <TextArea label="CSPDCL remarks" span2 value={remarks} onChange={setRemarks} />
      </div>
      {decision === 'Approved' && dueIfApproved && <NoteBanner>Approved site gets its own due date: {fmtDate(dueIfApproved)} (decision date + {settings.sla.commissionDaysAfterReport} days).</NoteBanner>}
      {decision === 'Rejected' && <NoteBanner>The site will be dropped from the lot and excluded from lot value, LD and billing.</NoteBanner>}
    </Modal>
  )
}

// ---------------- Lot feasibility reports ----------------

function LotReports({ lots, onMark }: { lots: Lot[]; onMark: (l: Lot) => void }) {
  const all = useBeneficiaries()
  const settings = useSettings()
  const ipMap = useIpMap()

  const exportReport = (lot: Lot) => {
    const list = all.filter((b) => b.lotId === lot.id)
    downloadCsv(`${lot.lotNo}-feasibility-report.csv`, [
      ['Lot', lot.lotNo, 'Allotment letter', lot.allotmentLetterNo, 'D0', lot.allotmentDate],
      [],
      ['Application No', 'Name', 'Consumer No', 'kW', 'Sub-division', 'IP', 'Survey date', 'Surveyor', 'Roof type', 'Usable area (sq m)', 'Shade', 'Orientation', 'Structure', 'Existing RTS', 'Feasible', 'Remarks', 'Photos', 'Consumer signed', 'Survey status', 'CSPDCL review'],
      ...list.map((b) => [
        b.appNo,
        b.name,
        b.consumerNo,
        b.sanctionedKw,
        b.subDivision,
        b.ipId ? ipMap.get(b.ipId)?.name : '',
        b.survey.surveyDate,
        b.survey.surveyor,
        b.survey.roofType,
        b.survey.usableArea || '',
        b.survey.shade,
        b.survey.orientation,
        b.survey.structureType,
        b.survey.existingRts,
        b.survey.feasible,
        b.survey.feasibilityRemarks,
        b.survey.photos.length,
        b.survey.consumerSigned ? 'Yes' : 'No',
        b.survey.status,
        b.survey.cspdclReview,
      ]),
    ])
  }

  if (!lots.length) return <EmptyBlock icon={Lock} title="No locked lots" />
  return (
    <section className="card table-card">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Lot No.</th>
              <th>District</th>
              <th>D0 Allotment Date</th>
              <th>D5 Target Date</th>
              <th>Total Sites</th>
              <th>Submitted</th>
              <th>Accepted</th>
              <th>Feasible</th>
              <th>Not Feasible</th>
              <th>Ineligible</th>
              <th>Report Status</th>
              <th>Report Sent Date</th>
              <th>Report Ref</th>
              <th>Lot Due Date</th>
              <th>1 Month From D0</th>
              <th className="text-right sticky-action-header">Actions</th>
            </tr>
          </thead>
          <tbody>
            {lots.map((lot) => {
              const list = all.filter((b) => b.lotId === lot.id)
              const accepted = list.filter((b) => b.survey.status === 'Accepted')
              const submitted = list.filter((b) => b.survey.status === 'Submitted').length
              const d5 = addDays(lot.allotmentDate, settings.sla.surveyDays)
              const feasible = accepted.filter((b) => b.survey.feasible === 'Yes' && b.survey.existingRts !== 'Yes').length
              const ineligible = accepted.filter((b) => b.survey.existingRts === 'Yes').length
              const notFeasible = accepted.length - feasible - ineligible
              const complete = list.length > 0 && accepted.length === list.length
              const s = summarizeLot(lot, all, settings)
              return (
                <tr key={lot.id}>
                  <td data-label="Lot No." className="strong-cell">{lot.lotNo}</td>
                  <td data-label="District">{lot.district || '—'}</td>
                  <td data-label="D0 Allotment Date">{fmtDate(lot.allotmentDate)}</td>
                  <td data-label="D5 Target Date">{fmtDate(d5)}</td>
                  <td data-label="Total Sites" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{list.length}</td>
                  <td data-label="Submitted" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{submitted}</td>
                  <td data-label="Accepted" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{accepted.length}</td>
                  <td data-label="Feasible" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{feasible}</td>
                  <td data-label="Not Feasible" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{notFeasible}</td>
                  <td data-label="Ineligible" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{ineligible}</td>
                  <td data-label="Report Status">
                    {lot.feasibilityReportDate ? (
                      <Chip tone={lot.feasibilityReportDate > d5 ? 'warn' : 'good'}>Sent</Chip>
                    ) : (
                      <DaysChip days={daysBetween(today(), d5)} />
                    )}
                  </td>
                  <td data-label="Report Sent Date">{lot.feasibilityReportDate ? fmtDate(lot.feasibilityReportDate) : '—'}</td>
                  <td data-label="Report Ref">{lot.feasibilityReportRef || '—'}</td>
                  <td data-label="Lot Due Date">{fmtDate(s.dueDate)}</td>
                  <td data-label="1 Month From D0">{fmtDate(s.monthDueDate)}</td>
                  <td data-label="Actions" className="text-right sticky-action-cell">
                    <div className="row-actions">
                      <button type="button" className="outline-btn btn-sm" onClick={() => exportReport(lot)} disabled={!list.length}>
                        <FileDown className="w-3 h-3" /> Export report
                      </button>
                      <button
                        type="button"
                        className="primary-btn btn-sm"
                        disabled={!complete}
                        title={complete ? '' : 'Every beneficiary in the lot needs an accepted survey first'}
                        onClick={() => onMark(lot)}
                      >
                        <Send className="w-3 h-3" /> {lot.feasibilityReportDate ? 'Update sent date' : 'Mark sent to CSPDCL'}
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function MarkReportModal({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  const settings = useSettings()
  const [date, setDate] = useState(lot.feasibilityReportDate || today())
  const [ref, setRef] = useState(lot.feasibilityReportRef || '')
  const d5 = addDays(lot.allotmentDate, settings.sla.surveyDays)
  const submit = () => {
    const bad = feasibilityDateError(date, lot.allotmentDate)
    if (bad) return toast(bad, 'error')
    if (reportSave(patch<Lot>('lots', lot.id, (l) => ({ ...l, feasibilityReportDate: date, feasibilityReportRef: ref.trim() })), `Feasibility report of ${lot.lotNo} recorded — commissioning due ${fmtDate(addDays(date, settings.sla.commissionDaysAfterReport))}`))
      onClose()
  }
  return (
    <Modal
      size="narrow"
      eyebrow={`Lot ${lot.lotNo}`}
      title="Feasibility report sent to CSPDCL"
      subtitle="This date starts the 25-day commissioning clock for the lot (Corr-1 cl. 1.5)."
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn">
            <Send className="w-4 h-4" /> Save
          </button>
        </>
      }
    >
      <div className="form-grid">
        <DateField label="Date sent" required value={date} max={today()} onChange={setDate} />
        <TextField label="Letter / email reference" value={ref} onChange={setRef} />
      </div>
      {date > d5 && (
        <div className="gate-box bad">
          <strong>
            <AlertTriangle className="w-4 h-4" /> After the D5 limit ({fmtDate(d5)}) — {daysBetween(d5, date)} day(s) late.
          </strong>
        </div>
      )}
      {date && <NoteBanner>Lot commissioning due date becomes {fmtDate(addDays(date, settings.sla.commissionDaysAfterReport))} (report date + {settings.sla.commissionDaysAfterReport} days). One month from allotment is {fmtDate(monthDueDate(lot))}.</NoteBanner>}
    </Modal>
  )
}
