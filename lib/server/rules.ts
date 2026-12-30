// Server-only: business rules every save must pass, whichever screen or tool sent it.
// The checks themselves live in lib/ula/rules.ts and are the same ones the forms show.

import { dbRpc, dbSelect, dbSelectAll } from './supabase'
import { fromDatabaseRecord } from './transforms'
import { same } from './access'
import { lotBilling } from '@/components/ula/billing/docket-logic'
import { dcrSource, designGate, emptyAreaLists, fmtDate, installationGate, mergeSettings, photoDistanceError, photoLocationProblems, portalGate, sameDistrict } from '@/lib/ula/workflow-core'
import {
  CORRECTION_FIELDS,
  IP_BILL_STEPS,
  areaError,
  calledInspectionDate,
  challanCodeError,
  dispatchBlockers,
  fieldPhotoError,
  ipBillErrors,
  ipBillGross,
  ipPaymentError,
  lockedFieldChanges,
  newSiteError,
  ownRecordError,
  normalVehicleNo,
  sameLoginError,
  vehicleNoError,
  contractErrors,
  firstError,
  grnDateError,
  itemUnitError,
  lotErrors,
  lotLockWarnings,
  masterDistrict,
  districtError,
  mobileError,
  partnerRateError,
  purchaseErrors,
  stockDateError,
  surveyErrors,
  withLiveStatuses,
  workOrderDueWarning,
} from '@/lib/ula/rules'

import type { Beneficiary, Dispatch, InstallationPartner, IpBill, Lot, PurchaseOrder, Settings } from '@/lib/ula/types'
import type { Contract } from '@/lib/types'

type Row = Record<string, any>

/** The login that is saving. Its id is stamped on the step it works on. */
export interface Actor {
  id: string
  name: string
}

export const NEEDS_MIGRATION_3 = 'The database is not ready for this yet. Run supabase/migrations/20261230_3_approvals.sql in the Supabase SQL Editor, then try again.'
export const NEEDS_MIGRATION_2 = 'The database is not ready for this yet. Run supabase/migrations/20261230_2_areas_and_docket.sql in the Supabase SQL Editor, then try again.'
export const NEEDS_MIGRATION = 'The database is not ready for this yet. Run supabase/migrations/20261230_1_priority1.sql in the Supabase SQL Editor, then try again.'

const rec = <T>(row: Row | undefined): T | undefined => (row ? fromDatabaseRecord<T>(row) : undefined)

/** Failing to read a related record refuses the save: a rule is never skipped silently. */
class Refused extends Error {}
const read = async (res: Promise<{ data: Row[] | null; error: string | null }>): Promise<Row[]> => {
  const { data, error } = await res
  if (error) throw new Refused(`Not saved: the check could not be completed (${error}).`)
  return data || []
}
/** Every matching row, however many: one answer of the database stops at 1000. */
const readPages = async (table: string, query: string): Promise<Row[]> => {
  const out: Row[] = []
  for (;;) {
    const page = await read(dbSelect<Row[]>(table, { query, order: 'id.asc', limit: 1000, offset: out.length }))
    out.push(...page)
    if (page.length < 1000) return out
  }
}
const byIds = (table: string, ids: unknown[]): Promise<Row[]> => {
  const list = [...new Set(ids.map((x) => String(x || '')).filter(Boolean))]
  if (!list.length) return Promise.resolve([])
  const quoted = list.map((k) => `"${k.replace(/["\\]/g, '\\$&')}"`).join(',')
  return read(dbSelect<Row[]>(table, { query: `id=in.(${encodeURIComponent(quoted)})` }))
}
const loadSettings = async () => mergeSettings(rec<any>((await read(dbSelect<Row[]>('app_settings', { query: 'id=eq.default', limit: 1 })))[0]) ?? null)

/** The reason is kept in the remarks, saved together with the record it explains. */
const addReason = (row: Row, text: string) => {
  row.remarks = [String(row.remarks || '').trim(), text].filter(Boolean).join('\n')
}

/**
 * Checks the rows (database columns) about to be saved and fills what only the server may decide.
 * Rows are changed in place. Returns the reason for refusing, or null.
 */
export async function applyRules(collection: string, rows: Row[], stored: Map<string, Row>, actor: Actor, keyCol = 'id'): Promise<string | null> {
  // Not a column: the reason typed when a warning was confirmed
  const reasons = rows.map((r) => {
    const reason = String(r.override_reason || '').trim()
    delete r.override_reason
    return reason
  })
  const once = memo()
  try {
    for (const [n, r] of rows.entries()) {
      const bad = await checkRow(collection, r, stored.get(String(r[keyCol])), reasons[n], actor, once)
      if (bad) return bad
    }
    return null
  } catch (e) {
    if (e instanceof Refused) return e.message
    throw e
  }
}

type Once = <T>(key: string, load: () => Promise<T>) => Promise<T>
/** Each related record is read once per save, however many rows need it. */
function memo(): Once {
  const seen = new Map<string, Promise<unknown>>()
  return <T,>(key: string, load: () => Promise<T>) => {
    if (!seen.has(key)) seen.set(key, load())
    return seen.get(key) as Promise<T>
  }
}

/** The whole dispatch gate, from stored records: contract, Material Ready and consents. */
async function dispatchGate(d: Row, once: Once): Promise<string | null> {
  const blockers = await once(`gate:${d.id}`, async () => {
    const [lot] = await byIds('lots', [d.lot_id])
    const [[contract], sites] = await Promise.all([byIds('contracts', [lot?.contract_id]), byIds('beneficiaries', d.beneficiary_ids || [])])
    const c = rec<Contract>(contract)
    return dispatchBlockers(rec<Lot>(lot), c && withLiveStatuses(c), sites.map((b) => rec<Beneficiary>(b)!))
  })
  return blockers.length ? `Dispatch ${d.dispatch_no} is blocked: ${blockers.join('; ')}.` : null
}

/** Nothing leaves the godown before the plan is approved and its vehicle and challan are recorded. */
async function dispatchReady(id: unknown, once: Once): Promise<string | null> {
  const d = await once(`dispatch:${id}`, async () => (await byIds('dispatches', [id]))[0])
  if (!d) return 'The dispatch plan was not found.'
  if (d.status !== 'Approved') return `Dispatch ${d.dispatch_no} is ${d.status}. Only an approved plan can be dispatched.`
  if (vehicleNoError(d.vehicle_no)) return `Dispatch ${d.dispatch_no}: ${vehicleNoError(d.vehicle_no)}.`
  if (!d.challan_no) return `Dispatch ${d.dispatch_no} has no challan number yet. Save the draft first.`
  return dispatchGate(d, once)
}

const withActor = (ids: unknown, actor: Actor): string[] => [...new Set([...(Array.isArray(ids) ? ids : []), actor.id])]

/** Rules of the steps kept inside a beneficiary record. Login ids come from here, never from the browser. */
async function checkSteps(r: Row, before: Row | undefined, actor: Actor, once: Once): Promise<string | null> {
  const settings = () => once('settings', loadSettings) as Promise<Settings>
  const site = () => rec<Beneficiary>(r)!

  // Site photos: only from the app camera, with a location
  const old = new Set([...(before?.survey?.photos || []), ...Object.values(before?.installation?.photos || {})].map((p: any) => p?.id))
  for (const p of r.survey?.photos || []) {
    const bad = old.has(p?.id) ? null : fieldPhotoError(p || {})
    if (bad) return `Survey photo ${bad}.`
  }
  for (const [slot, p] of Object.entries<any>(r.installation?.photos || {})) {
    if (!p || old.has(p.id)) continue
    const bad = fieldPhotoError(p) || photoDistanceError(site(), p, await settings())
    if (bad) return `Photo "${slot}" ${bad}.`
  }

  // Design: whoever prepares it cannot approve it, and an approval changes nothing else
  if (r.design) {
    const was = before?.design || {}
    const content = ({ status: _s, byIds: _b, approvedBy: _y, approvedAt: _a, approvedById: _i, submittedAt: _t, remarks: _r, ...rest }: Row) => rest
    const edited = !same(content(r.design), content(was))
    if (r.design.status === 'Approved' && was.status !== 'Approved') {
      if (was.status !== 'Submitted') return 'Only a submitted design can be approved.'
      if (edited) return 'The design was changed during approval. Refresh the page and review it again.'
      const own = ownRecordError(was.byIds, actor.id, 'design')
      if (own) return own
      const missing = designGate(rec<Beneficiary>(before)!)
      if (missing.length) return `Design cannot be approved. Missing: ${missing.join(', ')}.`
      r.design = { ...was, status: 'Approved', approvedBy: actor.name, approvedById: actor.id, approvedAt: new Date().toISOString() }
    } else {
      if (was.status === 'Approved' && r.design.status === 'Approved' && edited) return 'An approved design cannot be changed. Withdraw the approval first.'
      const worked = before && (edited || (r.design.status === 'Submitted' && was.status !== 'Submitted'))
      r.design = { ...r.design, byIds: worked ? withActor(was.byIds, actor) : was.byIds || [], approvedById: r.design.status === 'Approved' ? was.approvedById : undefined }
    }
  }

  // Installation: every login that changes it is remembered. QC sending it back does not count as work on it.
  if (r.installation) {
    const { status: s1, byIds: _a, ...now } = r.installation
    const { status: s2, byIds: wasIds, ...was } = before?.installation || {}
    const sentBack = s1 === 'In Progress' && s2 === 'Submitted'
    const worked = before && (!same(now, was) || (s1 !== s2 && !sentBack))
    r.installation = { ...r.installation, byIds: worked ? withActor(wasIds, actor) : wasIds || [] }
    if (s1 === 'Submitted' && s2 !== 'Submitted') {
      const missing = installationGate(site(), await settings())
      if (missing.length) return `Installation cannot be submitted to QC: ${missing.join('; ')}.`
    }
  }

  // QC
  if (r.qc) {
    const known = before?.qc?.history?.length || 0
    const history: Row[] = Array.isArray(r.qc.history) ? r.qc.history : []
    const added = history.slice(known)
    if (added.length || (r.qc.status === 'Passed' && before?.qc?.status !== 'Passed')) {
      const own = sameLoginError(site(), actor.id, 'QC')
      if (own) return own
      r.qc = { ...r.qc, history: [...(before?.qc?.history || []), ...added.map((e) => ({ ...e, by: actor.name, byId: actor.id }))] }
    }
    if (r.qc.status === 'Passed' && before?.qc?.status !== 'Passed') {
      const bad = photoLocationProblems(site(), await settings())
      if (bad.length) return `QC cannot be passed: ${bad.join('; ')}.`
    }
  }

  // Portal upload
  if (r.portal) {
    const { byIds: _b, ...now } = r.portal
    const { byIds: wasIds, ...was } = before?.portal || {}
    const changed = before && !same(now, was)
    r.portal = { ...r.portal, byIds: changed ? withActor(wasIds, actor) : wasIds || [] }
    const uploading = r.portal.uploadedAt && !before?.portal?.uploadedAt
    const ticked = r.portal.fields?.['DCR certificate'] && !before?.portal?.fields?.['DCR certificate']
    if (uploading || ticked || (r.portal.dcrPoId && r.portal.dcrPoId !== before?.portal?.dcrPoId)) {
      const pos = (await once('received', () => read(dbSelectAll('purchase_orders')))).map((p) => rec<PurchaseOrder>(p)!)
      const source = dcrSource(site(), pos)
      if (!source) return 'The DCR certificate cannot be ticked: no GRN linked to this site holds one. Attach it in the GRN, or choose the GRN it came from.'
      r.portal.dcrPoId = source.id
      const missing = uploading ? portalGate(site(), pos) : []
      if (missing.length) return `Portal upload cannot be completed: ${missing.join(', ')}.`
    }
    if (uploading) r.portal.uploadedBy = actor.name
  }

  // JIR and commissioning
  if (r.commissioning) {
    const { jirById: _c, commissionedById: _d, ...now } = r.commissioning
    const { jirById, commissionedById, ...was } = before?.commissioning || {}
    const changed = before && !same(now, was)
    const jir = (c: Row) => [c.inspectionDate, c.jir?.id, c.jirSignedConsumer, c.jirSignedAe, c.jirSignedRbp]
    r.commissioning = { ...r.commissioning, jirById: changed && !same(jir(now), jir(was)) ? actor.id : jirById, commissionedById }
    if (changed && now.commissionedDate) {
      const own = sameLoginError(site(), actor.id, 'commissioning')
      if (own) return own
      r.commissioning.commissionedById = actor.id
    }
  }

  // Leaving the godown
  if (r.dispatched_at && !before?.dispatched_at) return dispatchReady(r.dispatch_id, once)
  return null
}

/** Area columns of a record, new or changed: only values of the master, with its spelling. */
async function checkAreas(r: Row, before: Row | undefined, fields: [string, string, 'circles' | 'divisions' | 'subDivisions' | 'blocks'][], once: Once, alsoAllowed: Row = {}): Promise<string | null> {
  for (const [column, kind, master] of fields) {
    if (!r[column] || r[column] === before?.[column] || sameDistrict(r[column], alsoAllowed[column])) continue
    const list = ((await once('settings', loadSettings)) as Settings)[master]
    const bad = areaError(kind, r[column], list)
    if (bad) return bad
    r[column] = masterDistrict(r[column], list)
  }
  return null
}

/** The invoice value comes from the stored sites and contract rates, and never changes after submission. */
async function checkDocket(r: Row, before: Row | undefined, once: Once): Promise<string | null> {
  if (before?.status === 'Submitted') {
    const changed = Object.keys(r).some((k) => !['updated_at', 'created_at', 'serial_no'].includes(k) && !same(r[k], before[k]))
    return changed ? `Invoice ${before.invoice_no} is submitted and can no longer be changed.` : null
  }
  delete r.site_values
  const [lotRow] = await byIds('lots', [r.lot_id])
  if (!lotRow) return 'The lot of this docket was not found.'
  const lotQuery = { query: `lot_id=eq.${encodeURIComponent(String(r.lot_id))}` }
  const [settings, [contract], sites, pos, dockets] = await Promise.all([
    once('settings', loadSettings) as Promise<Settings>,
    byIds('contracts', [lotRow.contract_id]),
    readPages('beneficiaries', lotQuery.query),
    read(dbSelectAll('purchase_orders')),
    read(dbSelect<Row[]>('dockets', lotQuery)),
  ])
  const other = dockets.find((d) => d.id !== r.id)
  if (other) return `Lot ${lotRow.lot_no} already has a docket (invoice ${other.invoice_no}).`
  const dispatches = await byIds('dispatches', sites.map((s) => s.dispatch_id))
  const list = <T>(rows: Row[]) => rows.map((x) => rec<T>(x)!)
  const billing = lotBilling(rec<Lot>(lotRow)!, list<Beneficiary>(sites), list<PurchaseOrder>(pos), list<Dispatch>(dispatches), settings, undefined, rec<Contract>(contract))
  if (!billing.gateOpen) {
    const first = billing.incomplete[0]
    const empty = emptyAreaLists(settings)
    return `Lot ${lotRow.lot_no} cannot be billed yet: ${billing.summary.allCommissioned && first ? `${first.b.name} (${first.b.appNo}): ${first.missing.join(', ')}` : 'not every site is commissioned'}.${empty.length ? ` These lists are empty in Settings › Areas: ${empty.join(', ')}.` : ''}`
  }
  if (billing.summary.unsupportedSites) return `Lot ${lotRow.lot_no} cannot be billed: ${billing.summary.unsupportedSites} site(s) have no approved rate.`
  r.invoice_amount = Math.round(billing.summary.value)
  if (r.status === 'Submitted') r.site_values = Object.fromEntries(billing.rows.map((x) => [x.b.id, x.value]))
  return null
}

/** Fills the logins behind a record. Before the migration the column does not exist, and nothing can be approved. */
const makersOf = (before: Row | undefined): string[] => (Array.isArray(before?.maker_ids) ? before.maker_ids : [])

/** Everything else of the stored record stays as it is while a step is decided. */
const keepStored = (r: Row, before: Row, except: string[] = []) => {
  for (const k of Object.keys(before)) if (!except.includes(k)) r[k] = before[k]
}

async function checkIpBill(r: Row, before: Row | undefined, actor: Actor): Promise<string | null> {
  const now = new Date().toISOString()
  if (!before && r.status !== 'Draft') return 'A new IP bill starts as Draft. It is then submitted, approved and paid, one step at a time.'
  const from = before?.status as IpBill['status'] | undefined
  const to = r.status as IpBill['status']
  const step = Boolean(from && to !== from)
  if (step && !IP_BILL_STEPS[from!]?.includes(to)) return `Bill ${before!.bill_no} is ${from}. It cannot be changed to ${to}.`
  if (from && from !== 'Draft' && !step) {
    const changed = Object.keys(r).some((k) => !['updated_at', 'created_at', 'serial_no', 'maker_ids'].includes(k) && !same(r[k], before![k]))
    if (changed) return `Bill ${before!.bill_no} is ${from} and can no longer be changed.`
    keepStored(r, before!)
    return null
  }

  if (from && from !== 'Draft') {
    const { remarks, payment_ref, paid_at } = r
    keepStored(r, before!)
    r.status = to
    if (to === 'Rejected') {
      if (!String(remarks || '').trim() || same(remarks, before!.remarks)) return 'Give the reason for rejecting the bill.'
      r.remarks = remarks
      return null
    }
    if (to === 'Paid') {
      const bad = ipPaymentError(payment_ref, paid_at)
      if (bad) return bad
      r.payment_ref = String(payment_ref).trim()
      r.paid_at = paid_at
      return null
    }
    if (!('maker_ids' in before!)) return NEEDS_MIGRATION_3
    const own = ownRecordError(before!.maker_ids, actor.id, 'IP bill')
    if (own) return own
  } else {
    Object.assign(r, { maker_ids: withActor(makersOf(before), actor), submitted_at: to === 'Submitted' ? now : null, approved_at: null, approved_by: '', paid_at: null, payment_ref: '' })
  }

  const [[ip], sites, bills] = await Promise.all([byIds('installation_partners', [r.ip_id]), byIds('beneficiaries', r.beneficiary_ids || []), readPages('ip_bills', '')])
  const partner = rec<InstallationPartner>(ip)
  const stored = sites.map((s) => rec<Beneficiary>(s)!)
  // The amount comes from the rate card, whatever the browser sent. It is fixed once the bill is submitted.
  if (to !== 'Approved') r.gross = ipBillGross(stored, partner?.ratePerKw || 0)
  const bad = firstError(ipBillErrors(rec<IpBill>(r)!, partner, stored, bills.map((b) => rec<IpBill>(b)!)))
  if (bad) return `Bill ${r.bill_no || ''}: ${bad}`.replace('Bill : ', '')
  if (to === 'Approved') Object.assign(r, { approved_by: actor.name, approved_at: now })
  return null
}

/** Requests are only added here, always as Pending. They are decided through /api/corrections. */
async function checkCorrections(r: Row, before: Row | undefined, actor: Actor): Promise<string | null> {
  const known: Row[] = Array.isArray(before?.correction_requests) ? before.correction_requests : []
  const incoming: Row[] = Array.isArray(r.correction_requests) ? r.correction_requests : []
  const added: Row[] = []
  for (const q of incoming) {
    const old = known.find((k) => k.id === q?.id)
    if (old) {
      if (old.status === 'Pending' && q.status !== 'Pending') return 'A correction request is decided only with its Approve or Reject button.'
      continue
    }
    if (!before?.list_locked) return 'The list is not locked, so the site can be edited directly.'
    if (!q?.id || q.status !== 'Pending' || !['add', 'edit'].includes(q.type)) return 'A correction request starts as Pending.'
    if (!String(q.reason || '').trim()) return 'Give the reason for the correction.'
    const site = q.type === 'edit' ? (await byIds('beneficiaries', [q.beneficiaryId])).find((b) => b.lot_id === r.id) : undefined
    if (q.type === 'edit' && !site) return 'The site to correct is not in this lot.'
    const now = rec<Row>(site) || {}
    const fieldChanges: Row = {}
    for (const f of CORRECTION_FIELDS as string[]) {
      if (!q.fieldChanges?.[f]) continue
      const oldValue = String(now[f] ?? '').trim()
      const newValue = String(q.fieldChanges[f].newValue ?? '').trim()
      if (oldValue !== newValue) fieldChanges[f] = { oldValue, newValue }
    }
    if (!Object.keys(fieldChanges).length) return 'The correction request changes nothing.'
    added.push({
      id: String(q.id), type: q.type, ...(site ? { beneficiaryId: site.id } : {}), fieldChanges, reason: String(q.reason).trim(), status: 'Pending',
      beneficiaryLabel: site ? `${site.name} (${site.app_no})` : `${fieldChanges.name?.newValue || 'New site'} (${fieldChanges.appNo?.newValue || 'no application no.'})`,
      requestedBy: actor.name, requestedById: actor.id, requestedAt: new Date().toISOString(),
    })
  }
  r.correction_requests = [...added, ...known]
  return null
}

/** A locked list takes no new sites, loses none, and keeps its official details (Sec-1 cl. 2.4). Administrators included. */
export async function lockedListError(rows: Row[], stored: Map<string, Row>): Promise<string | null> {
  try {
    const lots = await byIds('lots', rows.flatMap((r) => [r.lot_id, stored.get(String(r.id))?.lot_id]))
    const locked = new Map(lots.filter((l) => l.list_locked).map((l) => [String(l.id), String(l.lot_no)]))
    for (const r of rows) {
      const before = stored.get(String(r.id))
      const label = `${r.name || 'Site'} (${r.app_no || r.id})`
      if (!before) {
        if (locked.has(String(r.lot_id))) return `The list of lot ${locked.get(String(r.lot_id))} is locked, so ${label} cannot be added. Use "Request addition"; it needs approval.`
        continue
      }
      const moved = String(r.lot_id) !== String(before.lot_id)
      const lotNo = locked.get(String(before.lot_id)) || (moved ? locked.get(String(r.lot_id)) : undefined)
      if (!lotNo) continue
      const changed = [...lockedFieldChanges(rec<Beneficiary>(before)!, rec<Beneficiary>(r)!), ...(moved ? ['lot'] : [])]
      if (changed.length) return `The list of lot ${lotNo} is locked, so ${changed.join(', ')} of ${label} cannot be changed. Use "Request correction"; it needs approval. If you did not change it, refresh the page.`
    }
    return null
  } catch (e) {
    if (e instanceof Refused) return e.message
    throw e
  }
}

async function checkRow(collection: string, r: Row, before: Row | undefined, reason: string, actor: Actor, once: Once): Promise<string | null> {
  if (collection === 'dockets') return checkDocket(r, before, once)
  if (collection === 'ipBills') return checkIpBill(r, before, actor)

  if (collection === 'contracts') {
    const area = await checkAreas(r, before, [['circle', 'Circle', 'circles'], ['division', 'Division', 'divisions']], once)
    if (area) return area
    const bad = firstError(contractErrors(rec<any>(r)!, rec<any>(before)))
    if (bad) return bad
    if (before && r.loa_date && r.loa_date !== before.loa_date) {
      const lots = await read(dbSelect<Row[]>('lots', { query: `contract_id=eq.${encodeURIComponent(String(r.id))}` }))
      const early = lots.find((l) => l.allotment_date && l.allotment_date < r.loa_date)
      if (early) return `LOA issue date cannot be after the allotment date of lot ${early.lot_no} (${fmtDate(early.allotment_date)}).`
    }
    const live = withLiveStatuses(rec<Contract>(r)!)
    const put = (column: string, value: unknown) => {
      if (column in r) r[column] = value
    }
    put('loa_acceptance_status', live.loaAcceptanceStatus)
    put('agreement_status', live.agreementStatus)
    put('gtp_status', live.gtpStatus)
    put('drawing_status', live.drawingStatus)
    put('inspection_status', live.inspectionStatus)
    put('insurance_status', live.insuranceStatus)
    put('insurance_policies', live.insurancePolicies)
    put('bank_guarantees', live.bankGuarantees)
    return null
  }

  if (collection === 'lots') {
    if (before?.list_locked) {
      if (!r.list_locked) return `The list of lot ${before.lot_no} is locked and cannot be unlocked. Use a correction request for each change.`
      r.locked_at = before.locked_at
    }
    const request = await checkCorrections(r, before, actor)
    if (request) return request
    const newDistrict = !before || r.district !== before.district
    const datesChanged = !before || r.allotment_date !== before.allotment_date || r.contract_id !== before.contract_id
    const locking = Boolean(r.list_locked) && !before?.list_locked
    const contract = datesChanged || locking ? (await byIds('contracts', [r.contract_id]))[0] : undefined
    const districts = newDistrict ? (await loadSettings()).districts : []
    const bad = firstError(lotErrors(rec<any>(r)!, rec<any>(before), rec<any>(contract), districts))
    if (bad) return bad
    if (newDistrict) r.district = masterDistrict(r.district, districts)
    const area = await checkAreas(r, before, [['circle', 'Circle', 'circles'], ['division', 'Division', 'divisions']], once)
    if (area) return area
    if (locking) {
      const [lots, bens] = await Promise.all([
        r.contract_id ? read(dbSelect<Row[]>('lots', { query: `contract_id=eq.${encodeURIComponent(String(r.contract_id))}` })) : Promise.resolve([]),
        read(dbSelectAll('beneficiaries')),
      ])
      const warnings = lotLockWarnings(rec<any>(r)!, lots.map((l) => rec<any>(l)!), bens.map((b) => rec<any>(b)!), rec<any>(contract))
      if (warnings.length) {
        if (!reason) return `${warnings.join(' ')} Confirm and give a reason to lock the list.`
        addReason(r, `Locked after warning: ${warnings.join(' ')} Reason: ${reason}`)
      }
    }
    return null
  }

  if (collection === 'warehouses') {
    if (r.challan_code && r.challan_code !== before?.challan_code) {
      const bad = challanCodeError(r.challan_code)
      if (bad) return bad
      const others = await read(dbSelect<Row[]>('warehouses', { query: `challan_code=eq.${encodeURIComponent(r.challan_code)}` }))
      if (others.some((w) => w.id !== r.id)) return `Challan code ${r.challan_code} is already used by ${others[0].name}.`
    }
    if (r.district && r.district !== before?.district) {
      const { districts } = await loadSettings()
      const bad = districtError(r.district, districts)
      if (bad) return bad
      r.district = masterDistrict(r.district, districts)
    }
    return null
  }

  if (collection === 'beneficiaries') {
    const label = `${r.name || 'Site'} (${r.app_no || r.id})`
    const started = before ? null : newSiteError(rec<Beneficiary>(r)!)
    if (started) return `${label}: ${started}.`
    if (!before || String(r.mobile || '') !== String(before.mobile || '')) {
      const bad = mobileError(String(r.mobile || ''))
      if (bad) return `${label}: ${bad}`
    }
    const bad = firstError(surveyErrors(r.survey, before?.survey))
    if (bad) return `${label}: ${bad}`
    // The division of an old lot may be missing in the master; its sites may still carry it
    const ownLot = r.division && r.division !== before?.division ? (await once(`lot:${r.lot_id}`, () => byIds('lots', [r.lot_id])))[0] : undefined
    const area = await checkAreas(r, before, [['division', 'Division', 'divisions'], ['sub_division', 'Sub-division', 'subDivisions'], ['block', 'Block', 'blocks']], once, { division: ownLot?.division })
    if (area) return `${label}: ${area}`
    // Same district as the lot, so it is saved with the same spelling
    if (r.lot_id && (!before || r.district !== before.district)) {
      const lot = (await byIds('lots', [r.lot_id]))[0]
      if (lot && sameDistrict(r.district, lot.district)) r.district = String(lot.district).trim()
    }
    const step = await checkSteps(r, before, actor, once)
    return step && `${label}: ${step}`
  }

  if (collection === 'dispatches') {
    if (r.vehicle_no && r.vehicle_no !== before?.vehicle_no) {
      const bad = vehicleNoError(r.vehicle_no)
      if (bad) return bad
      r.vehicle_no = normalVehicleNo(r.vehicle_no)
    }
    // The database issues the challan number; one typed in the browser is ignored
    r.challan_no = before?.challan_no || ''
    if (r.status === 'Received' && before?.status !== 'Received') {
      if (before?.status !== 'Dispatched') return 'Only a dispatched vehicle can be marked received.'
      r.beneficiary_ids = before.beneficiary_ids || []
      const sites = await byIds('beneficiaries', r.beneficiary_ids)
      const open = sites.filter((s) => typeof s.received?.at !== 'string') // an empty text also has an .at
      if (!sites.length || open.length) {
        return `Dispatch ${r.dispatch_no} is not fully received: ${sites.length - open.length} of ${sites.length} sites acknowledged${open.length ? ` (pending: ${open.slice(0, 5).map((s) => s.app_no).join(', ')})` : ''}.`
      }
    }
    if (!before && r.status !== 'Planned') return 'A new dispatch plan starts as Planned and must be approved.'
    const next: Record<string, string> = { Planned: 'Approved', Approved: 'Dispatched', Dispatched: 'Received' }
    if (before && r.status !== before.status && next[before.status] !== r.status) return `Dispatch ${before.dispatch_no} is ${before.status}. It cannot be changed to ${r.status}. Refresh the page.`
    const approving = r.status === 'Approved' && before?.status !== 'Approved'
    // Whoever plans a vehicle cannot approve it, and an approved plan stays as it was approved
    if (approving) {
      if (!('maker_ids' in before!)) return NEEDS_MIGRATION_3
      const own = ownRecordError(before!.maker_ids, actor.id, 'dispatch plan')
      if (own) return own
      keepStored(r, before!)
      Object.assign(r, { status: 'Approved', approved_by: actor.name, approved_at: new Date().toISOString() })
    } else {
      const edited = !before || ['dispatch_no', 'lot_id', 'ip_id', 'warehouse_id', 'cluster', 'route', 'beneficiary_ids', 'planned_date'].some((k) => !same(r[k], before[k]))
      if (before && before.status !== 'Planned' && edited) return `Dispatch ${before.dispatch_no} is ${before.status}, so its plan can no longer be changed.`
      if (edited) r.maker_ids = withActor(makersOf(before), actor)
      else if ('maker_ids' in before!) r.maker_ids = before!.maker_ids
      else delete r.maker_ids
      r.approved_by = before?.approved_by || ''
      r.approved_at = before?.approved_at || null
    }
    const leaving = r.status === 'Dispatched' && before?.status !== 'Dispatched'
    if (approving || leaving) {
      if (leaving && before?.status !== 'Approved') return 'Only an approved dispatch plan can be dispatched.'
      if (leaving && vehicleNoError(r.vehicle_no)) return vehicleNoError(r.vehicle_no)
      const bad = await dispatchGate(r, once)
      if (bad) return bad
    }
    if (!r.challan_no && (r.status === 'Approved' || leaving)) {
      const no = await dbRpc<string>('next_challan_no', { p_warehouse_id: r.warehouse_id })
      if (no.error || typeof no.data !== 'string') {
        return /not find|does not exist|schema cache/i.test(no.error || '') ? NEEDS_MIGRATION : no.error || 'No challan number could be issued.'
      }
      r.challan_no = no.data
    }
    return null
  }

  if (collection === 'workOrders') {
    const [lot, settings] = await Promise.all([byIds('lots', [r.lot_id]), loadSettings()])
    const warning = workOrderDueWarning(rec<any>(r)!, rec<any>(before), rec<any>(lot[0]), settings)
    if (warning) {
      if (!reason) return `${warning} Confirm and give a reason to save this work order.`
      addReason(r, `${warning} Reason: ${reason}`)
    }
    return null
  }

  if (collection === 'purchaseOrders') {
    const bad = firstError(purchaseErrors(rec<any>(r)!, rec<any>(before)))
    if (bad) return bad
    if (r.inspection?.date) {
      // The called date is kept beside the actual one and changes only with a new call
      const was = before?.inspection
      const call = r.inspection.result && was ? { calledAt: was.calledAt, calledDate: was.calledDate || (was.result ? '' : calledInspectionDate(was)) } : { calledDate: r.inspection.date }
      r.inspection = { ...r.inspection, ...call }
    }
    if (r.status === 'Requested') {
      if (before) r.po_no = before.po_no
      else {
        // The serial comes from a database sequence, which hands out each value once: a number is not
        // reused after the request becomes a PO or is deleted, or when two people save together.
        const no = await dbRpc<string>('next_purchase_orders_serial', {})
        const serial = String(no.data || '')
        if (no.error || !/^PO-\d{4}-\d+$/.test(serial)) return `No request number could be issued: ${no.error || 'the database did not answer'}.`
        r.serial_no = serial
        r.po_no = serial.replace(/^PO-/, 'PR-')
      }
    }
    return null
  }

  if (collection === 'stockMoves') {
    if (!before) {
      const bad = stockDateError(r.date, r.ref_type === 'GRN' ? 'GRN date' : 'Date')
      if (bad) return bad
    }
    if (r.ref_type === 'Dispatch' && !before) return dispatchReady(r.ref_id, once)
    // The GRN form posts stock before the purchase order, so the inspection is checked here as well
    if (r.ref_type === 'GRN' && !before) {
      const po = (await byIds('purchase_orders', [r.ref_id]))[0]
      return po ? grnDateError(po.inspection, r.date) : 'The purchase order of this goods receipt was not found.'
    }
    return null
  }

  if (collection === 'ips') return partnerRateError({ ratePerKw: Number(r.rate_per_kw) })

  if (collection === 'items') {
    const bad = itemUnitError(r.unit)
    if (bad) return `${r.code}: ${bad}`
    r.unit = String(r.unit).trim()
    return null
  }
  return null
}
