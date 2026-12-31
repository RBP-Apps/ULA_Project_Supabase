// Validation rules shared by the forms and the server, so both always give the same answer.
// Pure functions over stored records (camelCase). `before` is the record already in the database:
// an old value that breaks a rule can stay while other details are edited; a new or changed one must be right.

import type { Beneficiary, BomTemplate, ComplaintTicket, DesignData, Dispatch, InstallationData, HandoverRecord, InstallationPartner, IpBill, ItemMaster, Lot, MonitoringRecord, PurchaseOrder, Settings, StockMove, SurveyData, WorkOrder } from './types'
import type { BankGuaranteeRecord, Contract, InsurancePolicyRecord, Status } from '../types'
import { addDays, daysBetween, distanceMeters, fmtDate, fmtInr, indiaDay, indiaToday, lotDueDate, stageOf, surveyDateError } from './workflow-core'

/** Field name -> message. Empty = valid. */
export type FieldErrors = Record<string, string>

export const firstError = (e: FieldErrors): string | null => Object.values(e)[0] ?? null

const day = (s?: string) => (s || '').slice(0, 10)

/** True when one of these values is new or different from the stored record. */
const differs = <T extends object>(after: T, before: T | undefined, keys: (keyof T)[]) =>
  !before || keys.some((k) => String(after[k] ?? '').slice(0, 10) !== String(before[k] ?? '').slice(0, 10))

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
  // Both already happened when they are entered. An old saved date stays until it is changed.
  const past = (key: 'loaDate' | 'loaAcceptanceDate', label: string) => {
    if (after[key] && day(after[key]) > indiaToday() && day(after[key]) !== day(before?.[key])) e[key] = `${label} cannot be in the future`
  }
  past('loaDate', 'LOA issue date')
  past('loaAcceptanceDate', 'LOA acceptance date')
  // Amounts (N-13)
  const amount = (key: 'contractValue' | 'kwp' | 'rate1kw' | 'rate2kw', label: string) => {
    if ((!before || Number(after[key]) !== Number(before[key])) && !(Number(after[key]) > 0)) e[key] = `${label} must be greater than 0`
  }
  amount('contractValue', 'Contract value')
  amount('kwp', 'Total capacity (kWp)')
  if (after.rate1kw !== undefined) amount('rate1kw', 'The 1 kW rate')
  if (after.rate2kw !== undefined) amount('rate2kw', 'The 2 kW rate')
  // Dates in their natural order (N-12)
  const order = (key: string, first: string | undefined, second: string | undefined, touched: boolean, message: string, strict = false) => {
    if (touched && first && second && (day(second) < day(first) || (strict && day(second) === day(first)))) e[key] = message
  }
  order('signedDate', after.agreementDate, after.signedDate, differs(after, before, ['agreementDate', 'signedDate']), 'Agreement signed date cannot be before the agreement date')
  order('gtpApprovedDate', after.gtpSubmittedDate, after.gtpApprovedDate, differs(after, before, ['gtpSubmittedDate', 'gtpApprovedDate']), 'GTP approved date cannot be before its submitted date')
  order('drawingApprovedDate', after.drawingSubmittedDate, after.drawingApprovedDate, differs(after, before, ['drawingSubmittedDate', 'drawingApprovedDate']), 'Drawings approved date cannot be before their submitted date')
  for (const [i, p] of (after.insurancePolicies || []).entries()) {
    const was = (before?.insurancePolicies || []).find((x) => x.id === p.id)
    order(`policy:${p.id}`, p.startDate, p.expiryDate, differs(p, was, ['startDate', 'expiryDate']), `Policy #${i + 1}: expiry date must be after the start date`, true)
  }
  for (const [i, g] of (after.bankGuarantees || []).entries()) {
    const was = (before?.bankGuarantees || []).find((x) => x.id === g.id)
    const touched = differs(g, was, ['issueDate', 'submittedDate', 'expiryDate', 'claimExpiryDate'])
    order(`bgDate:${g.id}`, g.issueDate, g.submittedDate, touched, `Bank guarantee #${i + 1}: submitted date cannot be before the issue date`)
    order(`bgDate:${g.id}`, g.issueDate, g.expiryDate, touched, `Bank guarantee #${i + 1}: expiry date must be after the issue date`, true)
    order(`bgDate:${g.id}`, g.expiryDate, g.claimExpiryDate, touched, `Bank guarantee #${i + 1}: claim expiry date cannot be before the expiry date`)
    if (Number(g.amount) < 0 && Number(g.amount) !== Number(was?.amount)) e[`bgDate:${g.id}`] = `Bank guarantee #${i + 1}: amount cannot be negative`
  }
  // An approval just given needs its evidence. One that lost it is taken back instead (withLiveStatuses).
  for (const [key, a] of Object.entries(contractApprovals(after))) {
    const was = before && contractApprovals(before)[key]?.status
    if (a.done.includes(a.status) && a.missing.length && (form || was !== a.status)) e[key] = `${a.label} cannot be ${a.status} without: ${a.missing.join(', ')}`
  }
  return e
}

export const PBG_PERCENT = 10 // of the contract value (Sec-3 cl. 3.10)

/** Performance guarantees recorded for less than 10% of the contract value. A warning: the amount is not decided here (N-10). */
export function pbgAmountWarning(c: Pick<Contract, 'contractValue' | 'bankGuarantees' | 'pbgAmount' | 'pbgNumber'>): string | null {
  const needed = Math.round((Number(c.contractValue) || 0) * (PBG_PERCENT / 100))
  if (!(needed > 0)) return null
  const list = (c.bankGuarantees || []).filter((g) => g.bgType === 'PBG')
  if (!list.length && !c.pbgNumber) return null
  const total = list.length ? list.reduce((a, g) => a + (Number(g.amount) || 0), 0) : Number(c.pbgAmount) || 0
  return total < needed ? `PBG amount ${fmtInr(total)} is below ${PBG_PERCENT}% of the contract value (${fmtInr(needed)})` : null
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

/** Expired follows the expiry date both ways, so a corrected date opens the guarantee again (N-11). */
export function bgStatus(g: Pick<BankGuaranteeRecord, 'status' | 'submittedDate' | 'bgNumber' | 'issueDate' | 'document' | 'expiryDate'>, asOf = indiaToday()): Status {
  if (g.expiryDate && day(g.expiryDate) < asOf) return 'Expired'
  const lost = g.status === 'Expired' || ((g.status === 'Approved' || g.status === 'Active') && bgMissing(g).length > 0)
  const status = lost ? 'Pending' : g.status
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
  // Rows built from the old single-guarantee columns carry an assumed date, so only their expiry is followed
  const guarantees = (Array.isArray(c.bankGuarantees) ? c.bankGuarantees : []).map((g) => {
    if (!String(g.id).startsWith('BG-PRIMARY-')) return { ...g, status: bgStatus(g, asOf) }
    const expired = Boolean(g.expiryDate && day(g.expiryDate) < asOf)
    return expired ? { ...g, status: 'Expired' as Status } : g.status === 'Expired' ? { ...g, status: bgStatus(g, asOf) } : g
  })
  const primary = guarantees.find((g) => g.bgType === 'PBG') || guarantees[0]
  const reversed = Boolean(c.loaDate && c.loaAcceptanceDate && day(c.loaAcceptanceDate) < day(c.loaDate))
  return {
    ...withDatedStatuses(c, asOf),
    loaAcceptanceStatus: reversed ? c.loaAcceptanceStatus : signedStatus(c.loaAcceptanceStatus, 'Accepted', a.loaAcceptanceStatus.missing),
    agreementStatus: signedStatus(c.agreementStatus, 'Signed', a.agreementStatus.missing),
    gtpStatus: approvalStatus(c.gtpStatus, c.gtpSubmittedDate, a.gtpStatus.missing),
    drawingStatus: approvalStatus(c.drawingStatus, c.drawingSubmittedDate, a.drawingStatus.missing),
    bankGuarantees: guarantees,
    pbgStatus: primary ? primary.status : c.pbgExpiryDate && day(c.pbgExpiryDate) < asOf ? 'Expired' : c.pbgStatus === 'Expired' && c.pbgExpiryDate ? 'Submitted' : c.pbgStatus,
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
  if (after.allotmentDate && day(after.allotmentDate) > indiaToday() && (!before || day(after.allotmentDate) !== day(before.allotmentDate))) {
    e.allotmentDate = 'Allotment date (D0) cannot be in the future'
  }
  if (!before || after.district !== before.district) {
    const bad = districtError(after.district, districts)
    if (bad) e.district = bad
  }
  if (after.feasibilityReportDate && (!before || day(after.feasibilityReportDate) !== day(before.feasibilityReportDate))) {
    const bad = feasibilityDateError(after.feasibilityReportDate, after.allotmentDate)
    if (bad) e.feasibilityReportDate = bad
  }
  return e
}

/** The date the feasibility report was sent. It starts the 25-day clock, so it must already have happened. */
export function feasibilityDateError(date: string, allotmentDate: string, asOf = indiaToday()): string | null {
  if (!date) return 'Date is required'
  if (day(date) > asOf) return 'Feasibility report date cannot be in the future'
  return allotmentDate && day(date) < day(allotmentDate) ? 'Feasibility report date cannot be before the allotment date (D0)' : null
}

/** Official details of a site. In a locked list they change only through an approved correction request. */
export const LOCKED_FIELDS = { appNo: 'application no.', name: 'name', mobile: 'mobile', consumerNo: 'BP no.', address: 'address', sanctionedKw: 'kW', district: 'district' } as const
/** What a correction request may contain. */
export const CORRECTION_FIELDS = [...Object.keys(LOCKED_FIELDS), 'division', 'subDivision', 'block', 'aeName'] as (keyof Beneficiary)[]

export function lockedFieldChanges(before: Beneficiary, after: Beneficiary): string[] {
  const text = (v: unknown) => String(v ?? '').trim()
  // A detail the portal list did not give may still be filled once (point 13)
  return Object.entries(LOCKED_FIELDS)
    .filter(([k]) => {
      const [was, now] = [text(before[k as keyof Beneficiary]), text(after[k as keyof Beneficiary])]
      return was !== now && !((PORTAL_BLANKS as readonly string[]).includes(k) && (!was || was === '0') && now)
    })
    .map(([, label]) => label)
}

/** The PM Surya Ghar portal list does not carry these. They stay blank until the survey fills them. */
export const PORTAL_BLANKS = ['name', 'address', 'sanctionedKw'] as const
const BLANK_LABEL = { name: 'Beneficiary name', address: 'Address', sanctionedKw: 'Sanctioned kW' }
export const pendingDetails = (b: Pick<Beneficiary, 'name' | 'address' | 'sanctionedKw'>): string[] =>
  PORTAL_BLANKS.filter((k) => !String(b[k] || '').trim()).map((k) => BLANK_LABEL[k])

/** A site enters a list without any work on it, so that no stage, QC or approval can be brought in from outside. */
export function newSiteError(b: Beneficiary): string | null {
  const started =
    (b.survey?.status && b.survey.status !== 'Pending') ||
    (b.design?.status && b.design.status !== 'Pending') ||
    b.dispatchId || b.dispatchedAt || typeof b.received?.at === 'string' ||
    (b.installation?.status && b.installation.status !== 'Not Started') ||
    (b.qc?.status && b.qc.status !== 'Pending') || b.qc?.history?.length ||
    b.portal?.uploadedAt || b.commissioning?.inspectionDate || b.commissioning?.commissionedDate
  return started ? 'a new site must start at the survey stage' : null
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
    out.push(`PBG expired on ${fmtDate(primaryPbg.expiryDate)}`)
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

/** Whoever made a record cannot approve it, administrators included. Records from before the ids were kept have no maker. */
export function ownRecordError(makerIds: unknown, userId: string | undefined, what: string): string | null {
  const ids = Array.isArray(makerIds) ? makerIds : [makerIds]
  return userId && ids.includes(userId) ? `You made this ${what}, so it must be approved from another login.` : null
}

// ---------------- IP bills ----------------

/** One step at a time. A rejected bill releases its sites; a corrected bill is raised as a new one. */
export const IP_BILL_STEPS: Record<IpBill['status'], IpBill['status'][]> = { Draft: ['Submitted'], Submitted: ['Approved', 'Rejected'], Approved: ['Paid'], Paid: [], Rejected: [] }

export const ipBillGross = (sites: Pick<Beneficiary, 'sanctionedKw'>[], ip: Pick<InstallationPartner, 'ratePerKw' | 'rate1kw' | 'rate2kw'> | undefined) =>
  ip ? Math.round(sites.reduce((a, x) => a + partnerSiteRate(Number(x.sanctionedKw) || 0, ip), 0)) : 0

/** `sites`: the stored records of the bill's sites. `others`: every other IP bill. */
export function ipBillErrors(bill: IpBill, ip: InstallationPartner | undefined, sites: Beneficiary[], others: IpBill[], asOf = indiaToday()): FieldErrors {
  const e: FieldErrors = {}
  const ids = bill.beneficiaryIds || []
  if (!ip) e.ipId = 'Select the installation partner'
  else if (!(Number(ip.ratePerKw) > 0)) e.ipId = `${ip.name} has no rate per kW. Set it in Settings › Installation Partners.`
  if (!ids.length) e.sites = 'Select at least one site'
  else if (new Set(ids).size !== ids.length) e.sites = 'The same site is in this bill twice'
  else {
    const claimed = new Map(others.filter((o) => o.id !== bill.id && o.status !== 'Rejected').flatMap((o) => (o.beneficiaryIds || []).map((id) => [id, o.billNo] as const)))
    for (const id of ids) {
      const s = sites.find((x) => x.id === id)
      const label = s ? `${s.name} (${s.appNo})` : id
      if (!s) e.sites = `Site ${label} was not found`
      else if (s.ipId !== bill.ipId) e.sites = `${label} does not belong to this installation partner`
      else if (s.qc?.status !== 'Passed' || stageOf(s) !== 'Commissioned') e.sites = `${label} is not QC-passed and commissioned (stage: ${stageOf(s)})`
      else if (claimed.has(id)) e.sites = `${label} is already in bill ${claimed.get(id)}`
      if (e.sites) break
    }
  }
  if (!bill.billDate) e.billDate = 'Bill date is required'
  else if (day(bill.billDate) > asOf) e.billDate = 'Bill date cannot be in the future'
  if (!(bill.billNo || '').trim()) e.billNo = 'Bill number is required'
  else if (others.some((o) => o.id !== bill.id && o.billNo.trim().toLowerCase() === bill.billNo.trim().toLowerCase())) e.billNo = `Bill number ${bill.billNo} is already used`
  const deductions = bill.deductions || []
  if (deductions.some((d) => !(Number(d.amount) > 0) || !(d.note || '').trim())) e.deductions = 'Each deduction needs an amount above 0 and a note'
  else if (deductions.reduce((a, d) => a + Number(d.amount), 0) > bill.gross) e.deductions = 'Deductions exceed the gross bill amount'
  return e
}

export function ipPaymentError(ref: string, date: string, asOf = indiaToday()): string | null {
  if (!(ref || '').trim()) return 'Payment reference (UTR / cheque) is required'
  if (!date) return 'Payment date is required'
  return day(date) > asOf ? 'Payment date cannot be in the future' : null
}

// ---------------- work orders ----------------

/** New and changed due dates only: an old work order may already be overdue (N-16). */
export function workOrderErrors(after: Pick<WorkOrder, 'dueDate'>, before: Pick<WorkOrder, 'dueDate'> | undefined, asOf = indiaToday()): FieldErrors {
  const e: FieldErrors = {}
  if (!after.dueDate) e.dueDate = 'Due date is required'
  else if (day(after.dueDate) < asOf && day(after.dueDate) !== day(before?.dueDate)) e.dueDate = 'Due date cannot be in the past'
  return e
}

/** The partner accepts the work order before the survey of its sites is submitted (N-17). */
export function workOrderAcceptError(wo: Pick<WorkOrder, 'status' | 'woNo'> | undefined): string | null {
  if (!wo) return 'This site has no work order yet. Issue one in Work Orders first'
  return wo.status === 'Accepted' || wo.status === 'Closed' ? null : `Work order ${wo.woNo} is ${wo.status}. The installation partner must accept it before the survey is submitted`
}

/** Needs confirmation and a reason; null when the due date is within the lot due date. */
export function workOrderDueWarning(after: WorkOrder, before: WorkOrder | undefined, lot: Lot | undefined, settings: Settings): string | null {
  if (!lot || !after.dueDate) return null
  if (before && day(after.dueDate) === day(before.dueDate) && after.lotId === before.lotId) return null
  const due = lotDueDate(lot, settings.sla)
  return due && day(after.dueDate) > due ? `Due date ${fmtDate(day(after.dueDate))} is after the lot due date (${fmtDate(due)}).` : null
}

// ---------------- survey ----------------

/** `allotted`: the allotment date (D0) of the site's lot. */
export function surveyErrors(after: SurveyData | undefined, before: SurveyData | undefined, allotted: string | undefined): FieldErrors {
  const e: FieldErrors = {}
  if (!after) return e
  const badDate = after.surveyDate !== before?.surveyDate && surveyDateError(after.surveyDate, allotted)
  if (badDate) e.surveyDate = badDate
  if (Number(after.usableArea) < 0 && after.usableArea !== before?.usableArea) e.usableArea = 'Usable roof area cannot be negative'
  return e
}

/** CSPDCL decides after the survey, and the decision has already been made when it is recorded (N-18). */
export function reviewDateError(date: string, survey: Pick<SurveyData, 'surveyDate'>, asOf = indiaToday()): string | null {
  if (!date) return 'Decision date is required'
  if (day(date) > asOf) return 'Decision date cannot be in the future'
  return survey.surveyDate && day(date) < day(survey.surveyDate) ? `Decision date cannot be before the survey date (${fmtDate(day(survey.surveyDate))})` : null
}

type Place = { lat?: number; lng?: number }
/** Survey photos show one site, so they must lie together. `at` is compared with the first photo that has GPS (N-09). */
export function surveyPhotoError(photos: Place[], at: Place, settings?: Settings): string | null {
  const limit = Number(settings?.sla?.photoMaxDistanceM) || 0
  const first = photos.find((p) => p !== at && typeof p.lat === 'number' && typeof p.lng === 'number')
  if (!limit || !first || typeof at.lat !== 'number' || typeof at.lng !== 'number') return null
  const m = distanceMeters({ lat: first.lat!, lng: first.lng! }, { lat: at.lat, lng: at.lng })
  return m > limit ? `was taken ${metres(m)} from the other survey photos (limit ${limit} m)` : null
}
export const metres = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`)

// ---------------- design and installation ----------------

/** The yield is needed on every new submission and is never negative (N-19). */
export function designErrors(after: Pick<DesignData, 'expectedYield' | 'status'>, before?: Pick<DesignData, 'expectedYield' | 'status'>): FieldErrors {
  const e: FieldErrors = {}
  const value = Number(after.expectedYield) || 0
  if (value < 0 && value !== Number(before?.expectedYield)) e.expectedYield = 'Expected yield must be above 0'
  else if (after.status === 'Submitted' && before?.status !== 'Submitted' && !(value > 0)) e.expectedYield = 'Expected yield must be above 0'
  return e
}

/** N-08: installed after the material came, up to today; PR is a percentage. */
export function installationErrors(after: Partial<InstallationData> | undefined, before: Partial<InstallationData> | undefined, receivedAt: string | undefined, asOf = indiaToday()): FieldErrors {
  const e: FieldErrors = {}
  if (!after) return e
  const submitting = after.status === 'Submitted' && before?.status !== 'Submitted'
  const at = indiaDay(after.installedAt)
  if (at && (submitting || at !== indiaDay(before?.installedAt))) {
    const received = indiaDay(receivedAt)
    if (at > asOf) e.installedAt = 'Installation date cannot be in the future'
    else if (received && at < received) e.installedAt = `Installation date cannot be before the material was received (${fmtDate(received)})`
  }
  const pr = Number(after.prReading) || 0
  if ((submitting || pr !== Number(before?.prReading)) && (pr < 0 || pr > 100)) e.prReading = 'PR reading must be between 0 and 100%'
  return e
}
export { indiaDay }

// ---------------- dispatch documents and receipt ----------------

export function ewayBillError(value: string): string | null {
  return /^\d{12}$/.test((value || '').replace(/[\s-]/g, '')) ? null : 'E-way bill number must have 12 digits'
}

/** A tax invoice travels with one vehicle only (N-23). `others`: every dispatch. */
export function invoiceRepeatError(d: Pick<Dispatch, 'id' | 'invoiceNo'>, others: Pick<Dispatch, 'id' | 'invoiceNo' | 'dispatchNo'>[]): string | null {
  const norm = (s?: string) => (s || '').replace(/\s+/g, '').toLowerCase()
  const same = norm(d.invoiceNo) ? others.find((o) => o.id !== d.id && norm(o.invoiceNo) === norm(d.invoiceNo)) : undefined
  return same ? `Tax invoice ${d.invoiceNo} is already used on ${same.dispatchNo}` : null
}

export function planDateError(date: string, before?: string, asOf = indiaToday()): string | null {
  if (!date) return 'Planned date is required'
  return day(date) < asOf && day(date) !== day(before) ? 'Planned date cannot be in the past' : null
}

export type ReceiptLine = NonNullable<NonNullable<Beneficiary['received']>['lines']>[number]
/** Every shortage or damage names the material, a quantity and a photo (N-25). `sent`: what went to this site. */
export function receiptError(received: Partial<Pick<NonNullable<Beneficiary['received']>, 'shortage' | 'damage' | 'photos' | 'lines'>>, sent: { itemCode: string; qty: number }[]): string | null {
  const lines = received.lines || []
  if (!lines.length) return received.shortage || received.damage ? 'Select the material and quantity of the shortage or damage' : null
  for (const l of lines) {
    if (!l.itemCode || !['Shortage', 'Damage'].includes(l.kind)) return 'Select the material and whether it is short or damaged'
    if (!(Number(l.qty) > 0)) return `Enter the quantity of ${l.itemCode}`
    const total = lines.filter((x) => x.itemCode === l.itemCode).reduce((a, x) => a + Number(x.qty), 0)
    const had = sent.find((s) => s.itemCode === l.itemCode)?.qty
    if (sent.length && (!had || total > had)) return had ? `${l.itemCode}: ${total} reported, but ${had} went to this site` : `${l.itemCode} was not sent to this site`
  }
  return received.photos?.length ? null : 'Add at least one photo of the shortage or damage'
}
export const receiptText = (lines: ReceiptLine[] | undefined, kind: ReceiptLine['kind']): string =>
  (lines || []).filter((l) => l.kind === kind).map((l) => `${l.itemCode} × ${l.qty}${l.note?.trim() ? ` (${l.note.trim()})` : ''}`).join(', ')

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

// ---------------- stock quantities ----------------

/** Units that are counted in whole pieces (N-22). */
export const WHOLE_UNITS = ['Nos', 'Set', 'Pair']

export function wholeQtyError(qty: number, item: Pick<ItemMaster, 'code' | 'unit'> | undefined): string | null {
  const unit = (item?.unit || '').trim()
  return item && WHOLE_UNITS.includes(unit) && !Number.isInteger(Number(qty)) ? `${item.code} is counted in ${unit}, so the quantity must be a whole number` : null
}

/** Opening stock is entered once per material and godown. A second one needs a reason. */
export function openingWarning(m: Pick<StockMove, 'id' | 'refType' | 'itemCode' | 'warehouseId'>, moves: StockMove[]): string | null {
  if (m.refType !== 'Opening') return null
  const old = moves.find((x) => x.refType === 'Opening' && x.id !== m.id && x.itemCode === m.itemCode && x.warehouseId === m.warehouseId)
  return old ? `Opening stock of ${m.itemCode} is already entered for this godown (${old.qty} on ${fmtDate(day(old.date))}).` : null
}

// ---------------- service after commissioning ----------------

export function monitoringError(m: MonitoringRecord, now = Date.now()): string | null {
  const today = indiaToday()
  if (m.firstDataAt && day(m.firstDataAt) > today) return 'First data date cannot be in the future'
  if (m.lastDataAt && Date.parse(m.lastDataAt) > now + 60_000) return 'Last data time cannot be in the future'
  if (m.firstDataAt && m.lastDataAt && indiaDay(m.lastDataAt) < day(m.firstDataAt)) return 'Last data cannot be before first data'
  if (Number(m.todayKwh) < 0) return "Today's generation cannot be negative"
  const months = (m.generation || []).map((g) => g.month)
  if ((m.generation || []).some((g) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(g.month) || !(Number(g.kwh) >= 0))) return 'Each generation row needs a month and non-negative kWh'
  if (months.some((x) => x > today.slice(0, 7))) return 'Generation cannot be entered for a future month'
  return new Set(months).size !== months.length ? 'Duplicate month in generation entries' : null
}

export function handoverError(h: HandoverRecord, site: Pick<Beneficiary, 'commissioning'> | undefined, asOf = indiaToday()): string | null {
  if (!site?.commissioning?.commissionedDate) return 'Handover is recorded only for a commissioned site'
  if (!h.warrantyDeedDate) return 'Deed date is required'
  if (day(h.warrantyDeedDate) > asOf) return 'Deed date cannot be in the future'
  if (day(h.warrantyDeedDate) < day(site.commissioning.commissionedDate)) return 'Deed date cannot be before commissioning'
  return h.deed ? null : 'Upload the signed warranty transfer deed'
}

export function ticketError(t: ComplaintTicket, before?: ComplaintTicket): string | null {
  if (!t.beneficiaryId) return 'Select the site'
  if (!(t.description || '').trim()) return 'Describe the complaint'
  if (!before && t.status !== 'Open') return 'A new complaint starts as Open'
  if (before?.status === 'Closed') return 'This complaint is closed and can no longer be changed'
  if (before?.status === 'In Progress' && t.status === 'Open') return 'Work on this complaint has already started'
  return t.status === 'Closed' && !(t.resolution || '').trim() ? 'Resolution is required to close a ticket' : null
}

// ---------------- masters ----------------

/** `items`: the item master. Old lines stay as they are until they are changed. */
export function bomError(b: BomTemplate, before: BomTemplate | undefined, others: BomTemplate[], items: ItemMaster[]): string | null {
  if (!(Number(b.kw) > 0)) return 'kW must be greater than 0'
  if (others.some((x) => x.id !== b.id && Number(x.kw) === Number(b.kw))) return `A template for ${b.kw} kW already exists`
  if (!b.lines?.length) return 'Add at least one item line with quantity'
  if (new Set(b.lines.map((l) => l.itemCode)).size !== b.lines.length) return 'Each item can appear once per template'
  return linesError(b.lines, before?.lines, items)
}

/** New and changed material lines: a known item, above zero, and whole pieces where the item is counted. */
export function linesError(lines: { itemCode: string; qty: number }[], before: { itemCode: string; qty: number }[] | undefined, items: ItemMaster[]): string | null {
  for (const l of lines) {
    if (before?.some((x) => x.itemCode === l.itemCode && Number(x.qty) === Number(l.qty))) continue
    const item = items.find((i) => i.code === l.itemCode)
    if (!item) return `Item "${l.itemCode || 'blank'}" is not in the item master`
    if (!(Number(l.qty) > 0)) return `Enter a quantity above 0 for ${l.itemCode}`
    const bad = wholeQtyError(l.qty, item)
    if (bad) return bad
  }
  return null
}

const inRange = (v: unknown, min: number, max: number) => v !== '' && v !== null && Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max
/** The figures of the General settings. Used by the form and by the server. */
export function settingsError(s: Pick<Settings, 'rateCard' | 'sla' | 'cmcSharePercent' | 'minPrCommissioning' | 'minCufCmc'>): string | null {
  if (!inRange(s.minPrCommissioning, 1, 100)) return 'Minimum PR must be between 1 and 100%'
  if (!inRange(s.minCufCmc, 1, 100)) return 'Minimum CUF must be between 1 and 100%'
  if (!inRange(s.cmcSharePercent, 1, 100)) return 'CMC share must be between 1 and 100%'
  if ((s.rateCard || []).some((r) => !(Number(r.kw) > 0) || !(Number(r.rate) > 0))) return 'Each rate needs a system size and a rate above 0'
  const bad = Object.entries(s.sla || {}).find(([k, v]) => !k.startsWith('__') && typeof v !== 'object' && !inRange(v, 0, 1_000_000))
  return bad ? `"${bad[0].replace(/([A-Z])/g, ' $1').toLowerCase()}" must be zero or more` : null
}

export const nameTaken = (name: string, id: string, others: { id: string; name: string }[]) => {
  const norm = (s?: string) => (s || '').trim().replace(/\s+/g, ' ').toLowerCase()
  return others.some((o) => o.id !== id && norm(o.name) === norm(name))
}

export function partnerRateError(ip: Pick<InstallationPartner, 'ratePerKw'>): string | null {
  return Number(ip.ratePerKw) > 0 ? null : 'Enter a rate per kW greater than 0'
}

/** Checks of the partner master (point 19). Everything here may stay blank. */
export function partnerErrors(ip: InstallationPartner): FieldErrors {
  const e: FieldErrors = {}
  const text = (v?: string) => (v || '').trim().toUpperCase()
  if (text(ip.gstNo) && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(text(ip.gstNo))) e.gstNo = 'GST number must have 15 characters, for example 22ABCDE1234F1Z5'
  if (text(ip.ifsc) && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(text(ip.ifsc))) e.ifsc = 'IFSC must have 11 characters, for example SBIN0001234'
  if (text(ip.bankAccount) && !/^\d{9,18}$/.test(text(ip.bankAccount))) e.bankAccount = 'Account number must have 9 to 18 digits'
  if (ip.agreementDate && ip.agreementExpiry && day(ip.agreementExpiry) <= day(ip.agreementDate)) e.agreementExpiry = 'Agreement end date must be after its start date'
  for (const [k, label] of [['materialLimit', 'Material limit'], ['dailyTarget', 'Daily target'], ['rate1kw', 'Rate per 1 kW system'], ['rate2kw', 'Rate per 2 kW system']] as const) {
    if (Number(ip[k]) < 0) e[k] = `${label} cannot be negative`
  }
  return e
}

/** What the partner earns for one site: the system rate when it is filled, otherwise kW × rate per kW. */
export function partnerSiteRate(kw: number, ip: Pick<InstallationPartner, 'ratePerKw' | 'rate1kw' | 'rate2kw'>): number {
  const system = kw === 1 ? Number(ip.rate1kw) : kw === 2 ? Number(ip.rate2kw) : 0
  return system > 0 ? system : (Number(kw) || 0) * (Number(ip.ratePerKw) || 0)
}

/** Rs per unit, excl. GST: the value in the item master, otherwise the latest raised purchase order. 0 = not known. */
export function itemValue(code: string, items: Pick<ItemMaster, 'code' | 'unitValue'>[], pos: Pick<PurchaseOrder, 'lines' | 'status' | 'raisedAt'>[]): number {
  const own = Number(items.find((i) => i.code === code)?.unitValue)
  if (own > 0) return own
  let at = ''
  let rate = 0
  for (const p of pos) {
    if (p.status === 'Requested' || p.status === 'Cancelled') continue
    const line = p.lines.find((l) => l.itemCode === code && Number(l.rate) > 0)
    if (line && (p.raisedAt || '') >= at) [at, rate] = [p.raisedAt || '', Number(line.rate)]
  }
  return rate
}

export interface PartnerLimit {
  limit: number
  held: number // Rs of material already with the partner
  load: number // Rs of material on this vehicle
  unpriced: string[]
}

/** Point 19: no material is issued beyond what the partner's security covers. Reaching the limit exactly is allowed. */
export function partnerLimitError(name: string, x: PartnerLimit): string | null {
  if (!(x.limit > 0)) return null
  if (x.unpriced.length) return `${name} has a material limit, but the value of ${x.unpriced.join(', ')} is not known. Enter "Value per unit" in Settings > Items & BOM`
  const total = x.held + x.load
  return total > x.limit
    ? `Material limit of ${name} is ${fmtInr(x.limit)}: ${fmtInr(x.held)} is already with the partner and this vehicle carries ${fmtInr(x.load)}, which is ${fmtInr(total - x.limit)} too much`
    : null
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
