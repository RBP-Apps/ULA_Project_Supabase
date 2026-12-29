'use client'

import React, { useEffect, useState } from 'react'
import { Save, Send, CheckCircle2, Undo2, ClipboardCheck, Camera, PenLine, AlertTriangle, RotateCcw } from 'lucide-react'
import {
  Modal,
  FormSection,
  TextField,
  NumberField,
  DateField,
  SelectField,
  TextArea,
  CheckField,
  FileField,
  PhotoList,
  GateBox,
  NoteBanner,
  FileChip,
  Chip,
  reportSave,
  toast,
  useUserName,
} from '../ui'
import { SignaturePad } from './SignaturePad'
import { DynamicSelect } from '../DynamicSelect'
import { useBeneficiaries, useLotMap, updateBeneficiary } from '@/lib/ula/data'
import { deleteFile } from '@/lib/ula/files'
import {
  surveyGate,
  surveyRequirements,
  ROOF_TYPES,
  STRUCTURE_TYPES,
  ORIENTATIONS,
  SHADE_LEVELS,
  SURVEY_PHOTO_MIN,
  stageOf,
  nowIso,
  today,
  indiaToday,
  addDays,
  useSettings,
  fmtDate,
  fmtDateTime,
} from '@/lib/ula/workflow'
import { firstError, surveyErrors } from '@/lib/ula/rules'
import type { SurveyData } from '@/lib/ula/types'

const RTS_NOTE = 'Existing rooftop solar found — household ineligible (Sec-1 cl. 1.2)'

export function SurveyFormModal({ id, onClose }: { id: string; onClose: () => void }) {
  const bens = useBeneficiaries()
  const lots = useLotMap()
  const settings = useSettings()
  const user = useUserName()
  const b = bens.find((x) => x.id === id)
  const [s, setS] = useState<SurveyData | null>(b ? b.survey : null)
  const [sigMode, setSigMode] = useState<'pad' | 'upload'>('pad')
  const [statusNoticeDismissed, setStatusNoticeDismissed] = useState(false)

  useEffect(() => {
    if (b && !s) setS(b.survey)
  }, [b, s])

  if (!b || !s) {
    return (
      <Modal title="Beneficiary not found" onClose={onClose}>
        <p className="muted">This record no longer exists.</p>
      </Modal>
    )
  }

  const lot = lots.get(b.lotId)
  const editable = s.status === 'Pending' || s.status === 'Returned'
  const reviewing = b.survey.status === 'Submitted'
  const requirements = surveyRequirements({ ...b, survey: s })
  const missing = requirements.filter((r) => !r.done).map((r) => r.label)
  const errors = surveyErrors(s)
  const invalid = firstError(errors)
  const due = lot ? addDays(lot.allotmentDate, settings.sla.surveyDays) : ''
  const isOverdue = Boolean(due && s.status !== 'Accepted' && today() > due)
  const isPendingReturned = s.status === 'Returned' && Boolean(s.returnReason)
  const centerNotice =
    !statusNoticeDismissed && (isPendingReturned || isOverdue)
      ? {
          title: isPendingReturned ? 'Survey Returned — Action Required' : 'Survey Overdue (Pending Past D5 Limit)',
          text: isPendingReturned
            ? `Returned reason: ${s.returnReason}`
            : `This survey for ${b.name} (${b.appNo}) is still ${s.status} and past its due date (${fmtDate(due)}). Please complete and submit it immediately.`,
        }
      : null
  const canReopen = b.survey.status === 'Accepted' && b.design.status !== 'Approved' && b.design.status !== 'Submitted' && !b.dispatchId

  const set = <K extends keyof SurveyData>(k: K, v: SurveyData[K]) =>
    setS((x) => {
      if (!x) return x
      const next = { ...x, [k]: v }
      if (k === 'existingRts') {
        if (v === 'Yes') {
          next.feasible = 'No'
          if (!next.feasibilityRemarks.trim()) next.feasibilityRemarks = RTS_NOTE
        } else if (x.existingRts === 'Yes') {
          // Always clear remark & auto-set feasibility when switching Yes -> No / blank
          next.feasibilityRemarks = ''
          if (x.feasible === 'No') next.feasible = ''
        }
      } else if (k === 'feasible' && x.feasible === 'No' && v === 'Yes') {
        next.feasibilityRemarks = ''
      }
      return next
    })

  /** Files are written immediately so the stored record never points at a removed file. */
  const setFile = (patchS: Partial<SurveyData>) => {
    const next = { ...s, ...patchS }
    setS(next)
    updateBeneficiary(b.id, (x) => ({ ...x, survey: { ...x.survey, ...patchS } }), user)
  }

  const persist = (next: SurveyData, msg: string, action: string) => {
    if (reportSave(updateBeneficiary(b.id, (x) => ({ ...x, survey: next }), user, action), msg)) {
      setS(next)
      return true
    }
    return false
  }

  const saveDraft = () => {
    if (invalid) return toast(invalid, 'error')
    persist({ ...s, surveyor: s.surveyor || user }, 'Survey draft saved', 'Survey draft saved')
  }

  const submit = () => {
    if (invalid) return toast(invalid, 'error')
    if (missing.length) return toast(`Cannot submit survey: ${missing.join(', ')}`, 'error')
    if (persist({ ...s, surveyor: s.surveyor || user, status: 'Submitted', submittedAt: nowIso(), returnReason: undefined }, 'Survey submitted for review', 'Survey submitted')) onClose()
  }

  const accept = () => {
    const gate = surveyGate(b)
    if (gate.length) return toast(`Cannot accept survey: ${gate.join(', ')}`, 'error')
    const next: SurveyData = { ...b.survey, status: 'Accepted', acceptedAt: nowIso(), cspdclReview: b.survey.feasible === 'No' && b.survey.existingRts !== 'Yes' ? 'Pending' : b.survey.cspdclReview }
    const msg =
      b.survey.existingRts === 'Yes'
        ? 'Survey accepted — site dropped (existing rooftop solar)'
        : b.survey.feasible === 'No'
          ? 'Survey accepted — site sent for CSPDCL review (not feasible)'
          : 'Survey accepted — site moves to Design'
    if (persist(next, msg, `Survey accepted${b.survey.feasible === 'No' ? ' (not feasible)' : ''}`)) onClose()
  }

  const returnSurvey = () => {
    const reason = window.prompt('Reason for returning this survey to the surveyor:')
    if (!reason?.trim()) return
    if (persist({ ...b.survey, status: 'Returned', returnReason: reason.trim() }, 'Survey returned to surveyor', `Survey returned: ${reason.trim()}`)) onClose()
  }

  const reopen = () => {
    const reason = window.prompt('Reason for reopening this accepted survey:')
    if (!reason?.trim()) return
    persist({ ...b.survey, status: 'Returned', returnReason: reason.trim(), acceptedAt: undefined, cspdclReview: '', cspdclReviewDate: undefined, cspdclReviewRemarks: undefined }, 'Survey reopened for correction', `Survey reopened: ${reason.trim()}`)
  }

  return (
    <>
    <Modal
      size="wide"
      eyebrow={`${lot?.lotNo || ''} · Application ${b.appNo}`}
      title={`Survey — ${b.name}`}
      subtitle={`${b.sanctionedKw} kW · ${b.address} · ${b.mobile} · consumer ${b.consumerNo}`}
      onClose={onClose}
      footer={
        <>
          <span style={{ marginRight: 'auto' }} className="row">
            <Chip tone={s.status === 'Accepted' ? 'good' : s.status === 'Returned' ? 'bad' : s.status === 'Submitted' ? 'info' : 'warn'}>{s.status}</Chip>
            <small className="muted">Stage: {stageOf(b)}</small>
          </span>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Close
          </button>
          {editable && (
            <>
              <button type="button" className="outline-btn" onClick={saveDraft}>
                <Save className="w-4 h-4" /> Save draft
              </button>
              <button type="button" className="primary-btn" onClick={submit} disabled={missing.length > 0} title={missing.length ? `${missing.length} item(s) still pending` : undefined}>
                <Send className="w-4 h-4" /> Submit survey
              </button>
            </>
          )}
          {reviewing && (
            <>
              <button type="button" className="danger-btn" onClick={returnSurvey}>
                <Undo2 className="w-4 h-4" /> Return
              </button>
              <button type="button" className="primary-btn" onClick={accept}>
                <CheckCircle2 className="w-4 h-4" /> Accept survey
              </button>
            </>
          )}
          {canReopen && (
            <button type="button" className="outline-btn" onClick={reopen}>
              <RotateCcw className="w-4 h-4" /> Reopen
            </button>
          )}
        </>
      }
    >
      {s.status === 'Returned' && s.returnReason && (
        <div className="gate-box bad">
          <strong>
            <AlertTriangle className="w-4 h-4" /> Returned: {s.returnReason}
          </strong>
        </div>
      )}
      {due && s.status !== 'Accepted' && (
        <NoteBanner>
          Feasibility and survey report due {fmtDate(due)} (lot D0 + {settings.sla.surveyDays} days, Corr-1 cl. 1.5).
          {today() > due ? ' This survey is past the tender limit.' : ''}
        </NoteBanner>
      )}
      {editable && <GateBox missing={missing} title={`${requirements.length - missing.length} of ${requirements.length} survey items completed — ${missing.length} pending`} okText={`All ${requirements.length} survey items captured — ready to submit`} />}
      {reviewing && <NoteBanner>Submitted {fmtDateTime(s.submittedAt)} by {s.surveyor || 'surveyor'}. Review photos and details, then accept or return.</NoteBanner>}

      <FormSection title="Site assessment" icon={ClipboardCheck}>
        <div className="form-grid">
          <DateField label="Survey date" value={s.surveyDate} max={indiaToday()} error={editable ? errors.surveyDate : undefined} onChange={(v) => set('surveyDate', v)} disabled={!editable} />
          <TextField label="Surveyor" value={s.surveyor} placeholder={user} onChange={(v) => set('surveyor', v)} disabled={!editable} />
          <DynamicSelect category="roof_type" label="Roof type" value={s.roofType} onChange={(v) => set('roofType', v)} disabled={!editable} />
          <NumberField label="Usable roof area (sq m)" min={0} error={editable ? errors.usableArea : undefined} value={s.usableArea} onChange={(v) => set('usableArea', v)} disabled={!editable} hint={b.sanctionedKw ? `Typically ~10 sq m per kW → ${b.sanctionedKw * 10} sq m` : undefined} />
          <DynamicSelect category="shade_level" label="Shade" value={s.shade} onChange={(v) => set('shade', v)} disabled={!editable} />
          <DynamicSelect category="orientation" label="Orientation" value={s.orientation} onChange={(v) => set('orientation', v)} disabled={!editable} />
          <DynamicSelect category="structure_type" label="Structure type" value={s.structureType} onChange={(v) => set('structureType', v)} disabled={!editable} />
          <SelectField
            label="Existing rooftop solar?"
            value={s.existingRts}
            options={['No', 'Yes']}
            onChange={(v) => set('existingRts', v as SurveyData['existingRts'])}
            disabled={!editable}
            error={s.existingRts === 'Yes' ? 'Ineligible — household already has rooftop solar' : undefined}
          />
          <SelectField
            label="Feasible?"
            value={s.feasible}
            options={['Yes', 'No']}
            onChange={(v) => set('feasible', v as SurveyData['feasible'])}
            disabled={!editable || s.existingRts === 'Yes'}
            hint={s.feasible === 'No' && s.existingRts !== 'Yes' ? 'Non-feasible sites go to CSPDCL for review' : undefined}
          />
          <SelectField label="Consumer consent" value={s.consent || 'Pending'} options={['Pending', 'Accepted', 'Refused']} onChange={(v) => set('consent', (v || 'Pending') as SurveyData['consent'])} hint="Must be Accepted before dispatch" disabled={!editable} />
          <TextArea label={s.feasible === 'No' ? 'Reason not feasible *' : 'Feasibility remarks'} value={s.feasibilityRemarks} onChange={(v) => set('feasibilityRemarks', v)} disabled={!editable} />
        </div>
      </FormSection>

      <FormSection title="Electricity bill">
        <FileField label="Latest electricity bill" value={s.electricityBill} onChange={(f) => setFile({ electricityBill: f })} disabled={!editable} accept={['.pdf', 'image/']} />
      </FormSection>

      <FormSection title="Pre-installation geotagged photos (roof, space, shade obstacles)" icon={Camera}>
        <PhotoList value={s.photos} disabled={!editable} onChange={(p) => setFile({ photos: p })} />
      </FormSection>

      <FormSection
        title="Consumer signature"
        icon={PenLine}
        aside={
          editable && !s.signature ? (
            <select className="filter-select" value={sigMode} onChange={(e) => setSigMode(e.target.value as 'pad' | 'upload')} aria-label="Signature method">
              <option value="pad">Sign on screen</option>
              <option value="upload">Upload signed sheet</option>
            </select>
          ) : undefined
        }
      >
        {s.signature ? (
          <div className="row">
            <FileChip
              file={s.signature}
              disabled={!editable}
              onRemove={() => {
                deleteFile(s.signature!.id)
                setFile({ signature: undefined, consumerSigned: false })
              }}
            />
          </div>
        ) : !editable ? (
          <span className="muted" style={{ fontSize: 11 }}>No signature captured.</span>
        ) : sigMode === 'pad' ? (
          <SignaturePad onSaved={(f) => setFile({ signature: f, consumerSigned: true })} />
        ) : (
          <FileField label="Signed survey sheet / signature image" value={undefined} accept={['image/', '.pdf']} onChange={(f) => f && setFile({ signature: f, consumerSigned: true })} />
        )}
        <CheckField label="Consumer has signed the survey" checked={s.consumerSigned} onChange={(v) => set('consumerSigned', v)} disabled={!editable} />
      </FormSection>
    </Modal>

    {centerNotice && (
      <div
        className="center-error-backdrop"
        role="alertdialog"
        aria-modal="true"
        onMouseDown={() => setStatusNoticeDismissed(true)}
      >
        <div className="center-error-modal" onMouseDown={(e) => e.stopPropagation()}>
          <div className="center-error-icon">
            <AlertTriangle className="w-9 h-9" />
          </div>
          <h2>{centerNotice.title}</h2>
          <p className="center-error-text">{centerNotice.text}</p>
          <button
            type="button"
            className="center-error-btn"
            autoFocus
            onClick={() => setStatusNoticeDismissed(true)}
          >
            OK, Got It
          </button>
        </div>
      </div>
    )}
    </>
  )
}
