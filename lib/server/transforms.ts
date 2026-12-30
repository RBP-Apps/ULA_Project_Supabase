// Shared mapping & normalization between frontend camelCase objects and Supabase snake_case columns.

export const TABLE_MAP: Record<string, string> = {
  lots: 'lots',
  beneficiaries: 'beneficiaries',
  workOrders: 'work_orders',
  ips: 'installation_partners',
  warehouses: 'warehouses',
  items: 'item_masters',
  bomTemplates: 'bom_templates',
  purchaseOrders: 'purchase_orders',
  stockMoves: 'stock_moves',
  stockTransfers: 'stock_transfers',
  stockReturns: 'stock_returns',
  stockCounts: 'stock_counts',
  stockMinLevels: 'stock_min_levels',
  dispatches: 'dispatches',
  dockets: 'dockets',
  payments: 'payment_follow_ups',
  ipBills: 'ip_bills',
  cmcVisits: 'cmc_visits',
  tickets: 'complaint_tickets',
  cmcBills: 'cmc_bills',
  monitoring: 'monitoring_records',
  handovers: 'handover_records',
  roles: 'role_assignments',
  activity: 'activity_logs',
  contracts: 'contracts',
  settings: 'app_settings',
}

export const ALLOWED_COLLECTIONS = new Set(Object.keys(TABLE_MAP))

export function camelToSnake(str: string): string {
  if (str === 'by') return 'by_user'
  if (str === 'rate1kw') return 'rate_1kw'
  if (str === 'rate2kw') return 'rate_2kw'
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
}

export function snakeToCamel(str: string): string {
  if (str === 'by_user') return 'by'
  if (str === 'rate_1kw') return 'rate1kw'
  if (str === 'rate_2kw') return 'rate2kw'
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
}

/** Old records hold public storage links. They are served through /api/files, which needs a sign-in. */
const PUBLIC_FILE = /https?:\/\/[^"\s]+?\/storage\/v1\/object\/public\/ula-files\/([^"?\s]+)(\?[^"\s]*)?/g
export function withPrivateFileLinks<T>(value: T): T {
  if (!value || (typeof value !== 'object' && typeof value !== 'string')) return value
  const text = JSON.stringify(value)
  if (!text.includes('/object/public/ula-files/')) return value
  return JSON.parse(text.replace(PUBLIC_FILE, (_, path) => `/api/files?path=${encodeURIComponent(decodeURIComponent(path))}`))
}

function sanitizeValue(key: string, val: unknown): unknown {
  if (typeof val === 'string' && val.trim() === '') {
    if (
      key.toLowerCase().endsWith('date') ||
      key.toLowerCase().endsWith('at') ||
      key.toLowerCase().endsWith('_id') ||
      key === 'sim_expiry' ||
      key === 'warranty_deed_date'
    ) {
      return null
    }
  }
  return val
}

export function toDatabaseRecord<T extends Record<string, any>>(obj: T): Record<string, any> {
  const result: Record<string, any> = {}
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue
    const snakeKey = camelToSnake(key)
    result[snakeKey] = sanitizeValue(snakeKey, val)
  }
  return result
}

export function fromDatabaseRecord<T>(record: Record<string, any>): T {
  const result: Record<string, any> = {}
  for (const [key, val] of Object.entries(withPrivateFileLinks(record))) {
    const camelKey = snakeToCamel(key)
    // A text also has an `.at`, so a site without a receipt must not carry an empty text here
    if (camelKey === 'received' && !val) continue
    result[camelKey] = val === null ? '' : val
  }
  return result as T
}
