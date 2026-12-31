// Server-only: what each role may read and write. Pages come from ROLE_PAGES in lib/permissions.
// The browser only hides what is refused here.

import { STOCK_ENTRY_ROLES, isAdminTitle } from '@/lib/permissions'
import type { AuthenticatedUser } from './auth'

type Row = Record<string, any>

const IP = 'IP (Installation Partner)'
const GODOWN = 'Godown Incharge'

/** Columns a role may change on an existing record. '*' = whole record, including new ones. */
const ROLE_WRITES: Record<string, Record<string, '*' | string[]>> = {
  'Project Coordinator': {
    contracts: '*',
    lots: '*',
    workOrders: '*',
    beneficiaries: '*',
  },
  'Survey team / IP surveyor': {
    beneficiaries: ['survey'],
    lots: ['feasibility_report_date', 'feasibility_report_ref'],
  },
  Engineering: { beneficiaries: ['design'] },
  'Purchase / Stores': {
    purchaseOrders: '*',
    stockMoves: '*',
    lots: ['material_ready_at', 'material_ready_partial'],
  },
  'Dispatch team': {
    dispatches: '*',
    stockMoves: '*',
    beneficiaries: ['module_make', 'module_wp', 'almm_model', 'module_serials', 'inverter_make', 'inverter_serial', 'dispatch_id', 'dispatched_at', 'received'],
  },
  [GODOWN]: {
    dispatches: ['vehicle_no', 'driver_mobile', 'challan_no', 'invoice_no', 'eway_bill_no', 'status', 'dispatched_at', 'received_at'],
    stockMoves: '*',
    beneficiaries: ['module_make', 'module_wp', 'almm_model', 'module_serials', 'inverter_make', 'inverter_serial', 'dispatched_at', 'received'],
  },
  [IP]: {
    workOrders: ['status', 'accepted_at', 'remarks'],
    dispatches: ['status', 'received_at'],
    beneficiaries: ['survey', 'received', 'installation', 'qc', 'work_order_id', 'ip_id'],
  },
  'QC team': { beneficiaries: ['qc', 'installation'] },
  'Portal / Sync team': { beneficiaries: ['portal'] },
  'Liaison team (district)': { beneficiaries: ['commissioning', 'survey'], payments: ['movements', 'queries'] },
  'Billing / Accounts': { dockets: '*', payments: '*', ipBills: '*' },
  'O&M team': { cmcVisits: '*', tickets: '*', cmcBills: '*', monitoring: '*', handovers: '*' },
  'HO (Head Office)': {},
}

export const isDirector = (u: AuthenticatedUser) => isAdminTitle(u.role) || u.ulaRole === 'Director / Management'

export function writableColumns(user: AuthenticatedUser, collection: string): '*' | string[] | null {
  if (user.isAdmin) return '*'
  return ROLE_WRITES[user.ulaRole || '']?.[collection] ?? null
}

/** Equal after ignoring blanks, key order and date formats. */
export const same = (a: unknown, b: unknown) => {
  const norm = (v: unknown): unknown => {
    if (v === undefined || v === null || v === '') return null
    if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)) return new Date(v).getTime()
    if (Array.isArray(v)) return v.map(norm)
    if (typeof v === 'object') return Object.fromEntries(Object.entries(v as Row).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, norm(x)]).filter(([, x]) => x !== null))
    return v
  }
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b))
}

const denied = (error: string) => ({ error, row: null })

/**
 * Check one incoming record (database columns) against the stored one and return the row to save.
 * Columns outside the role are taken from the database, so an old browser copy cannot undo another
 * team's work. A change that contains nothing the role may do is refused.
 */
export function authoriseWrite(user: AuthenticatedUser, collection: string, incoming: Row, current: Row | undefined): { error: string | null; row: Row | null } {
  const columns = writableColumns(user, collection)
  if (!columns) return denied(`Permission denied: ${user.ulaRole || 'your account'} cannot modify ${collection}.`)

  // Decisions reserved for the Director or Project Head (PDF: Roles; test report point 8)
  if (collection === 'contracts' && !isDirector(user)) {
    const before = current || { rate_1kw: undefined, rate_2kw: undefined }
    for (const c of ['rate_1kw', 'rate_2kw']) {
      if (current && c in incoming && !same(incoming[c], before[c])) return denied('Permission denied: only the Director can change approved rates.')
    }
  }
  if (collection === 'payments' && !isDirector(user) && 'write_off' in incoming && !same(incoming.write_off, current?.write_off)) {
    return denied('Permission denied: only the Director can approve a write-off.')
  }
  if (collection === 'ips' && !isDirector(user) && !current) return denied('Permission denied: only the Director can onboard an Installation Partner.')
  if (collection === 'dispatches' && !user.isAdmin && incoming.status === 'Approved' && current?.status !== 'Approved') {
    return denied('Permission denied: only the Project Head can approve a dispatch plan.')
  }
  // Transfers, returns and counts are posted by /api/stock together with their own record
  if (collection === 'stockMoves' && !['Opening', 'GRN', 'Dispatch', 'Adjustment'].includes(String(incoming.ref_type))) {
    return denied(`A "${incoming.ref_type}" stock entry cannot be entered directly.`)
  }
  if (user.isAdmin) return { error: null, row: incoming }

  if (collection === 'stockMoves') {
    if (!(STOCK_ENTRY_ROLES[user.ulaRole || ''] || []).includes(String(incoming.ref_type))) {
      return denied(`Permission denied: ${user.ulaRole} cannot enter a "${incoming.ref_type}" stock movement.`)
    }
    if (incoming.ref_type === 'Dispatch' ? !(Number(incoming.qty) < 0) : !(Number(incoming.qty) > 0)) return denied('The stock quantity is not valid for this movement type.')
    if (current && !(same(current.ref_id, incoming.ref_id) && current.item_code === incoming.item_code && current.ref_type === incoming.ref_type)) {
      return denied('This stock entry id is already used by another entry.')
    }
  }

  // Own records only
  if (user.ulaRole === GODOWN) {
    if (!user.warehouseId) return denied('Permission denied: this login is not linked to a godown.')
    const wh = collection === 'beneficiaries' ? null : (current || incoming).warehouse_id
    if (wh !== null && wh !== user.warehouseId) return denied('Permission denied: this record belongs to another godown.')
  }
  if (user.ulaRole === IP && (!user.ipId || (current && current.ip_id !== user.ipId))) {
    return denied('Permission denied: this record belongs to another Installation Partner.')
  }

  if (columns === '*') return { error: null, row: incoming }
  if (!current) return denied(`Permission denied: ${user.ulaRole} cannot add ${collection}.`)

  // Whoever fills the survey may complete a name, address or kW that the portal list left blank (point 13)
  const fillsBlank = (k: string) => collection === 'beneficiaries' && columns.includes('survey') && ['name', 'address', 'sanctioned_kw'].includes(k) && !Number(current[k]) && !String(current[k] || '').trim().replace(/^0(\.0+)?$/, '')

  const row: Row = { ...current }
  let allowed = 0
  let refused = 0
  for (const [k, v] of Object.entries(incoming)) {
    if (k === 'id' || k === 'created_at' || k === 'updated_at' || same(v, current[k])) continue
    if (columns.includes(k) || fillsBlank(k)) {
      row[k] = v
      allowed++
    } else refused++
  }
  if (refused && !allowed) return denied(`Permission denied: ${user.ulaRole} cannot change these details.`)

  if (user.ulaRole === IP) {
    if (collection === 'beneficiaries') {
      // An IP may hand a site back (declined work order) but never move it to somebody else
      if ((row.ip_id && row.ip_id !== user.ipId) || (row.work_order_id && row.work_order_id !== current.work_order_id)) return denied('Permission denied: a site cannot be reassigned by the Installation Partner.')
      if (!same(row.qc, current.qc) && !(row.qc?.status === 'Pending' && same(row.qc?.history, current.qc?.history))) return denied('Permission denied: only the QC team can record a QC result.')
      if (!same(row.survey, current.survey) && !['Pending', 'Returned', 'Submitted'].includes(row.survey?.status)) return denied('Permission denied: the survey must be accepted by the reviewing team.')
      if (row.installation?.status !== 'Submitted' && current.qc?.status === 'Passed') return denied('This site has passed QC and can no longer be changed.')
    }
    if (collection === 'dispatches' && row.status !== current.status && row.status !== 'Received') return denied('Permission denied: the Installation Partner can only acknowledge receipt.')
    if (collection === 'workOrders' && row.status !== current.status && !['Accepted', 'Declined'].includes(row.status)) return denied('Permission denied: the Installation Partner can only accept or decline a work order.')
  }
  if (user.ulaRole === 'QC team' && collection === 'beneficiaries' && !same(row.installation, current.installation)) {
    const { status: s1, ...rest1 } = row.installation || {}
    const { status: s2, ...rest2 } = current.installation || {}
    if (!same(rest1, rest2) || (s1 !== s2 && row.qc?.status !== 'Rejected')) return denied('Permission denied: QC cannot change installation details.')
  }
  return { error: null, row }
}

// ---------------- reading ----------------

/** Needed only on their own pages: everyone else receives nothing. */
const PAGE_ONLY = new Set(['roles', 'activity', 'payments', 'dockets', 'ipBills', 'cmcBills', 'stockMoves', 'stockTransfers', 'stockReturns', 'stockCounts', 'stockMinLevels'])
const PARTNER_READS = new Set(['lots', 'beneficiaries', 'workOrders', 'dispatches', 'ipBills', 'ips', 'items', 'bomTemplates', 'warehouses', 'roles'])

const PARTNER_PRIVATE = ['rate1kw', 'rate2kw', 'agreementFile', 'pdcDetails', 'gstNo', 'bankName', 'bankAccount', 'ifsc']

const strip = (row: Row, keys: string[]): Row => {
  const out = { ...row }
  keys.forEach((k) => delete out[k])
  return out
}

/** Reduce a full collection (camelCase records) to what this user may see. `all` gives related rows. */
export function scopeForUser(user: AuthenticatedUser, collection: string, records: Row[], canRead: (c: string) => boolean, all: Record<string, Row[]> = {}): Row[] {
  if (user.isAdmin) return records
  if (!user.ulaRole) return []
  // What a material costs is shown only to those who may see purchase rates
  if (collection === 'items' && !canRead('purchaseOrders')) records = records.map((r) => strip(r, ['unitValue']))
  if (collection === 'roles') return canRead('roles') ? records : records.filter((r) => r.id === user.email)

  // Commercial and bank details of a partner: the Director, Billing and the partner itself
  if (collection === 'ips' && user.ulaRole !== IP && user.ulaRole !== 'Billing / Accounts') records = records.map((r) => strip(r, PARTNER_PRIVATE))

  if (user.ulaRole === IP) {
    if (!user.ipId || !PARTNER_READS.has(collection)) return []
    if (collection === 'ips') return records.filter((r) => r.id === user.ipId)
    if (collection === 'lots') {
      const mine = new Set([...(all.beneficiaries || []), ...(all.workOrders || [])].filter((r) => r.ipId === user.ipId).map((r) => r.lotId))
      return records.filter((r) => mine.has(r.id)).map((r) => strip(r, ['correctionRequests']))
    }
    if (['beneficiaries', 'workOrders', 'dispatches', 'ipBills'].includes(collection)) return records.filter((r) => r.ipId === user.ipId)
    return records
  }

  if (PAGE_ONLY.has(collection) && !canRead(collection)) return []

  if (user.ulaRole === GODOWN) {
    const wh = user.warehouseId
    if (!wh) return []
    if (['stockMoves', 'dispatches', 'stockReturns', 'stockCounts', 'stockMinLevels'].includes(collection)) return records.filter((r) => r.warehouseId === wh)
    if (collection === 'stockTransfers') return records.filter((r) => r.fromWarehouseId === wh || r.toWarehouseId === wh)
    if (collection === 'beneficiaries') {
      const mine = new Set((all.dispatches || []).filter((d) => d.warehouseId === wh).flatMap((d) => d.beneficiaryIds || []))
      return records.filter((r) => mine.has(r.id))
    }
  }

  // Other teams need these records for gates and labels, but not the commercial figures
  if (collection === 'contracts' && !canRead('contracts') && user.ulaRole !== 'Billing / Accounts') {
    return records.map((r) => strip(r, ['contractValue', 'pbgAmount', 'rate1kw', 'rate2kw', 'loaDocument', 'pbgDocument', 'agreementDocument', 'insuranceDocument']))
  }
  if (collection === 'purchaseOrders' && !canRead('purchaseOrders')) {
    return records.map((r) => ({ ...r, vendor: '', lines: (r.lines || []).map((l: Row) => ({ ...l, rate: 0 })) }))
  }
  return records
}
