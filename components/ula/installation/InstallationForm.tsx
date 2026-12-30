'use client'

import React, { useMemo, useState } from 'react'
import { Save, Send, Play, HardHat, ScanLine, Camera, FileSignature, Gauge, AlertTriangle } from 'lucide-react'
import {
  Modal,
  FormSection,
  CheckField,
  TextField,
  NumberField,
  DateField,
  TextArea,
  FileField,
  PhotoSlots,
  GateBox,
  Chip,
  NoteBanner,
  reportSave,
  confirmAction,
  toast,
} from '../ui'
import { updateBeneficiary, useBeneficiaries, useLotMap, useIpMap } from '@/lib/ula/data'
import { INSTALL_PHOTOS, boxLabel, installChecklist, installationGate, photoDistanceError, nowIso, today, useSettings, fmtDate } from '@/lib/ula/workflow'
import { indiaDay, installationErrors } from '@/lib/ula/rules'
import type { Beneficiary, InstallationData } from '@/lib/ula/types'
import { lastQcEvent } from './QueueFilters'
import { SerialScannerModal } from './SerialScannerModal'

/** Mobile-first installation checklist for one site. Read-only once submitted to QC. */
export function InstallationForm({ b, onClose }: { b: Beneficiary; onClose: () => void }) {
  const settings = useSettings()
  const allBens = useBeneficiaries()
  const lots = useLotMap()
  const ips = useIpMap()
  const [d, setD] = useState<InstallationData>(() => ({ ...b.installation, checklist: { ...b.installation.checklist }, photos: { ...b.installation.photos } }))
  const [serialText, setSerialText] = useState(b.installation.moduleSerialsScanned.join('\n'))
  const [scannerOpen, setScannerOpen] = useState(false)
  const readOnly = b.installation.status === 'Submitted'
  const set = <K extends keyof InstallationData>(k: K, v: InstallationData[K]) => setD((x) => ({ ...x, [k]: v }))

  // Unique validation for Data Logger ID & M2M SIM Number across all other registered sites
  const normalizedLogger = (d.loggerId || '').trim().toUpperCase()
  const normalizedSim = (d.simNo || '').trim().toUpperCase()

  const duplicateLoggerOwner = useMemo(() => {
    if (!normalizedLogger) return null
    return allBens.find(
      (x) => x.id !== b.id && (x.installation?.loggerId || '').trim().toUpperCase() === normalizedLogger
    ) || null
  }, [allBens, b.id, normalizedLogger])

  const duplicateSimOwner = useMemo(() => {
    if (!normalizedSim) return null
    return allBens.find(
      (x) => x.id !== b.id && (x.installation?.simNo || '').trim().toUpperCase() === normalizedSim
    ) || null
  }, [allBens, b.id, normalizedSim])

  const duplicateErrors = useMemo(() => {
    const errs: string[] = []
    if (duplicateLoggerOwner) {
      errs.push(
        `Duplicate Data Logger ID "${d.loggerId.trim()}" — already registered on ${duplicateLoggerOwner.name} (${duplicateLoggerOwner.referenceNo || duplicateLoggerOwner.appNo}).`
      )
    }
    if (duplicateSimOwner) {
      errs.push(
        `Duplicate M2M SIM number "${d.simNo.trim()}" — already registered on ${duplicateSimOwner.name} (${duplicateSimOwner.referenceNo || duplicateSimOwner.appNo}).`
      )
    }
    return errs
  }, [duplicateLoggerOwner, duplicateSimOwner, d.loggerId, d.simNo])

  const scanned = useMemo(
    () => Array.from(new Set(serialText.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean))),
    [serialText]
  )
  const draft: InstallationData = { ...d, moduleSerialsScanned: scanned }
  const merged: Beneficiary = { ...b, installation: draft }
  const checklist = installChecklist(b)
  const wrong = installationErrors(draft, b.installation, b.received?.at)
  const missing = [...new Set([...installationGate(merged, settings), ...duplicateErrors, ...Object.values(installationErrors({ ...draft, status: 'Submitted' }, b.installation, b.received?.at))])]
  const matched = b.moduleSerials.filter((s) => scanned.includes(s))
  const unexpected = scanned.filter((s) => !b.moduleSerials.includes(s))
  const rejection = b.qc.status === 'Rejected' ? lastQcEvent(b, 'Rejected') : undefined

  const persist = (inst: InstallationData, msg: string, extra?: (x: Beneficiary) => Beneficiary) =>
    reportSave(
      updateBeneficiary(b.id, (x) => (extra ? extra({ ...x, installation: inst }) : { ...x, installation: inst })),
      msg
    )

  // Photos and the signed report are field evidence already written to IndexedDB: persist them at once.
  const persistEvidence = (patchInst: Partial<InstallationData>) => {
    setD((x) => ({ ...x, ...patchInst }))
    updateBeneficiary(b.id, (x) => ({ ...x, installation: { ...x.installation, ...patchInst } }))
  }

  const start = () => {
    const inst: InstallationData = { ...draft, status: 'In Progress', startedAt: d.startedAt || nowIso() }
    if (persist(inst, `Installation started for ${b.name}`)) setD(inst)
  }

  const saveDraft = () => {
    const bad = [...duplicateErrors, ...Object.values(wrong)]
    if (bad.length) return toast(bad.join('\n'), 'error')
    const inst: InstallationData = { ...draft, status: d.status === 'Not Started' ? 'In Progress' : d.status, startedAt: d.startedAt || nowIso() }
    if (persist(inst, 'Draft saved')) setD(inst)
  }

  const submit = () => {
    if (duplicateErrors.length > 0) {
      toast(duplicateErrors.join('\n'), 'error')
      return
    }
    if (missing.length) {
      toast(`Cannot submit — please complete: ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? ` (+${missing.length - 4} more)` : ''}`, 'error')
      return
    }
    if (!confirmAction(`Submit installation of ${b.name} to QC? The checklist becomes read-only until QC reviews it.`)) return
    const inst: InstallationData = { ...draft, status: 'Submitted', submittedAt: nowIso(), startedAt: d.startedAt || nowIso() }
    if (
      persist(inst, `${b.name} submitted to QC`, (x) => ({
        ...x,
        qc: { ...x.qc, status: 'Pending' },
      }))
    )
      onClose()
  }

  const lot = lots.get(b.lotId)

  return (
    <Modal
      size="wide"
      eyebrow={`${lot?.lotNo || ''} · ${b.appNo} · ${b.ipId ? ips.get(b.ipId)?.name || '' : 'No IP'}`}
      title={`Installation — ${b.name}`}
      subtitle={`${b.sanctionedKw} kW · ${b.address}`}
      onClose={onClose}
      footer={
        readOnly ? (
          <button type="button" className="secondary-btn" onClick={onClose}>
            Close
          </button>
        ) : (
          <>
            <span className="muted" style={{ fontSize: 11, marginRight: 'auto' }}>
              {missing.length ? `${missing.length} item(s) pending` : 'Ready for QC'}
            </span>
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            {d.status === 'Not Started' ? (
              <button type="button" className="primary-btn" onClick={start}>
                <Play className="w-4 h-4" /> Start installation
              </button>
            ) : (
              <>
                <button type="button" className="outline-btn" onClick={saveDraft}>
                  <Save className="w-4 h-4" /> Save draft
                </button>
                <button type="button" className="primary-btn" disabled={missing.length > 0} onClick={submit} title={missing.length ? 'Complete every field and photo first' : ''}>
                  <Send className="w-4 h-4" /> Submit to QC
                </button>
              </>
            )}
          </>
        )
      }
    >
      {rejection && (
        <div className="gate-box bad">
          <strong>
            <AlertTriangle className="w-4 h-4" /> Rejected by QC on {fmtDate(rejection.at)} ({rejection.by})
          </strong>
          <div style={{ marginTop: 4 }}>{rejection.remarks}</div>
        </div>
      )}
      {readOnly && <NoteBanner>Submitted to QC on {fmtDate(b.installation.submittedAt)}. Read-only until QC accepts or rejects it.</NoteBanner>}
      {d.status === 'Not Started' && !readOnly && <NoteBanner>Material for this site is acknowledged. Start the installation to unlock the checklist.</NoteBanner>}

      <fieldset disabled={readOnly || d.status === 'Not Started'} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }} className="stack">
        <FormSection title="Work checklist" icon={HardHat} aside={<Chip tone={checklist.every((c) => d.checklist[c]) ? 'good' : 'warn'}>{checklist.filter((c) => d.checklist[c]).length}/{checklist.length}</Chip>}>
          <div className="check-grid">
            {checklist.map((c) => (
              <CheckField key={c} label={c} checked={!!d.checklist[c]} onChange={(v) => set('checklist', { ...d.checklist, [c]: v })} />
            ))}
          </div>
        </FormSection>

        <FormSection title="Serial re-scan and data logger" icon={ScanLine}>
          <div className="form-grid">
            <label className="field span-2">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span>Module serials scanned at site (one per line) *</span>
                {!readOnly && d.status !== 'Not Started' && (
                  <button
                    type="button"
                    className="outline-btn btn-sm"
                    onClick={() => setScannerOpen(true)}
                  >
                    <Camera className="w-3.5 h-3.5 text-teal-600" />
                    <span>Scan with Camera</span>
                  </button>
                )}
              </div>
              <textarea rows={4} value={serialText} onChange={(e) => setSerialText(e.target.value)} style={{ fontFamily: 'monospace' }} placeholder={b.moduleSerials.length ? 'Scan or type each module serial' : 'No module serials were dispatched against this site'} />
              <small className="hint">
                Dispatched: {b.moduleSerials.length} · matched: {matched.length}
                {b.moduleSerials.length - matched.length > 0 && ` · missing: ${b.moduleSerials.filter((s) => !scanned.includes(s)).join(', ')}`}
              </small>
              {unexpected.length > 0 && <small className="err">Not dispatched to this site: {unexpected.join(', ')}</small>}
            </label>
            <TextField
              label="Inverter serial (re-scan)"
              required
              value={d.inverterSerialScanned}
              onChange={(v) => set('inverterSerialScanned', v.trim())}
              error={d.inverterSerialScanned && d.inverterSerialScanned !== b.inverterSerial ? `Does not match dispatched serial ${b.inverterSerial || '(none)'}` : undefined}
              hint={b.inverterSerial ? `Dispatched: ${b.inverterSerial}` : 'No inverter serial dispatched'}
            />
            <DateField label="Installation date" required value={indiaDay(d.installedAt)} min={indiaDay(b.received?.at)} max={today()} error={wrong.installedAt} onChange={(v) => set('installedAt', v)} />
            <TextField
              label="Data logger ID"
              required
              value={d.loggerId}
              onChange={(v) => set('loggerId', v.trim())}
              error={
                duplicateLoggerOwner
                  ? `Already registered on ${duplicateLoggerOwner.name} (${duplicateLoggerOwner.referenceNo || duplicateLoggerOwner.appNo}). Must be unique.`
                  : undefined
              }
              hint="Must be unique across all sites"
            />
            <TextField
              label="M2M SIM number"
              required
              value={d.simNo}
              onChange={(v) => set('simNo', v.trim())}
              error={
                duplicateSimOwner
                  ? `Already registered on ${duplicateSimOwner.name} (${duplicateSimOwner.referenceNo || duplicateSimOwner.appNo}). Must be unique.`
                  : undefined
              }
              hint="Must be unique across all sites"
            />
            <CheckField label="Data logger live (sending data)" checked={d.loggerLive} onChange={(v) => set('loggerLive', v)} />
          </div>
        </FormSection>

        <FormSection title="Post-installation geotagged photos" icon={Camera} aside={<Chip tone={INSTALL_PHOTOS.every((p) => d.photos[p]) ? 'good' : 'warn'}>{INSTALL_PHOTOS.filter((p) => d.photos[p]).length}/{INSTALL_PHOTOS.length}</Chip>}>
          <PhotoSlots slots={INSTALL_PHOTOS} labelOf={(slot) => boxLabel(slot, b)} value={d.photos} check={(at) => photoDistanceError(b, at, settings)} disabled={readOnly || d.status === 'Not Started'} onChange={(p) => persistEvidence({ photos: p })} />
        </FormSection>

        <FormSection title="Report, handover and performance" icon={FileSignature}>
          <div className="form-grid">
            <FileField label="Installation report (signed by consumer and RBP)" required value={d.installReport} onChange={(f) => persistEvidence({ installReport: f })} disabled={readOnly || d.status === 'Not Started'} />
            <NumberField label="PR reading (%)" required min={0} max={100} value={d.prReading} onChange={(v) => set('prReading', v)} hint={`Commissioning needs ≥ ${settings.minPrCommissioning}%`} error={wrong.prReading ? wrong.prReading : d.prReading > 0 && d.prReading < settings.minPrCommissioning ? `Below ${settings.minPrCommissioning}% — check before submitting` : undefined} />
            <CheckField label="Consumer signed the installation report" checked={d.consumerSigned} onChange={(v) => set('consumerSigned', v)} />
            <CheckField label="Consumer trained on operation and safety" checked={d.trainingDone} onChange={(v) => set('trainingDone', v)} />
            <CheckField label="O&M manual and warranty card handed over (English and Hindi)" checked={d.omManualHanded} onChange={(v) => set('omManualHanded', v)} />
            <TextArea label="Remarks" span2 value={d.remarks} onChange={(v) => set('remarks', v)} />
          </div>
        </FormSection>
      </fieldset>

      {!readOnly && d.status !== 'Not Started' && <GateBox missing={missing} okText="All fields and photos complete — ready to submit to QC" />}
      <small className="muted">
        <Gauge className="w-3 h-3 inline" /> Site goes to QC only when every field and photo is filled.
      </small>
      {scannerOpen && (
        <SerialScannerModal
          existingSerials={scanned}
          expectedSerials={b.moduleSerials}
          onAddSerial={(serial) =>
            setSerialText((prev) => {
              const existing = prev
                .split(/[\s,;]+/)
                .map((s) => s.trim())
                .filter(Boolean)
              if (existing.some((s) => s.toUpperCase() === serial.toUpperCase())) return prev
              return [...existing, serial].join('\n')
            })
          }
          onClose={() => setScannerOpen(false)}
        />
      )}
    </Modal>
  )
}
