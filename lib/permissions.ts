// Centralized Page-Level and Tab-Level Permission Registry & Helpers.
// Pure TypeScript — safe to import from both Client Components and Server API routes.
//
// Encoding inside existing `allowed_pages: string[]` JSONB column (zero DB migration required):
//   - "/survey"                  -> full page access (all tabs inside /survey)
//   - "/survey::To survey"       -> granular tab access (only specified tab(s) inside /survey)
//   - ["*"]                     -> every page of the user's role
//   - empty / undefined         -> only the always-allowed pages

export const TAB_SEP = '::'

/** Exact internal tabs for every tab-based page in the application. */
export const PAGE_TABS: Record<string, readonly string[]> = {
  '/survey': ['To survey', 'Awaiting review', 'CSPDCL review', 'Approved', 'Dropped', 'Lot feasibility reports'],
  '/design': ['To design', 'Awaiting approval', 'Approved'],
  '/material-purchase': ['Lot BOM', 'Purchase Orders', 'Stock', 'Transfers', 'IP Returns', 'Stock Count', 'Material Ready'],
  '/dispatch': ['Dispatch Plan', 'Dispatch', 'Receiving'],
  '/installation': ['To start', 'In progress', 'Rejected by QC', 'Submitted'],
  '/qc': ['Pending', 'Passed', 'Rejected', 'History'],
  '/portal-update': ['Pending', 'Uploaded'],
  '/jcr-status': ['Pending inspection', 'JIR complete', 'Delay evidence'],
  '/commissioning': ['Pending', 'Commissioned', 'Annex G timers'],
  '/invoicing': ['All lots', 'Ready to bill', 'Docket late', 'Submitted'],
  '/payment-tracker': ['Open files', 'Weekly follow-up', 'Closed'],
  '/ip-payment': ['Bills', 'Eligible sites'],
  '/cmc': ['Schedule', 'Visit log', 'Complaints', 'CMC billing', 'Handover'],
  '/reports': ['kW by stage', 'Lots at risk & LD', 'Completeness', 'CSPDCL delays', 'Receivables', 'IP performance', 'Activity log'],
  '/settings': ['General & SLA', 'Areas', 'Dropdown Management', 'Installation Partners', 'Warehouses', 'Items & BOM', 'Data & Backup'],
}

/** Always-accessible core routes so users can always land on a working screen. */
const ALWAYS_ALLOWED = new Set(['/dashboard', '/guidance'])

export function tabKey(pagePath: string, tabLabel: string): string {
  return `${pagePath}${TAB_SEP}${tabLabel}`
}

export function normalizeBasePath(pathname: string): string {
  if (!pathname) return '/'
  if (pathname === '/') return '/dashboard'
  // Match exact registered page prefix for nested dynamic routes (e.g. /lots/LOT-1 -> /lots)
  for (const base of Object.keys(PAGE_TABS)) {
    if (pathname === base || pathname.startsWith(`${base}/`)) return base
  }
  const parts = pathname.split('/').filter(Boolean)
  return parts.length ? `/${parts[0]}` : '/dashboard'
}

export function hasFullUnrestrictedAccess(allowedPages?: string[], isAdmin?: boolean): boolean {
  if (isAdmin) return true
  return Boolean(allowedPages?.includes('*'))
}

const STOCK_TABS = ['Stock', 'Transfers', 'IP Returns', 'Stock Count'].map((t) => `/material-purchase::${t}`)

/**
 * Pages each role may open (PDF: Roles, dashboards and escalation). A user's own page list can only
 * narrow this. The Director and Project Head open everything.
 * Godown Incharge and HO (Head Office) come from the client's test report of 25-12-2026.
 */
export const ROLE_PAGES: Record<string, string[]> = {
  'Project Coordinator': ['/dashboard', '/contract-compliance', '/lots', '/work-orders', '/survey', '/portal-update', '/reports', '/users-roles'],
  'Survey team / IP surveyor': ['/dashboard', '/survey', '/lots'],
  Engineering: ['/dashboard', '/design', '/lots', '/work-orders'],
  'Purchase / Stores': ['/dashboard', '/material-purchase', '/lots'],
  'Dispatch team': ['/dashboard', '/material-purchase::Material Ready', '/dispatch'],
  'Godown Incharge': ['/dashboard', ...STOCK_TABS, '/dispatch::Dispatch', '/dispatch::Receiving'],
  'HO (Head Office)': ['/dashboard', '/lots', '/material-purchase', '/dispatch', '/reports'],
  'IP (Installation Partner)': ['/dashboard', '/work-orders', '/survey::To survey', '/dispatch::Receiving', '/installation', '/ip-payment'],
  'QC team': ['/dashboard', '/installation', '/qc', '/work-orders'],
  'Portal / Sync team': ['/dashboard', '/portal-update'],
  'Liaison team (district)': ['/dashboard', '/survey::CSPDCL review', '/jcr-status', '/commissioning', '/payment-tracker::Open files'],
  'Billing / Accounts': ['/dashboard', '/invoicing', '/payment-tracker', '/ip-payment', '/reports'],
  'O&M team': ['/dashboard', '/cmc', '/system-info'],
}

/** Roles allowed to do each stock action, besides the Director and Project Head. Used by the screens and by /api/stock. */
export const STOCK_ACTION_ROLES: Record<string, string[]> = {
  transfer_send: ['HO (Head Office)', 'Purchase / Stores', 'Godown Incharge'],
  transfer_receive: ['Purchase / Stores', 'Godown Incharge'],
  return_post: ['Purchase / Stores', 'Godown Incharge'],
  count_submit: ['Purchase / Stores', 'Godown Incharge'],
  count_decide: [],
  min_level: ['HO (Head Office)', 'Purchase / Stores'],
}

/** Stock entries a role may add, edit and delete. The Director, Project Head and administrator may change every type. */
export const STOCK_ENTRY_ROLES: Record<string, string[]> = {
  'Purchase / Stores': ['Opening', 'GRN'],
  'Dispatch team': ['Dispatch'],
  'Godown Incharge': ['Dispatch'],
}

/** Entries typed in by hand. All others belong to a purchase, dispatch, transfer, return or count. */
export const isManualEntry = (refType: string) => refType === 'Opening' || refType === 'Adjustment'

/** Account titles with administrator rights. A longer job title that only contains "admin" or "director" has none. */
export const isAdminTitle = (title?: string) =>
  /^(((project|system|super) )?admin(istrator)?|(managing )?director( \/ management)?)$/i.test((title || '').trim())

/** The user's saved page list limited to what the role allows. */
export function effectivePages(role: string | undefined, saved: string[] | undefined): string[] {
  const cap = ROLE_PAGES[role || '']
  if (!cap) return ['/dashboard']
  if (!saved || saved.length === 0 || saved.includes('*')) return [...cap]
  const out = new Set<string>(['/dashboard'])
  for (const entry of saved) {
    const page = entry.split(TAB_SEP)[0]
    if (cap.includes(entry) || cap.includes(page)) out.add(entry)
    else if (entry === page) cap.filter((c) => c.startsWith(`${page}${TAB_SEP}`)).forEach((c) => out.add(c))
  }
  return Array.from(out)
}

/** Returns true if the user can see/visit this page (either full page OR at least one tab inside it). */
export function isPagePermitted(path: string, allowedPages?: string[], isAdmin?: boolean): boolean {
  const base = normalizeBasePath(path)
  if (ALWAYS_ALLOWED.has(base)) return true
  if (hasFullUnrestrictedAccess(allowedPages, isAdmin)) return true
  const list = allowedPages || []
  if (list.includes(base)) return true
  const prefix = `${base}${TAB_SEP}`
  return list.some((entry) => entry.startsWith(prefix))
}

/** Returns true if the user can access a specific tab inside a page. */
export function isTabPermitted(
  pagePath: string,
  tabLabel: string,
  allowedPages?: string[],
  isAdmin?: boolean
): boolean {
  const base = normalizeBasePath(pagePath)
  if (hasFullUnrestrictedAccess(allowedPages, isAdmin)) return true
  const list = allowedPages || []
  // Full page grant -> every tab permitted
  if (list.includes(base)) return true
  return list.includes(tabKey(base, tabLabel))
}

/** Filter a page's tab list down to only tabs the user is permitted to see, preserving order. */
export function getAllowedTabsForPage<T extends string>(
  pagePath: string,
  tabs: readonly T[],
  allowedPages?: string[],
  isAdmin?: boolean
): T[] {
  if (hasFullUnrestrictedAccess(allowedPages, isAdmin)) return [...tabs]
  const base = normalizeBasePath(pagePath)
  const list = allowedPages || []
  if (list.includes(base)) return [...tabs]
  return tabs.filter((t) => list.includes(tabKey(base, t)))
}

/** Summary of a page's selection state for the Permission Management UI. */
export function getPagePermissionSummary(
  pagePath: string,
  allowedPages: string[]
): { state: 'all' | 'partial' | 'none'; selectedCount: number; totalTabs: number; hasTabs: boolean } {
  const tabs = PAGE_TABS[pagePath]
  if (!tabs || tabs.length === 0) {
    const on = allowedPages.includes(pagePath)
    return { state: on ? 'all' : 'none', selectedCount: on ? 1 : 0, totalTabs: 0, hasTabs: false }
  }
  if (allowedPages.includes(pagePath)) {
    return { state: 'all', selectedCount: tabs.length, totalTabs: tabs.length, hasTabs: true }
  }
  const selected = tabs.filter((t) => allowedPages.includes(tabKey(pagePath, t))).length
  if (selected === 0) return { state: 'none', selectedCount: 0, totalTabs: tabs.length, hasTabs: true }
  if (selected === tabs.length) return { state: 'all', selectedCount: selected, totalTabs: tabs.length, hasTabs: true }
  return { state: 'partial', selectedCount: selected, totalTabs: tabs.length, hasTabs: true }
}

/** Normalize an allowedPages array: collapse full-tab selections into the clean page path. */
export function normalizeAllowedPages(entries: string[]): string[] {
  const set = new Set(entries)
  for (const [pagePath, tabs] of Object.entries(PAGE_TABS)) {
    if (set.has(pagePath)) {
      // Remove redundant individual tab entries when full page is granted
      tabs.forEach((t) => set.delete(tabKey(pagePath, t)))
    } else if (tabs.length > 0 && tabs.every((t) => set.has(tabKey(pagePath, t)))) {
      tabs.forEach((t) => set.delete(tabKey(pagePath, t)))
      set.add(pagePath)
    }
  }
  set.add('/dashboard')
  return Array.from(set)
}

/** Count unique permitted pages (counting a page once even if multiple tabs are selected). */
export function countPermittedPages(allowedPages: string[] | undefined, allPaths: string[]): { pages: number; hasPartial: boolean } {
  if (!allowedPages || allowedPages.length === 0) return { pages: 0, hasPartial: false }
  if (allowedPages.includes('*')) {
    return { pages: allPaths.length, hasPartial: false }
  }
  let pages = 0
  let hasPartial = false
  for (const p of allPaths) {
    const sum = getPagePermissionSummary(p, allowedPages)
    if (sum.state === 'all' || sum.state === 'partial') pages++
    if (sum.state === 'partial') hasPartial = true
  }
  return { pages, hasPartial }
}
