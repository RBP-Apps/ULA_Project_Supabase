import { LucideIcon } from 'lucide-react'

export type Status =
  | 'Pending'
  | 'Accepted'
  | 'Submitted'
  | 'Signed'
  | 'Approved'
  | 'Not Submitted'
  | 'Under Review'
  | 'Rejected'
  | 'Revision Required'
  | 'Active'
  | 'Expired'
  | 'Completed'
  | 'Scheduled'
  | 'Overdue'
  | 'Compliant'
  | 'At Risk'
  | 'In Progress'
  | 'Not Started'

export interface User {
  id: string
  name: string
  email: string
  role: string
  entity: string
  mobile?: string
  avatar?: string
  active?: boolean
  ulaRole?: string
  ipId?: string
  warehouseId?: string
  allowedPages?: string[]
  isAdmin?: boolean
}

export type InsuranceCoverage = 'Transit' | 'Storage' | 'Erection' | 'Third Party'

export interface BankGuaranteeRecord {
  id: string
  bgType: 'PBG' | 'EMD' | 'Advance BG' | 'Security BG' | 'Other'
  bgNumber: string
  bankName: string
  amount: number
  issueDate: string
  submittedDate?: string
  expiryDate: string
  claimExpiryDate: string
  status: Status
  document?: string
  remarks?: string
}

export interface InsurancePolicyRecord {
  id: string
  provider: string
  policyNumber: string
  coverages: InsuranceCoverage[]
  sumInsured: number
  startDate: string
  expiryDate: string
  status: Status
  document?: string
  remarks?: string
}

export interface Contract {
  id: string
  contractName: string
  packageCode: string
  entity: string
  contractValue: number
  kwp: number
  rate1kw?: number
  rate2kw?: number
  packageName: string
  circle: string
  division: string
  // LOA
  loaNumber: string
  loaDate: string
  loaAcceptanceDate: string
  loaAcceptanceStatus: Status
  loaDocument: string
  // PBG (primary / legacy single record synced with bankGuarantees[0] when present)
  pbgNumber: string
  pbgAmount: number
  pbgIssueDate: string
  pbgSubmittedDate?: string
  pbgExpiryDate: string
  pbgClaimExpiryDate?: string
  pbgStatus: Status
  pbgDocument?: string
  // Multiple Bank Guarantees under one contract
  bankGuarantees?: BankGuaranteeRecord[]
  // Agreement
  agreementNumber: string
  agreementDate: string
  agreementStatus: Status
  signedDate: string
  agreementDocument?: string
  // GTP
  gtpStatus: Status
  gtpNumber?: string
  gtpSubmittedDate: string
  gtpApprovedDate: string
  gtpApprovedBy: string
  gtpRemarks: string
  gtpDocument: string
  // Drawings
  drawingStatus: Status
  drawingNumber?: string
  drawingSubmittedDate: string
  drawingApprovedDate: string
  drawingApprovedBy: string
  drawingRemarks: string
  drawingDocument: string
  // Insurance (primary / legacy single record + full multi-policy register)
  insurancePolicyNumber: string
  insuranceProvider: string
  insuranceStartDate: string
  insuranceExpiryDate: string
  insuranceStatus: Status
  insuranceDocument: string
  insurancePolicies?: InsurancePolicyRecord[]
  // Inspection Call
  inspectionReference: string
  inspectionSubmittedDate?: string
  inspectionDate: string
  inspectionDueDate: string
  inspectionStatus: Status
  inspectionRemarks: string
  // Meta
  serialNo?: string
  overallStatus: Status
  createdAt: string
  updatedAt: string
}

export interface NavItem {
  label: string
  path: string
  icon: LucideIcon
  group: string
  badge?: string
}

export interface ComplianceMilestone {
  label: string
  done: boolean
  due: string
  date: string
  doc?: string
  responsible?: string
  status?: Status
  note?: string
}
