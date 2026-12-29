// Validation rules shared by the forms and the server, so both always give the same answer.
// Pure functions over stored records (camelCase). `before` is the record already in the database:
// an old value that breaks a rule can stay while other details are edited; a new or changed one must be right.

import type { Beneficiary, InstallationPartner, ItemMaster, Lot, PurchaseOrder, Settings, SurveyData, WorkOrder } from './types'
import type { BankGuaranteeRecord, Contract, InsurancePolicyRecord, Status } from '../types'
import { addDays, daysBetween, fmtDate, indiaToday, lotDueDate, stageOf } from './workflow-core'

/** Field name -> message. Empty = valid. */
export type FieldErrors = Record<string, string>

export const firstError = (e: FieldErrors): string | null => Object.values(e)[0] ?? null

const day = (s?: string) => (s || '').slice(0, 10)

// ---------------- contracts ----------------

export const INSPECTION_ADVANCE_NOTICE_DAYS = 15 // 15 days ahead (Sec-5 cl. 12.11.4-12.11.5)

/** One inspection notice rule for the contract form and the purchase order. */
export function inspectionNoticeError(noticeDate: string, inspectionDate: string): string | null {
  if (!noticeDate || !inspectionDate) return null
  const days = daysBetween(noticeDate, inspectionDate)
  return days < INSPECTION_ADVANCE_NOTICE_DAYS
    ? `Inspection notice must be at least ${INSPECTION_ADVANCE_NOTICE_DAYS} days ahead (currently ${days} day(s)).`
    : null
}

/** `form`: the form takes a lost approval back by itself, so one that is still there was chosen by hand and is refused. */
export function contractErrors(after: Contract, before?: Contract, form = false): FieldErrors {
  const e: FieldErrors = {}
  const changed = !before || day(after.loaDate) !== day(before.loaDate) || day(after.loaAcceptanceDate) !== day(before.loaAcceptanceDate)
  if (changed && after.loaDate && after.loaAcceptanceDate && day(after.loaAcceptanceDate) < day(after.loaDate)) {
    e.loaAcceptanceDate = 'Acceptance date cannot be before the issue date'
  }
  // An approval just given needs its evidence. One that lost it is taken back instead (withLiveStatuses).
  for (const [key, a] of Object.entries(contractApprovals(after))) {
    const was = before && contractApprovals(before)[key]?.status
    if (a.done.includes(a.status) && a.missing.length && (form || was !== a.status)) e[key] = `${a.label} cannot be ${a.status} without: ${a.missing.join(', ')}`
  }
  return e
}

export interface Approval {
  label: string
  status: Status
  /** Statuses that claim the item is complete */
  done: Status[]
  missing: string[]
}

const lacking = (parts: Record<string, unknown>) => Object.entries(parts).filter(([, v]) => !String(v ?? '').trim()).map(([k]) => k)

/** The items of a contract that count as complete only with their number, date and document. Keys name the status field. */
export function contractApprovals(c: Contract): Record<string, Approval> {
  const out: Record<string, Approval> = {
    loaAcceptanceStatus: { label: 'LOA', status: c.loaAcceptanceStatus, done: ['Accepted'], missing: lacking({ 'LOA number': c.loaNumber, 'acceptance date': c.loaAcceptanceDate, document: c.loaDocument }) },
    agreementStatus: { label: 'Agreement', status: c.agreementStatus, done: ['Signed'], missing: lacking({ 'agreement number': c.agreementNumber, 'signed date': c.signedDate, document: c.agreementDocument }) },
    gtpStatus: { label: 'GTP', status: c.gtpStatus, done: ['Approved'], missing: lacking({ 'reference number': c.gtpNumber, 'approved date': c.gtpApprovedDate, document: c.gtpDocument }) },
    drawingStatus: { label: 'Drawings', status: c.drawingStatus, done: ['Approved'], missing: lacking({ 'reference number': c.drawingNumber, 'approved date': c.drawingApprovedDate, document: c.drawingDocument }) },
  }
  for (const [i, g] of (Array.isArray(c.bankGuarantees) ? c.bankGuarantees : []).entries()) {
    out[`bg:${g.id}`] = { label: `Bank guarantee #${i + 1}`, status: g.status, done: ['Approved', 'Active'], missing: bgMissing(g) }
  }
  return out
}

export const bgMissing = (g: Pick<BankGuaranteeRecord, 'bgNumber' | 'issueDate' | 'document'>) => lacking({ 'BG number': g.bgNumber, 'issue date': g.issueDate, document: g.document })
export const policyMissing = (p: { policyNumber?: string; startDate?: string; expiryDate?: string; document?: string }) =>
  lacking({ 'policy number': p.policyNumber, 'start date': p.startDate, 'expiry date': p.expiryDate, document: p.document })

/** LOA and agreement: complete only with every part, and open again when one is removed. */
export function signedStatus(status: Status, done: Status, missing: string[]): Status {
  if (!missing.length) return !status || status === 'Pending' || status === 'Overdue' ? done : status
  return status === done ? 'Pending' : status
}

/** GTP and drawings follow their dates, number and document. A status such as "Revision Required" set by hand is kept. */
export function approvalStatus(status: Status, submittedDate: string | undefined, missing: string[]): Status {
  if (!missing.length && ['', 'Not Submitted', 'Submitted', 'Under Review'].includes(status || '')) return 'Approved'
  if (missing.length && status === 'Approved') return submittedDate ? 'Submitted' : 'Not Submitted'
  if (submittedDate && ['', 'Not Submitted'].includes(status || '')) return 'Submitted'
  return status
}

export function bgStatus(g: Pick<BankGuaranteeRecord, 'status' | 'submittedDate' | 'bgNumber' | 'issueDate' | 'document'>): Status {
  const status = (g.status === 'Approved' || g.status === 'Active') && bgMissing(g).length ? 'Pending' : g.status
  return g.submittedDate && (!status || status === 'Pending') ? 'Submitted' : status
}

const INSPECTION_DEADLINE_DAYS = 21 // within 21 days of LOA (Sec-5 cl. 12.11.4-12.11.5)

/** The policy dates decide the status; Active also needs the policy number and document. */
export function policyStatusFromDates(p: { status: Status; policyNumber?: string; startDate?: string; expiryDate?: string; document?: string }, asOf = indiaToday()): Status {
  if (p.expiryDate && day(p.expiryDate) < asOf) return 'Expired'
  if (p.startDate && day(p.startDate) > asOf) return 'Pending'
  return policyMissing(p).length ? 'Pending' : 'Active'
}

const ALL_COVERAGES = ['Transit', 'Storage', 'Erection', 'Third Party'] as const

/** Active when current policies cover all four risks together. */
export function insuranceStatusOf(policies: Pick<InsurancePolicyRecord, 'status' | 'coverages'>[]): Status {
  const active = policies.filter((p) => p.status === 'Active')
  if (ALL_COVERAGES.every((c) => active.some((p) => (p.coverages || []).includes(c)))) return 'Active'
  return !active.length && policies.some((p) => p.status === 'Expired') ? 'Expired' : 'Pending'
}

/** "Completed" is a manual choice and is kept; every other status follows the call dates. */
export function inspectionStatusFromDates(
  c: Pick<Contract, 'inspectionStatus' | 'inspectionSubmittedDate' | 'inspectionDate' | 'inspectionDueDate' | 'loaDate'>,
  asOf = indiaToday()
): Status {
  if (c.inspectionStatus === 'Completed') return 'Completed'
  if (c.inspectionSubmittedDate) return c.inspectionDate ? 'Scheduled' : 'Submitted'
  const due = c.loaDate ? addDays(day(c.loaDate), INSPECTION_DEADLINE_DAYS) : day(c.inspectionDueDate)
  return due && asOf > due ? 'Overdue' : 'Pending'
}

/** Insurance and inspection statuses as of today, so they change by themselves when a date passes. */
export function withDatedStatuses(c: Contract, asOf = indiaToday()): Contract {
  const policies = (Array.isArray(c.insurancePolicies) ? c.insurancePolicies : []).map((p) => ({ ...p, status: policyStatusFromDates(p, asOf) }))
  return {
    ...c,
    insurancePolicies: policies,
    insuranceStatus: policies.length
      ? insuranceStatusOf(policies)
      : policyStatusFromDates({ status: c.insuranceStatus, policyNumber: c.insurancePolicyNumber, startDate: c.insuranceStartDate, expiryDate: c.insuranceExpiryDate, document: c.insuranceDocument }, asOf),
    inspectionStatus: inspectionStatusFromDates(c, asOf),
  }
}

/** Every status that depends on dates or evidence. An approval without its number, date or document does not count. */
export function withLiveStatuses(c: Contract, asOf = indiaToday()): Contract {
  const a = contractApprovals(c)
  const reversed = Boolean(c.loaDate && c.loaAcceptanceDate && day(c.loaAcceptanceDate) < day(c.loaDate))
  return {
    ...withDatedStatuses(c, asOf),
    loaAcceptanceStatus: reversed ? c.loaAcceptanceStatus : signedStatus(c.loaAcceptanceStatus, 'Accepted', a.loaAcceptanceStatus.missing),
    agreementStatus: signedStatus(c.agreementStatus, 'Signed', a.agreementStatus.missing),
    gtpStatus: approvalStatus(c.gtpStatus, c.gtpSubmittedDate, a.gtpStatus.missing),
    drawingStatus: approvalStatus(c.drawingStatus, c.drawingSubmittedDate, a.drawingStatus.missing),
    // Rows built from the old single-guarantee columns carry an assumed date, so they are left alone
    bankGuarantees: (Array.isArray(c.bankGuarantees) ? c.bankGuarantees : []).map((g) => (String(g.id).startsWith('BG-PRIMARY-') ? g : { ...g, status: bgStatus(g) })),
  }
}

// ---------------- lots and beneficiaries ----------------

/** The spelling used in Settings > Areas, or null when the district is not in the master. */
export function masterDistrict(value: string, districts: string[]): string | null {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
  return districts.find((d) => norm(d) === norm(value || ''))?.trim() ?? null
}

export function districtError(value: string, districts: string[]): string | null {
  if (!(value || '').trim()) return 'District is required'
  if (!districts.length) return 'No districts in the master yet. Add them in Settings › Areas first.'
  return masterDistrict(value, districts) ? null : `District "${value.trim()}" is not in the master. Select one from Settings › Areas.`
}

/** Circle, division, sub-division and block come from Settings > Areas. They may stay blank, but not be typed freely. */
export function areaError(kind: string, value: string | undefined, list: string[]): string | null {
  const v = (value || '').trim()
  if (!v) return null
  if (!list.length) return `No ${kind.toLowerCase()}s in the master yet. Add them in Settings › Areas, or leave ${kind} blank.`
  return masterDistrict(v, list) ? null : `${kind} "${v}" is not in the master. Select one from Settings › Areas.`
}

/** Choices of an area field: the master, and the value already saved in an old record. */
export const areaOptions = (list: string[], saved?: string) => [...new Set([...list, (saved || '').trim()].filter(Boolean))]

export function lotErrors(after: Lot, before: Lot | undefined, contract: Pick<Contract, 'loaDate'> | undefined, districts: string[]): FieldErrors {
  const e: FieldErrors = {}
  const datesChanged = !before || day(after.allotmentDate) !== day(before.allotmentDate) || after.contractId !== before.contractId
  if (datesChanged && contract?.loaDate && after.allotmentDate && day(after.allotmentDate) < day(contract.loaDate)) {
    e.allotmentDate = `Allotment date (D0) cannot be before the contract's LOA issue date (${fmtDate(day(contract.loaDate))})`
  }
  if (!before || after.district !== before.district) {
    const bad = districtError(after.district, districts)
    if (bad) e.district = bad
  }
  return e
}

/** 10 digits, with or without the +91 / 0 prefix. */
export function mobileError(value: string): string | null {
  const v = (value || '').trim()
  return /^[\d\s()+-]+$/.test(v) && /^(91|0)?\d{10}$/.test(v.replace(/\D/g, '')) ? null : 'Mobile is not 10 digits'
}

/** What must be confirmed, with a reason, before a beneficiary list is locked. */
export function lotLockWarnings(lot: Lot, lots: Lot[], bens: Beneficiary[], contract?: Pick<Contract, 'kwp'>): string[] {
  const out: string[] = []
  const active = (id: string) => bens.filter((b) => b.lotId === id && stageOf(b) !== 'Dropped')
  const mix = (l: Lot) => Object.entries(l.capacityMix || {})
  // A lot whose list is not imported yet counts with its allotted mix
  const kwOf = (l: Lot) => {
    const list = active(l.id)
    return list.length ? list.reduce((a, b) => a + (Number(b.sanctionedKw) || 0), 0) : mix(l).reduce((a, [kw, n]) => a + Number(kw) * (Number(n) || 0), 0)
  }
  if (contract && Number(contract.kwp) > 0) {
    const total = [lot, ...lots.filter((l) => l.id !== lot.id && l.contractId === lot.contractId)].reduce((a, l) => a + kwOf(l), 0)
    if (total > Number(contract.kwp)) out.push(`All lots of this contract total ${total} kW, above the contract capacity of ${contract.kwp} kWp.`)
  }
  const allotted = mix(lot).reduce((a, [, n]) => a + (Number(n) || 0), 0)
  const imported = active(lot.id).length
  if (allotted > 0 && imported > allotted) out.push(`${imported} sites are imported, but ${allotted} were allotted.`)
  return out
}

// ---------------- dispatch ----------------

export function contractDispatchGate(contract: Contract | undefined, today: string): string[] {
  if (!contract) return ['Lot is not linked to a contract package']
  const out: string[] = []

  // 1. GTP & Drawings approvals (Sec-5 cl. 12.11.4-12.11.5; PDF p.2 & p.5)
  if (contract.gtpStatus !== 'Approved') {
    out.push(`GTP not approved (status: ${contract.gtpStatus || 'Not Submitted'})`)
  }
  if (contract.drawingStatus !== 'Approved') {
    out.push(`Engineering drawings not approved (status: ${contract.drawingStatus || 'Not Submitted'})`)
  }

  // 2. PBG submitted & not expired (Sec-3 cl. 3.10)
  const bgs = Array.isArray(contract.bankGuarantees) && contract.bankGuarantees.length > 0
    ? contract.bankGuarantees
    : contract.pbgNumber || contract.pbgIssueDate || contract.pbgExpiryDate
    ? [{ bgType: 'PBG', status: contract.pbgStatus, expiryDate: contract.pbgExpiryDate }]
    : []
  const primaryPbg = bgs.find((bg) => bg.bgType === 'PBG') || bgs[0]
  if (!primaryPbg) {
    out.push('PBG (10%) not recorded yet')
  } else if (primaryPbg.expiryDate && primaryPbg.expiryDate < today) {
    out.push(`PBG expired on ${primaryPbg.expiryDate}`)
  } else if (!['Submitted', 'Approved', 'Active'].includes(String(primaryPbg.status || ''))) {
    out.push(`PBG not submitted/approved (status: ${primaryPbg.status || 'Pending'})`)
  }

  // 3. Valid non-expired Insurance covering all 4 mandatory coverages (Sec-1 cl. 2.0; Sec-4 cl. 11; Sec-5 cl. 12.2.7-12.2.8)
  const policies = Array.isArray(contract.insurancePolicies) && contract.insurancePolicies.length > 0
    ? contract.insurancePolicies
    : contract.insurancePolicyNumber || contract.insuranceProvider || contract.insuranceExpiryDate
    ? [{
        coverages: [...ALL_COVERAGES],
        status: contract.insuranceStatus,
        expiryDate: contract.insuranceExpiryDate,
      }]
    : []

  if (policies.length === 0) {
    out.push('Insurance policy missing (Transit, Storage, Erection, Third Party required)')
  } else {
    const activeCoverages = new Set<string>()
    for (const p of policies) {
      const isValid = p.status === 'Active' && (!p.expiryDate || p.expiryDate >= today)
      if (!isValid) continue
      for (const cov of p.coverages || []) activeCoverages.add(cov)
    }
    const missing = ALL_COVERAGES.filter((cov) => !activeCoverages.has(cov))
    if (missing.length > 0) {
      const anyExpired = policies.some((p) => p.expiryDate && p.expiryDate < today)
      if (anyExpired && activeCoverages.size === 0) {
        out.push('All insurance policies are expired — renew before dispatch')
      } else {
        out.push(`Active insurance missing coverage for: ${missing.join(', ')}`)
      }
    }
  }

  // 4. Pre-dispatch Inspection call submitted (Sec-5 cl. 12.11.4-12.11.5, 12.17.1)
  const inspDone = ['Submitted', 'Scheduled', 'Completed'].includes(String(contract.inspectionStatus || '')) &&
    Boolean(contract.inspectionSubmittedDate || contract.inspectionDate || contract.inspectionStatus === 'Completed')
  if (!inspDone) {
    out.push(`Pre-dispatch inspection call not submitted (status: ${contract.inspectionStatus || 'Pending'})`)
  }

  return out
}

/** All that stops these sites of a lot from being approved for dispatch and dispatched. */
export function dispatchBlockers(lot: Lot | undefined, contract: Contract | undefined, sites: Beneficiary[], asOf = indiaToday()): string[] {
  if (!lot) return ['Lot not found']
  const out = contractDispatchGate(contract, asOf)
  if (!lot.materialReadyAt) out.unshift('Material Ready not sent for this lot')
  const c = lot.collectorConsent
  if (sites.some((b) => Number(b.sanctionedKw) === 1) && !(c?.letterNo?.trim() && c.date && c.file)) {
    out.push('Collector consent (letter number, date and file) is missing on this lot, which has 1 kW sites')
  }
  const no = sites.filter((b) => b.survey?.consent !== 'Accepted')
  if (no.length) out.push(`Consumer consent is not Accepted for ${no.slice(0, 5).map((b) => `${b.name || b.appNo} (${b.survey?.consent || 'Pending'})`).join(', ')}${no.length > 5 ? ` and ${no.length - 5} more` : ''}`)
  return out
}

const STATE_CODES = 'AN AP AR AS BR CG CH DD DL DN GA GJ HP HR JH JK KA KL LA LD MH ML MN MP MZ NL OD OR PB PY RJ SK TG TN TR TS UA UK UP WB'.split(' ')

export const normalVehicleNo = (v: string) => (v || '').toUpperCase().replace(/[\s-]+/g, '')

/** Indian registration number, such as CG04AB1234 or the BH series 22BH1234AA. */
export function vehicleNoError(value: string): string | null {
  const v = normalVehicleNo(value)
  const ok = (/^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4}$/.test(v) && STATE_CODES.includes(v.slice(0, 2))) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(v)
  return ok ? null : 'Enter a valid vehicle number, for example CG04AB1234'
}

export function challanCodeError(code: string): string | null {
  return /^[A-Z0-9]{2,3}$/.test(code) ? null : 'Challan code must be 2 or 3 capital letters or digits, for example RPR'
}

// ---------------- field photos and separate logins ----------------

/** Photos taken with the camera inside the app are stored here; ordinary uploads cannot be. */
export const FIELD_PHOTO_FOLDER = 'field-photos'

export function fieldPhotoError(p: { id?: string; type?: string; capturedVia?: string; lat?: number; lng?: number }): string | null {
  if (!String(p.id || '').startsWith(`${FIELD_PHOTO_FOLDER}/`) || p.capturedVia !== 'camera' || p.type !== 'image/jpeg') return 'is not from the app camera. Site photos cannot be uploaded from a file'
  return typeof p.lat === 'number' && typeof p.lng === 'number' ? null : 'has no GPS location'
}

/** QC and commissioning are checks on other people's work, so whoever did that work cannot give them. */
export function sameLoginError(b: Beneficiary, userId: string | undefined, step: 'QC' | 'commissioning'): string | null {
  if (!userId) return null
  if (b.installation?.byIds?.includes(userId)) return `You worked on the installation of this site, so ${step} must be done from another login.`
  if (step === 'commissioning' && b.portal?.byIds?.includes(userId)) return 'You did the portal upload of this site, so commissioning must be done from another login.'
  return null
}

// ---------------- work orders ----------------

/** Needs confirmation and a reason; null when the due date is within the lot due date. */
export function workOrderDueWarning(after: WorkOrder, before: WorkOrder | undefined, lot: Lot | undefined, settings: Settings): string | null {
  if (!lot || !after.dueDate) return null
  if (before && day(after.dueDate) === day(before.dueDate) && after.lotId === before.lotId) return null
  const due = lotDueDate(lot, settings.sla)
  return due && day(after.dueDate) > due ? `Due date ${fmtDate(day(after.dueDate))} is after the lot due date (${fmtDate(due)}).` : null
}

// ---------------- survey ----------------

export function surveyErrors(after: SurveyData | undefined, before?: SurveyData, asOf = indiaToday()): FieldErrors {
  const e: FieldErrors = {}
  if (!after) return e
  if (after.surveyDate && day(after.surveyDate) > asOf && after.surveyDate !== before?.surveyDate) e.surveyDate = 'Survey date cannot be in the future'
  if (Number(after.usableArea) < 0 && after.usableArea !== before?.usableArea) e.usableArea = 'Usable roof area cannot be negative'
  return e
}

// ---------------- purchase orders ----------------

/** Every date on which stock changes: receipts, transfers, returns, counts, adjustments. */
export function stockDateError(date: string, label = 'Date', asOf = indiaToday()): string | null {
  if (!date) return `${label} is required`
  return day(date) > asOf ? `${label} cannot be in the future` : null
}

/** The goods receipt needs a cleared inspection, and is dated from the inspection up to today. */
export function grnDateError(inspection: PurchaseOrder['inspection'], grnDate: string, asOf = indiaToday()): string | null {
  if (inspection?.result !== 'Cleared' || !inspection.date) return 'The inspection must be cleared before the goods receipt'
  const bad = stockDateError(grnDate, 'GRN date', asOf)
  if (bad) return bad
  return day(grnDate) < day(inspection.date) ? `GRN date cannot be before the inspection date (${fmtDate(day(inspection.date))})` : null
}

/** Inspection date given in the notice to CSPDCL. Until a result is recorded, `date` still holds it. */
export const calledInspectionDate = (i: PurchaseOrder['inspection']): string => day(i?.calledDate || i?.date)

export function purchaseErrors(after: PurchaseOrder, before?: PurchaseOrder, asOf = indiaToday()): FieldErrors {
  const e: FieldErrors = {}
  const newStatus = after.status !== before?.status

  const raising = after.status === 'PO Raised' && newStatus
  const dateChanged = day(after.expectedDate) !== day(before?.expectedDate)
  if (!after.expectedDate && (!before || before.expectedDate)) e.expectedDate = 'Enter the expected delivery date'
  if (after.status !== 'Cancelled' && (after.status === 'Requested' || raising || dateChanged) && after.expectedDate && day(after.expectedDate) < asOf) {
    e.expectedDate = 'Expected delivery cannot be in the past'
  }

  const i = after.inspection
  const was = before?.inspection
  const inspectionChanged = (i?.calledAt || '') !== (was?.calledAt || '') || (i?.date || '') !== (was?.date || '') || (i?.result || '') !== (was?.result || '')
  // A call, new or changed: the 15-day check always runs again
  if (!i?.result && ((after.status === 'Inspection Called' && newStatus) || (inspectionChanged && (i?.calledAt || i?.date)))) {
    if (!i?.calledAt || !i?.date) e.inspectionDate = 'Notice date and inspection date are required'
    else {
      const bad = inspectionNoticeError(i.calledAt, i.date)
      if (bad) e.inspectionDate = bad
    }
    if (i?.calledAt && day(i.calledAt) > asOf) e.noticeDate = 'Notice date cannot be after today'
    else if (i?.calledAt && after.raisedAt && day(i.calledAt) < day(after.raisedAt)) e.noticeDate = `Notice date cannot be before the PO date (${fmtDate(day(after.raisedAt))})`
    else if (i?.calledAt && was?.calledAt && day(i.calledAt) < day(was.calledAt)) {
      e.noticeDate = `Notice date cannot be before the earlier notice (${fmtDate(day(was.calledAt))})`
    }
  }
  // A result, Cleared or Failed: compared with the call already saved, not with what was just typed
  if (i?.result && inspectionChanged) {
    const called = was ? calledInspectionDate(was) : ''
    if (!called) e.inspectionDate = 'Call the inspection first'
    else if (called > asOf) e.inspectionDate = `Inspection is called for ${fmtDate(called)}. The result can be recorded from that date; to inspect earlier, change the call.`
    else if (!i.date) e.inspectionDate = 'Inspection date is required'
    else if (day(i.date) > asOf) e.inspectionDate = 'A result cannot be recorded for a future inspection date'
    else if (day(i.date) < called) e.inspectionDate = `Inspection date cannot be before the called date (${fmtDate(called)})`
  }
  if (after.status === 'Inspected' && newStatus && i?.result !== 'Cleared') e.inspectionDate = 'Record a cleared inspection result first'

  if (after.status === 'Received' && (newStatus || day(after.grn?.date) !== day(before?.grn?.date))) {
    const bad = after.grn?.date ? grnDateError(i, after.grn.date) : 'GRN date is required'
    if (bad) e.grnDate = bad
  }
  return e
}

// ---------------- masters ----------------

export function partnerRateError(ip: Pick<InstallationPartner, 'ratePerKw'>): string | null {
  return Number(ip.ratePerKw) > 0 ? null : 'Enter a rate per kW greater than 0'
}

export const ITEM_UNITS = ['Nos', 'Set', 'Pair', 'm', 'Roll', 'Box', 'kg', 'Litre']

export function itemUnitError(unit: string): string | null {
  return ITEM_UNITS.includes((unit || '').trim()) ? null : `Select a unit: ${ITEM_UNITS.join(', ')}`
}

export function itemSerialWarning(i: Pick<ItemMaster, 'category' | 'serialised'>): string | null {
  return (i.category === 'Module' || i.category === 'Inverter') && !i.serialised
    ? `${i.category} items are normally serial-numbered. Without it their serials are not scanned at dispatch.`
    : null
}
