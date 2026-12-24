'use client'

import {
  BankGuaranteeRecord,
  ComplianceMilestone,
  Contract,
  InsuranceCoverage,
  InsurancePolicyRecord,
  Status,
} from './types'
import { getAll, remove, removeAsync, upsert, upsertAsync } from './ula/storage'

export const REQUIRED_INSURANCE_COVERAGES: InsuranceCoverage[] = [
  'Transit',
  'Storage',
  'Erection',
  'Third Party',
]

export const DEFAULT_RATE_1KW = 50370 // excl. GST (PDF p.5)
export const DEFAULT_RATE_2KW = 88670 // excl. GST (PDF p.5)
export const LOA_ACCEPT_DAYS = 3 // PDF p.3
export const PBG_SUBMIT_DAYS = 10 // PDF p.3
export const PBG_PERCENT = 0.1 // 10% of contract value (Sec-3 cl. 3.10)
export const PBG_VALIDITY_YEARS = 5 // Sec-3 cl. 3.10
export const PBG_CLAIM_YEARS = 1 // Sec-3 cl. 3.10
export const INSPECTION_DEADLINE_DAYS = 21 // within 21 days of LOA (Sec-5 cl. 12.11.4-12.11.5)
export const INSPECTION_ADVANCE_NOTICE_DAYS = 15 // 15 days ahead (Sec-5 cl. 12.11.4-12.11.5)

export function todayYmd(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(date: string, days: number): string {
  if (!date) return ''
  try {
    const d = new Date(`${date.slice(0, 10)}T00:00:00`)
    if (isNaN(d.getTime())) return ''
    d.setDate(d.getDate() + days)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  } catch {
    return ''
  }
}

export function addYears(date: string, years: number): string {
  if (!date) return ''
  try {
    const d = new Date(`${date.slice(0, 10)}T00:00:00`)
    if (isNaN(d.getTime())) return ''
    d.setFullYear(d.getFullYear() + years)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  } catch {
    return ''
  }
}

export function daysDiff(from: string, to: string): number {
  if (!from || !to) return 0
  const a = new Date(`${from.slice(0, 10)}T00:00:00`)
  const b = new Date(`${to.slice(0, 10)}T00:00:00`)
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return 0
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

/** Validate Sec-3 cl. 3.10: PBG valid 5 years + 1-year claim period. */
export function validatePbgDates(issueDate: string, expiryDate: string, claimExpiryDate: string): string[] {
  const errs: string[] = []
  if (!issueDate) return errs
  const minExpiry = addYears(issueDate, PBG_VALIDITY_YEARS)
  if (expiryDate && expiryDate < minExpiry) {
    errs.push(`PBG validity must be at least ${PBG_VALIDITY_YEARS} years from issue date (min expiry: ${minExpiry}).`)
  }
  if (expiryDate && claimExpiryDate) {
    const minClaim = addYears(expiryDate, PBG_CLAIM_YEARS)
    if (claimExpiryDate < minClaim) {
      errs.push(`PBG claim period must be at least ${PBG_CLAIM_YEARS} year beyond expiry date (min claim expiry: ${minClaim}).`)
    }
  }
  return errs
}

/** Validate Sec-5 cl. 12.11.4-12.11.5: 15 days advance notice, submitted within 21 days of LOA. */
export function validateInspectionCall(loaDate: string, submittedDate: string, inspectionDate: string): string[] {
  const errs: string[] = []
  if (submittedDate && inspectionDate) {
    const noticeDays = daysDiff(submittedDate, inspectionDate)
    if (noticeDays < INSPECTION_ADVANCE_NOTICE_DAYS) {
      errs.push(`Inspection notice must be at least ${INSPECTION_ADVANCE_NOTICE_DAYS} days ahead (currently ${noticeDays} day(s)).`)
    }
  }
  if (loaDate && submittedDate) {
    const deadline = addDays(loaDate, INSPECTION_DEADLINE_DAYS)
    if (submittedDate > deadline) {
      errs.push(`Inspection call submitted after the 21-day deadline (${deadline}).`)
    }
  }
  return errs
}

export function getEffectiveBgs(c: Contract): BankGuaranteeRecord[] {
  if (Array.isArray(c.bankGuarantees) && c.bankGuarantees.length > 0) return c.bankGuarantees
  if (c.pbgNumber || c.pbgIssueDate || c.pbgExpiryDate || c.pbgDocument) {
    return [
      {
        id: `BG-PRIMARY-${c.id || 'NEW'}`,
        bgType: 'PBG',
        bgNumber: c.pbgNumber || '',
        bankName: '',
        amount: c.pbgAmount || Math.round((c.contractValue || 0) * PBG_PERCENT),
        issueDate: c.pbgIssueDate || '',
        submittedDate: c.pbgSubmittedDate || c.pbgIssueDate || '',
        expiryDate: c.pbgExpiryDate || '',
        claimExpiryDate: c.pbgClaimExpiryDate || addYears(c.pbgExpiryDate || '', PBG_CLAIM_YEARS),
        status: c.pbgStatus || 'Pending',
        document: c.pbgDocument || '',
      },
    ]
  }
  return []
}

export function getEffectivePolicies(c: Contract): InsurancePolicyRecord[] {
  if (Array.isArray(c.insurancePolicies) && c.insurancePolicies.length > 0) return c.insurancePolicies
  if (c.insurancePolicyNumber || c.insuranceProvider || c.insuranceStartDate || c.insuranceExpiryDate || c.insuranceDocument) {
    return [
      {
        id: `INS-PRIMARY-${c.id || 'NEW'}`,
        provider: c.insuranceProvider || '',
        policyNumber: c.insurancePolicyNumber || '',
        coverages: [...REQUIRED_INSURANCE_COVERAGES],
        sumInsured: c.contractValue || 0,
        startDate: c.insuranceStartDate || '',
        expiryDate: c.insuranceExpiryDate || '',
        status: c.insuranceStatus || 'Pending',
        document: c.insuranceDocument || '',
      },
    ]
  }
  return []
}

export function getCoveredInsuranceTypes(c: Contract, asOf = todayYmd()): InsuranceCoverage[] {
  const covered = new Set<InsuranceCoverage>()
  for (const p of getEffectivePolicies(c)) {
    const active = p.status === 'Active' && (!p.expiryDate || p.expiryDate >= asOf)
    if (!active) continue
    for (const cov of p.coverages || []) covered.add(cov)
  }
  return Array.from(covered)
}

export function deriveRecordStatus(done: boolean, due: string, expiryDate?: string, asOf = todayYmd()): Status {
  if (expiryDate && expiryDate < asOf) return 'Expired'
  if (done) return 'Completed'
  if (due && due < asOf) return 'Overdue'
  return 'Pending'
}

export const blankContract: Contract = {
  id: '',
  contractName: '',
  packageCode: '',
  entity: 'RBP',
  contractValue: 0,
  kwp: 0,
  rate1kw: DEFAULT_RATE_1KW,
  rate2kw: DEFAULT_RATE_2KW,
  packageName: '',
  circle: '',
  division: '',
  loaNumber: '',
  loaDate: '',
  loaAcceptanceDate: '',
  loaAcceptanceStatus: 'Pending',
  loaDocument: '',
  pbgNumber: '',
  pbgAmount: 0,
  pbgIssueDate: '',
  pbgSubmittedDate: '',
  pbgExpiryDate: '',
  pbgClaimExpiryDate: '',
  pbgStatus: 'Pending',
  pbgDocument: '',
  bankGuarantees: [],
  agreementNumber: '',
  agreementDate: '',
  agreementStatus: 'Pending',
  signedDate: '',
  agreementDocument: '',
  gtpStatus: 'Not Submitted',
  gtpSubmittedDate: '',
  gtpApprovedDate: '',
  gtpApprovedBy: '',
  gtpRemarks: '',
  gtpDocument: '',
  drawingStatus: 'Not Submitted',
  drawingSubmittedDate: '',
  drawingApprovedDate: '',
  drawingApprovedBy: '',
  drawingRemarks: '',
  drawingDocument: '',
  insurancePolicyNumber: '',
  insuranceProvider: '',
  insuranceStartDate: '',
  insuranceExpiryDate: '',
  insuranceStatus: 'Pending',
  insuranceDocument: '',
  insurancePolicies: [],
  inspectionReference: '',
  inspectionSubmittedDate: '',
  inspectionDate: '',
  inspectionDueDate: '',
  inspectionStatus: 'Pending',
  inspectionRemarks: '',
  overallStatus: 'Pending',
  createdAt: '',
  updatedAt: '',
}

export function getStoredContracts(): Contract[] {
  if (typeof window === 'undefined') return []
  return getAll<Contract>('contracts')
}

export function saveStoredContract(contract: Contract): Contract[] {
  upsert('contracts', contract)
  return getAll<Contract>('contracts')
}

export async function saveStoredContractAsync(contract: Contract): Promise<boolean> {
  return upsertAsync('contracts', contract)
}

export function deleteStoredContract(id: string): Contract[] {
  remove('contracts', id)
  return getAll<Contract>('contracts')
}

export async function deleteStoredContractAsync(id: string): Promise<boolean> {
  return removeAsync('contracts', id)
}

export function complianceItems(c: Contract, asOf = todayYmd()): ComplianceMilestone[] {
  const bgs = getEffectiveBgs(c)
  const primaryPbg = bgs.find((bg) => bg.bgType === 'PBG') || bgs[0]
  const pbgSubmittedDate = c.pbgSubmittedDate || primaryPbg?.submittedDate || c.pbgIssueDate || primaryPbg?.issueDate || ''
  const pbgExpiry = c.pbgExpiryDate || primaryPbg?.expiryDate || ''
  const pbgDone = (c.pbgStatus === 'Submitted' || c.pbgStatus === 'Approved' || primaryPbg?.status === 'Submitted' || primaryPbg?.status === 'Approved') && (!pbgExpiry || pbgExpiry >= asOf)
  const pbgDue = addDays(c.loaDate, PBG_SUBMIT_DAYS)
  const pbgExpired = Boolean(pbgExpiry && pbgExpiry < asOf)

  const covered = getCoveredInsuranceTypes(c, asOf)
  const missingCov = REQUIRED_INSURANCE_COVERAGES.filter((cov) => !covered.includes(cov))
  const policies = getEffectivePolicies(c)
  const anyInsExpired = policies.some((p) => p.expiryDate && p.expiryDate < asOf)
  const insDone = missingCov.length === 0 && policies.length > 0
  const insDue = addDays(c.loaDate, 15)

  const loaDue = addDays(c.loaDate, LOA_ACCEPT_DAYS)
  const loaDone = c.loaAcceptanceStatus === 'Accepted'

  const agrDue = addDays(c.loaDate, 21)
  const agrDone = c.agreementStatus === 'Signed'

  const gtpDue = addDays(c.loaDate, 10)
  const gtpDone = c.gtpStatus === 'Approved'

  const drawDue = addDays(c.loaDate, 14)
  const drawDone = c.drawingStatus === 'Approved'

  const inspDue = c.inspectionDueDate || addDays(c.loaDate, INSPECTION_DEADLINE_DAYS)
  const inspSubmitted = c.inspectionSubmittedDate || ''
  const inspDone = Boolean(
    c.inspectionStatus === 'Completed' ||
      c.inspectionStatus === 'Scheduled' ||
      (c.inspectionStatus === 'Submitted' && inspSubmitted)
  )

  return [
    {
      label: 'LOA Accepted (3 days)',
      done: loaDone,
      due: loaDue,
      date: c.loaAcceptanceDate,
      doc: c.loaDocument,
      responsible: 'Contractor',
      status: deriveRecordStatus(loaDone, loaDue, undefined, asOf),
    },
    {
      label: 'PBG Submitted (10% · 5 yr + 1 yr claim)',
      done: pbgDone,
      due: pbgDue,
      date: pbgSubmittedDate,
      doc: c.pbgDocument || primaryPbg?.document,
      responsible: 'Finance Cell',
      status: pbgExpired ? 'Expired' : deriveRecordStatus(pbgDone, pbgDue, pbgExpiry, asOf),
      note: pbgExpired ? `Expired on ${pbgExpiry}` : undefined,
    },
    {
      label: 'Agreement Executed',
      done: agrDone,
      due: agrDue,
      date: c.signedDate,
      doc: c.agreementDocument,
      responsible: 'CSPDCL Legal',
      status: deriveRecordStatus(agrDone, agrDue, undefined, asOf),
    },
    {
      label: 'GTP Approved',
      done: gtpDone,
      due: gtpDue,
      date: c.gtpApprovedDate,
      doc: c.gtpDocument,
      responsible: 'CSPDCL Technical Cell',
      status: deriveRecordStatus(gtpDone, gtpDue, undefined, asOf),
    },
    {
      label: 'Engineering Drawings Approved',
      done: drawDone,
      due: drawDue,
      date: c.drawingApprovedDate,
      doc: c.drawingDocument,
      responsible: 'SE Projects',
      status: deriveRecordStatus(drawDone, drawDue, undefined, asOf),
    },
    {
      label: 'Insurance Active (Transit, Storage, Erection, Third Party)',
      done: insDone,
      due: insDue,
      date: c.insuranceStartDate || policies[0]?.startDate || '',
      doc: c.insuranceDocument || policies[0]?.document,
      responsible: 'Insurance Partner',
      status: !insDone && anyInsExpired ? 'Expired' : deriveRecordStatus(insDone, insDue, undefined, asOf),
      note: missingCov.length ? `Missing active cover: ${missingCov.join(', ')}` : undefined,
    },
    {
      label: 'Inspection Call (15-day notice, within 21 days of LOA)',
      done: inspDone,
      due: inspDue,
      date: inspSubmitted || c.inspectionDate,
      responsible: 'Quality Inspector',
      status: deriveRecordStatus(inspDone, inspDue, undefined, asOf),
    },
  ]
}

/** Auto-compute Contract overallStatus strictly from actual records and deadlines. */
export function computeContractStatus(c: Contract, asOf = todayYmd()): Status {
  const items = complianceItems(c, asOf)
  const hasExpired = items.some((i) => i.status === 'Expired')
  if (hasExpired) return 'Expired'
  const allDone = items.every((i) => i.done)
  if (allDone) return 'Completed'
  const hasOverdue = items.some((i) => i.status === 'Overdue')
  if (hasOverdue) return 'Overdue'
  return 'Pending'
}
