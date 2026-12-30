// Server-only: the activity log. The server writes it itself after every save, from what really changed
// in the database, so no change is missed and no entry can be made up in the browser (N-26).

import type { AuthenticatedUser } from './auth'
import { same } from './access'
import { dbInsert } from './supabase'
import { fromDatabaseRecord } from './transforms'
import { fmtDate } from '@/lib/ula/workflow-core'
import { indiaDay } from '@/lib/ula/rules'

type Row = Record<string, any>
export interface LogEntry {
  entity: string
  entityId: string
  action: string
}

/** entity, id of the record it is shown under, and the words for this record */
const SUBJECTS: Record<string, { entity: string; id?: (r: Row) => unknown; name: (r: Row) => string }> = {
  contracts: { entity: 'Contract', name: (r) => `Contract ${r.package_code || r.contract_name || r.serial_no || ''}` },
  lots: { entity: 'Lot', name: (r) => `Lot ${r.lot_no}` },
  beneficiaries: { entity: 'Beneficiary', name: (r) => `Beneficiary ${r.app_no}` },
  workOrders: { entity: 'WorkOrder', name: (r) => `Work order ${r.wo_no}` },
  dispatches: { entity: 'Dispatch', name: (r) => `Dispatch ${r.dispatch_no}` },
  purchaseOrders: { entity: 'PurchaseOrder', name: (r) => `Purchase order ${r.po_no}` },
  dockets: { entity: 'Docket', name: (r) => `Docket ${r.invoice_no || ''}` },
  payments: { entity: 'Payment', name: () => 'Payment file' },
  ipBills: { entity: 'IP Bill', name: (r) => `IP bill ${r.bill_no}` },
  ips: { entity: 'IP', name: (r) => `Installation partner ${r.name}` },
  warehouses: { entity: 'Warehouse', name: (r) => `Godown ${r.name}` },
  items: { entity: 'Settings', id: (r) => r.code, name: (r) => `Item ${r.code}` },
  bomTemplates: { entity: 'Settings', name: (r) => `BOM template ${r.kw} kW` },
  cmcVisits: { entity: 'Beneficiary', id: (r) => r.beneficiary_id, name: (r) => `CMC Q${r.quarter} visit` },
  tickets: { entity: 'Beneficiary', id: (r) => r.beneficiary_id, name: (r) => `Complaint ${r.ticket_no}` },
  cmcBills: { entity: 'Lot', id: (r) => r.lot_id, name: (r) => `CMC bill Q${r.quarter}` },
  monitoring: { entity: 'Beneficiary', name: () => 'Monitoring data' },
  handovers: { entity: 'Beneficiary', name: () => 'Warranty handover' },
  settings: { entity: 'Settings', id: () => 'settings', name: () => 'General settings' },
}

const SKIP = new Set(['id', 'created_at', 'updated_at', 'updatedAt', 'serial_no', 'maker_ids', 'byIds', 'byId', 'approvedById', 'jirById', 'commissionedById', 'site_values', 'capturedVia', 'url'])
/** Only the field is named: these values are hidden from some people who may read the log. */
const PRIVATE = /rate|value|amount|gross|bank|ifsc|gst|pdc|mobile|password|limit/i
const SHORT = new Set(['gtp', 'pbg', 'bg', 'loa', 'pr', 'cuf', 'ip', 'jir', 'dcr', 'kw', 'po', 'grn', 'sim', 'qc', 'cspdcl', 'ae', 'gst', 'ifsc', 'pdc', 'wo', 'sla', 'cmc'])

const words = (key: string) => {
  const list = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[_\s]+/).map((w) => (SHORT.has(w.toLowerCase()) ? w.toUpperCase() : w.toLowerCase()))
  return list.join(' ')
}
const isFile = (v: unknown): v is Row => Boolean(v && typeof v === 'object' && 'id' in (v as Row) && 'name' in (v as Row) && 'size' in (v as Row))
const blank = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)
const show = (v: unknown) => (blank(v) ? 'blank' : typeof v === 'boolean' ? (v ? 'yes' : 'no') : /^\d{4}-\d\d-\d\d/.test(String(v)) ? fmtDate(indiaDay(String(v))) : String(v))

/** What changed between two versions of a record, in words. */
export function differences(after: Row, before: Row, nested = false): string[] {
  const out: string[] = []
  for (const key of Object.keys(after)) {
    const [now, was] = [after[key], before[key]]
    if (SKIP.has(key) || same(now, was)) continue
    const label = words(key)
    if (isFile(now) || isFile(was)) out.push(`${label} ${!isFile(was) ? 'attached' : !isFile(now) ? 'removed' : 'replaced'}`)
    else if (Array.isArray(now) || Array.isArray(was)) {
      const [n, m] = [was?.length || 0, now?.length || 0]
      out.push(n === m ? `${label} changed` : `${label} ${n} → ${m}`)
    } else if (now && typeof now === 'object') {
      const inner = nested ? [] : differences(now, was && typeof was === 'object' ? was : {}, true)
      out.push(inner.length ? `${label}: ${inner.join(', ')}` : `${label} changed`)
    } else if (PRIVATE.test(key) || /_id$|Id$/.test(key) || String(now ?? '').length > 80 || String(was ?? '').length > 80) out.push(`${label} changed`)
    else out.push(blank(was) ? `${label} ${show(now)}` : `${label} ${show(was)} → ${show(now)}`)
  }
  return out
}

/** Log entries of one save: `rows` as the database returned them, `stored` as they were before. */
export function changeEntries(collection: string, rows: Row[], stored: Map<string, Row>): LogEntry[] {
  if (collection === 'stockMoves') {
    // One entry for each receipt, dispatch or manual entry, however many materials it holds
    const groups = new Map<string, Row[]>()
    for (const r of rows) {
      const key = r.ref_type === 'Opening' || r.ref_type === 'Adjustment' ? String(r.id) : `${r.ref_type} ${r.ref_id}`
      groups.set(key, [...(groups.get(key) || []), r])
    }
    return [...groups].map(([, list]) => ({
      entity: 'Stock',
      entityId: String(list[0].ref_type === 'Opening' || list[0].ref_type === 'Adjustment' ? list[0].id : list[0].ref_id),
      action: `${list[0].ref_type}: ${list.map((r) => `${r.item_code} ${Number(r.qty) > 0 ? '+' : ''}${Number(r.qty)}`).join(', ')}${list[0].remarks ? ` (${list[0].remarks})` : ''}`,
    }))
  }
  const subject = SUBJECTS[collection]
  if (!subject) return []
  const idOf = (r: Row) => String((subject.id ? subject.id(r) : r.id) || r.id || '')
  const out: LogEntry[] = []
  const added = rows.filter((r) => !stored.has(String(collection === 'items' ? r.code : r.id)))
  if (collection === 'beneficiaries' && added.length > 1) {
    const lots = new Map<string, number>()
    for (const r of added) lots.set(String(r.lot_id), (lots.get(String(r.lot_id)) || 0) + 1)
    for (const [lot, n] of lots) out.push({ entity: 'Lot', entityId: lot, action: `${n} beneficiaries imported` })
  } else {
    for (const r of added) out.push({ entity: subject.entity, entityId: idOf(r), action: `${subject.name(r)} added${r.status ? ` (${r.status})` : ''}` })
  }
  for (const r of rows) {
    const before = stored.get(String(collection === 'items' ? r.code : r.id))
    const changes = before ? differences(r, before) : []
    if (changes.length) out.push({ entity: subject.entity, entityId: idOf(r), action: `${subject.name(r)}: ${changes.join('; ')}` })
  }
  return out
}

export const removedEntries = (collection: string, rows: Row[]): LogEntry[] => {
  const subject = SUBJECTS[collection]
  return subject ? rows.map((r) => ({ entity: subject.entity, entityId: String((subject.id ? subject.id(r) : r.id) || r.id || ''), action: `${subject.name(r)} deleted` })) : []
}

/** Writes the entries under the signed-in name. The change itself is already saved, so a failure is only reported. */
export async function writeLog(user: Pick<AuthenticatedUser, 'name'>, entries: LogEntry[]): Promise<Row[]> {
  if (!entries.length) return []
  const at = new Date().toISOString()
  const res = await dbInsert<Row[]>('activity_logs', entries.map((e) => ({
    id: `ACT-${crypto.randomUUID()}`,
    at,
    by_user: user.name,
    entity: e.entity,
    entity_id: e.entityId,
    action: e.action.length > 1000 ? `${e.action.slice(0, 997)}…` : e.action,
  })))
  if (res.error) console.error('Activity log write failed:', res.error)
  return (res.data || []).map((r) => fromDatabaseRecord<Row>(r))
}
