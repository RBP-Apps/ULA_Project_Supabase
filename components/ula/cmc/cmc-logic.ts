// CMC schedule & billing rules (Sec-4 cl. 7.3, 7.8, 11.2; Sec-5 cl. 12.6): 5 years = 20 quarters from commissioning.

import type { Contract } from '@/lib/types'
import type { Beneficiary, CmcBill, CmcVisit, Lot, Settings } from '@/lib/ula/types'
import { fmtDate, indiaToday, isCommissioned, parseYmd, toYmd, today, siteValue } from '@/lib/ula/workflow-core'

export const CMC_QUARTERS = 20

export const CMC_CHECKS = ['Modules (cleanliness, damage)', 'Inverter (display, faults)', 'Earthing and LA', 'ACDB / DCDB', 'Cables and connectors', 'Data logger reporting', 'Structure and fasteners']

export function addMonths(date: string, months: number): string {
  const d = parseYmd(date)
  if (!d) return ''
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + months)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return toYmd(d)
}

/** Due date (end) of CMC quarter n (1..20) for a site commissioned on `commissionedDate`. */
export function quarterDue(commissionedDate: string, n: number) {
  return addMonths(commissionedDate, 3 * n)
}

export function commissionedSites(bens: Beneficiary[], settings: Settings) {
  return bens.filter((b) => isCommissioned(b, settings) && b.commissioning.commissionedDate)
}

export function visitFor(visits: CmcVisit[], beneficiaryId: string, quarter: number) {
  return visits.find((v) => v.beneficiaryId === beneficiaryId && v.quarter === quarter)
}

/** Everything a quarterly visit must carry. Used by the form and by the server. */
export function visitErrors(v: CmcVisit, site: Beneficiary | undefined, visits: CmcVisit[], asOf = indiaToday()): string[] {
  const errs: string[] = []
  if (!site?.commissioning?.commissionedDate) errs.push('Select a commissioned site')
  if (!(Number.isInteger(v.quarter) && v.quarter >= 1 && v.quarter <= CMC_QUARTERS)) errs.push('Select the CMC quarter')
  if (!v.visitDate) errs.push('Visit date is required')
  else if (site?.commissioning?.commissionedDate && v.visitDate < site.commissioning.commissionedDate) errs.push('Visit date is before commissioning')
  else if (v.visitDate > asOf) errs.push('Visit date cannot be in the future')
  if (site && v.quarter && visits.some((x) => x.id !== v.id && x.beneficiaryId === site.id && x.quarter === v.quarter)) errs.push(`Q${v.quarter} visit already logged for this site`)
  if (!v.cleaning) errs.push('Module cleaning must be done on every quarterly visit')
  if (!(v.pr > 0 && v.pr <= 100)) errs.push('PR must be above 0 and up to 100%')
  if (!(v.cuf > 0 && v.cuf <= 100)) errs.push('CUF must be above 0 and up to 100%')
  if (!v.photos?.length) errs.push('At least one geotagged visit photo')
  return errs
}

export const CMC_BILL_STEPS: Record<CmcBill['status'], CmcBill['status'][]> = { Draft: ['Submitted'], Submitted: ['Paid'], Paid: [] }

export interface SiteSchedule {
  b: Beneficiary
  quarterNow: number // quarter currently running (1..20), 21 = CMC over
  nextDue?: { quarter: number; due: string }
  overdue: { quarter: number; due: string }[]
  done: number
}

export function siteSchedule(b: Beneficiary, visits: CmcVisit[], asOf = today()): SiteSchedule {
  const cd = b.commissioning.commissionedDate
  const overdue: SiteSchedule['overdue'] = []
  let nextDue: SiteSchedule['nextDue']
  let done = 0
  let quarterNow = CMC_QUARTERS + 1
  for (let q = 1; q <= CMC_QUARTERS; q++) {
    const due = quarterDue(cd, q)
    const v = visitFor(visits, b.id, q)
    if (v) done++
    if (due >= asOf && quarterNow > CMC_QUARTERS) quarterNow = q
    if (!v) {
      if (due < asOf) overdue.push({ quarter: q, due })
      else if (!nextDue) nextDue = { quarter: q, due }
    }
  }
  return { b, quarterNow, nextDue, overdue, done }
}

/** Latest commissioning date in the lot — the lot's CMC quarters run from here. */
export function lotCmcStart(lotId: string, sites: Beneficiary[]) {
  const dates = sites.filter((b) => b.lotId === lotId).map((b) => b.commissioning.commissionedDate).filter(Boolean).sort()
  return dates[dates.length - 1] || ''
}

export function lotCmcValue(lot: Lot, bens: Beneficiary[], settings: Settings, contract?: Contract) {
  // value of commissioned sites only — dropped / unfinished sites earn no CMC
  const value = commissionedSites(bens.filter((b) => b.lotId === lot.id), settings).reduce((a, b) => a + siteValue(b.sanctionedKw, settings, contract), 0)
  return value
}

export function quarterBillAmount(lotValue: number, settings: Settings) {
  return Math.round((lotValue * settings.cmcSharePercent) / 100 / CMC_QUARTERS)
}

/** Reasons a lot's CMC bill for `quarter` cannot be raised yet (empty = allowed). */
export function cmcBillBlockers(lot: Lot, quarter: number, bens: Beneficiary[], visits: CmcVisit[], settings: Settings, asOf = today()): string[] {
  const sites = commissionedSites(bens.filter((b) => b.lotId === lot.id), settings)
  const out: string[] = []
  if (!sites.length) return ['No commissioned sites in this lot']
  const start = lotCmcStart(lot.id, sites)
  const end = quarterDue(start, quarter)
  if (end > asOf) out.push(`Quarter ${quarter} ends on ${fmtDate(end)}`)
  sites.forEach((b) => {
    const v = visitFor(visits, b.id, quarter)
    if (!v) out.push(`${b.appNo} (${b.name}): no visit logged for Q${quarter}`)
    else {
      if (v.pr < settings.minPrCommissioning) out.push(`${b.appNo}: PR ${v.pr}% below ${settings.minPrCommissioning}%`)
      if (v.cuf < settings.minCufCmc) out.push(`${b.appNo}: CUF ${v.cuf}% below ${settings.minCufCmc}%`)
    }
  })
  return out
}
