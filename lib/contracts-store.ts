'use client'

import { Contract, ComplianceMilestone } from './types'
import { getAll, remove, removeAsync, upsert, upsertAsync } from './ula/storage'

export function addDays(date: string, days: number): string {
  if (!date) return ''
  try {
    const d = new Date(`${date}T00:00:00`)
    d.setDate(d.getDate() + days)
    return d.toISOString().slice(0, 10)
  } catch {
    return ''
  }
}

export const blankContract: Contract = {
  id: '',
  contractName: '',
  packageCode: '',
  entity: 'RBP',
  contractValue: 0,
  kwp: 0,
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
  pbgExpiryDate: '',
  pbgStatus: 'Pending',
  pbgDocument: '',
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
  inspectionReference: '',
  inspectionDate: '',
  inspectionDueDate: '',
  inspectionStatus: 'Pending',
  inspectionRemarks: '',
  overallStatus: 'Not Started',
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

export function complianceItems(c: Contract): ComplianceMilestone[] {
  return [
    {
      label: 'LOA Accepted',
      done: c.loaAcceptanceStatus === 'Accepted',
      due: addDays(c.loaDate, 3),
      date: c.loaAcceptanceDate,
      doc: c.loaDocument,
      responsible: 'Contractor',
    },
    {
      label: 'PBG Submitted (10%)',
      done: c.pbgStatus === 'Submitted' || c.pbgStatus === 'Approved',
      due: addDays(c.loaDate, 10),
      date: c.pbgIssueDate,
      doc: c.pbgDocument,
      responsible: 'Finance Cell',
    },
    {
      label: 'Agreement Executed',
      done: c.agreementStatus === 'Signed',
      due: addDays(c.loaDate, 21),
      date: c.signedDate,
      doc: c.agreementDocument,
      responsible: 'CSPDCL Legal',
    },
    {
      label: 'GTP Approved',
      done: c.gtpStatus === 'Approved',
      due: addDays(c.loaDate, 10),
      date: c.gtpApprovedDate,
      doc: c.gtpDocument,
      responsible: 'CSPDCL Technical Cell',
    },
    {
      label: 'Engineering Drawings Approved',
      done: c.drawingStatus === 'Approved',
      due: addDays(c.loaDate, 14),
      date: c.drawingApprovedDate,
      doc: c.drawingDocument,
      responsible: 'SE Projects',
    },
    {
      label: 'Comprehensive Insurance Active',
      done: c.insuranceStatus === 'Active',
      due: addDays(c.loaDate, 15),
      date: c.insuranceStartDate,
      doc: c.insuranceDocument,
      responsible: 'Insurance Partner',
    },
    {
      label: 'Inspection Call Submitted',
      done: c.inspectionStatus === 'Completed' || c.inspectionStatus === 'Scheduled',
      due: c.inspectionDueDate || addDays(c.loaDate, 21),
      date: c.inspectionDate,
      responsible: 'Quality Inspector',
    },
  ]
}
