// Server-only authentication, HttpOnly session cookie management, password hashing, and RBAC checks.
// Never import this file from Client Components.

import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { dbSelect } from './supabase'
import { effectivePages, isAdminTitle, isPagePermitted, isTabPermitted } from '@/lib/permissions'

export const SESSION_COOKIE_NAME = 'surya_setu_session'
const DEFAULT_MAX_AGE = 60 * 60 * 24 * 7 // 7 days
const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30 // 30 days
const SHORT_MAX_AGE = 60 * 60 * 24 // 1 day

interface SessionPayload {
  userId: string
  email: string
  exp: number
  /** Fingerprint of the password: changing the password ends every older session. */
  pv: string
}

export interface AuthenticatedUser {
  id: string
  name: string
  email: string
  role: string
  entity: string
  mobile?: string
  avatar: string
  active: boolean
  ulaRole?: string
  ipId?: string
  warehouseId?: string
  allowedPages?: string[]
  isAdmin: boolean
}

export function getSessionSecret(): string {
  // Never fall back to the public Supabase key: anyone could then sign their own admin session.
  const secret = process.env.AUTH_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  if (!secret) {
    throw new Error('AUTH_SESSION_SECRET is not configured on the server.')
  }
  return crypto.createHash('sha256').update(`surya-setu-session:${secret}`).digest('hex')
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function base64UrlDecode(input: string): string {
  let b64 = input.replace(/-/g, '+').replace(/_/g, '/')
  while (b64.length % 4) b64 += '='
  return Buffer.from(b64, 'base64').toString('utf8')
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(plain: string, stored: string | null | undefined): boolean {
  if (!plain || !stored || typeof stored !== 'string') return false

  if (stored.startsWith('scrypt$')) {
    const parts = stored.split('$')
    if (parts.length !== 3) return false
    const [, salt, hexHash] = parts
    try {
      const derived = crypto.scryptSync(plain, salt, 64)
      const expected = Buffer.from(hexHash, 'hex')
      if (derived.length !== expected.length) return false
      return crypto.timingSafeEqual(derived, expected)
    } catch {
      return false
    }
  }

  // Backward-compatible constant-time comparison for existing plaintext records in app_users
  const a = Buffer.from(plain, 'utf8')
  const b = Buffer.from(stored, 'utf8')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

function passwordFingerprint(storedPassword: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(`pw:${storedPassword}`).digest('hex').slice(0, 24)
}

export function signSession(userId: string, email: string, storedPassword: string, rememberMe = true): { token: string; maxAge: number } {
  const maxAge = rememberMe ? REMEMBER_MAX_AGE : SHORT_MAX_AGE
  const payload: SessionPayload = {
    userId,
    email: email.toLowerCase(),
    exp: Math.floor(Date.now() / 1000) + maxAge,
    pv: passwordFingerprint(storedPassword),
  }
  const encodedPayload = base64UrlEncode(JSON.stringify(payload))
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest()
  return {
    token: `${encodedPayload}.${base64UrlEncode(sig)}`,
    maxAge: maxAge || DEFAULT_MAX_AGE,
  }
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null
  const [encodedPayload, encodedSig] = token.split('.')
  if (!encodedPayload || !encodedSig) return null

  try {
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', getSessionSecret()).update(encodedPayload).digest()
    )
    const a = Buffer.from(encodedSig, 'utf8')
    const b = Buffer.from(expectedSig, 'utf8')
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null

    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload
    if (!payload?.email || !payload?.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

function isSecureRequest(req: Request): boolean {
  const proto = req.headers.get('x-forwarded-proto')
  if (proto) return proto.split(',')[0].trim() === 'https'
  return req.url.startsWith('https://')
}

export function attachSessionCookie(req: Request, res: NextResponse, token: string, maxAge: number) {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
    maxAge,
  })
}

export function clearSessionCookie(req: Request, res: NextResponse) {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
    maxAge: 0,
  })
}

function readCookieFromRequest(req: Request, name: string): string | undefined {
  const cookieHeader = req.headers.get('cookie')
  if (!cookieHeader) return undefined
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim())
  }
  return undefined
}

export function computeIsAdmin(appRole?: string, ulaRole?: string): boolean {
  const u = (ulaRole || '').toLowerCase()
  return (
    isAdminTitle(appRole) ||
    u === 'director / management' ||
    u === 'project head'
  )
}

export function sanitizeUser(dbUser: any, roleRow?: any): AuthenticatedUser {
  const appRole = String(dbUser.role || 'User')
  const ulaRole = roleRow?.role ? String(roleRow.role) : undefined
  const isAdmin = computeIsAdmin(appRole, ulaRole)
  const savedPages =
    Array.isArray(roleRow?.allowed_pages) && roleRow.allowed_pages.length > 0
      ? roleRow.allowed_pages
      : Array.isArray(dbUser.allowed_pages) && dbUser.allowed_pages.length > 0
      ? dbUser.allowed_pages
      : undefined
  const name = String(dbUser.name || dbUser.email || 'User')

  return {
    id: String(dbUser.id),
    name,
    email: String(dbUser.email).toLowerCase(),
    role: appRole,
    entity: String(dbUser.entity || ''),
    mobile: dbUser.mobile ? String(dbUser.mobile) : '',
    avatar: String(dbUser.avatar || name.slice(0, 2).toUpperCase()),
    active: roleRow ? roleRow.active !== false && dbUser.active !== false : dbUser.active !== false,
    ulaRole,
    ipId: roleRow?.ip_id ? String(roleRow.ip_id) : undefined,
    warehouseId: roleRow?.warehouse_id ? String(roleRow.warehouse_id) : undefined,
    allowedPages: isAdmin ? ['*'] : effectivePages(ulaRole, savedPages),
    isAdmin,
  }
}

/** The session could not be checked because the database did not answer. This is not the same as "not signed in". */
export class SessionCheckError extends Error {
  constructor() {
    super('The database could not be reached to check your login. You are still signed in. Please try again.')
    this.name = 'SessionCheckError'
  }
}

/** Reads a login table. No row is an answer; a failed read is not, so it is thrown and never taken for a missing user or role. */
async function readForSession(table: 'app_users' | 'role_assignments', query: string): Promise<any[]> {
  for (let attempt = 1; ; attempt++) {
    const res = await dbSelect<any[]>(table, { query, limit: 1 })
    if (!res.error && Array.isArray(res.data)) return res.data
    console.error(`[session] ${table} could not be read (attempt ${attempt}, status ${res.status}): ${res.error || 'empty answer'}`)
    if (attempt === 2) throw new SessionCheckError()
  }
}

/** The signed-in user, or null when nobody is signed in. Throws SessionCheckError when the database does not answer. */
export async function getAuthenticatedUser(req: Request): Promise<AuthenticatedUser | null> {
  const token = readCookieFromRequest(req, SESSION_COOKIE_NAME)
  const payload = verifySessionToken(token)
  if (!payload) return null

  const email = payload.email.toLowerCase()
  const [dbUser] = await readForSession('app_users', `email=eq.${encodeURIComponent(email)}`)
  if (!dbUser) return null
  if (payload.pv !== passwordFingerprint(String(dbUser.password_hash || ''))) return null
  const [roleRow] = await readForSession('role_assignments', `id=eq.${encodeURIComponent(email)}`)
  const authUser = sanitizeUser(dbUser, roleRow)

  if (!authUser.active) return null
  return authUser
}

/** For API routes: the signed-in user, or the answer to send back (401 not signed in, 503 could not be checked). */
export async function requireUser(req: Request): Promise<AuthenticatedUser | NextResponse> {
  try {
    return (await getAuthenticatedUser(req)) || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  } catch (e) {
    if (e instanceof SessionCheckError) return NextResponse.json({ error: e.message }, { status: 503 })
    throw e
  }
}

// ---------------- RBAC Authorization ----------------

const COLLECTION_ROUTE_MAP: Record<string, string[]> = {
  contracts: ['/contract-compliance'],
  lots: ['/lots', '/work-orders', '/survey', '/design', '/material-purchase', '/dispatch', '/invoicing'],
  beneficiaries: ['/lots', '/work-orders', '/survey', '/design', '/dispatch', '/installation', '/qc', '/portal-update', '/jcr-status', '/commissioning', '/invoicing', '/ip-payment', '/cmc', '/system-info'],
  workOrders: ['/work-orders', '/survey', '/installation'],
  ips: ['/settings', '/work-orders', '/ip-payment', '/dispatch'],
  warehouses: ['/settings', '/material-purchase', '/dispatch'],
  items: ['/settings', '/material-purchase'],
  bomTemplates: ['/settings', '/material-purchase', '/dispatch'],
  purchaseOrders: ['/material-purchase', '/invoicing'],
  stockMoves: ['/material-purchase', '/dispatch'],
  stockTransfers: ['/material-purchase'],
  stockReturns: ['/material-purchase'],
  stockCounts: ['/material-purchase'],
  stockMinLevels: ['/material-purchase'],
  dispatches: ['/dispatch', '/installation', '/invoicing'],
  dockets: ['/invoicing', '/payment-tracker'],
  payments: ['/payment-tracker', '/invoicing'],
  ipBills: ['/ip-payment'],
  cmcVisits: ['/cmc'],
  tickets: ['/cmc'],
  cmcBills: ['/cmc'],
  monitoring: ['/system-info', '/cmc'],
  handovers: ['/cmc'],
  roles: ['/users-roles'],
  settings: ['/settings'],
  activity: ['/reports'],
}

/** Installation Partners are external companies: they never read these through the AI assistant. */
const PARTNER_BLOCKED = new Set(['contracts', 'dockets', 'payments', 'purchaseOrders', 'stockMoves', 'cmcBills', 'roles', 'activity', 'ips'])

/** Data that belongs to one tab: a user limited to other tabs of that page cannot read it. */
const TAB_OF_COLLECTION: Record<string, string> = {
  'ips /settings': 'Installation Partners', 'warehouses /settings': 'Warehouses', 'items /settings': 'Items & BOM', 'bomTemplates /settings': 'Items & BOM',
  'cmcVisits /cmc': 'Visit log', 'tickets /cmc': 'Complaints', 'cmcBills /cmc': 'CMC billing', 'handovers /cmc': 'Handover',
  'purchaseOrders /material-purchase': 'Purchase Orders', 'stockMoves /material-purchase': 'Stock',
  'stockTransfers /material-purchase': 'Transfers', 'stockReturns /material-purchase': 'IP Returns', 'stockCounts /material-purchase': 'Stock Count', 'stockMinLevels /material-purchase': 'Stock', 'activity /reports': 'Activity log',
}

/** Read permission: follows the pages and tabs the user is allowed to open. */
export function canReadCollection(user: AuthenticatedUser, collection: string): boolean {
  if (user.isAdmin) return true
  if (user.ulaRole === 'IP (Installation Partner)' && PARTNER_BLOCKED.has(collection)) return false
  if (collection === 'roles') return canManageUsers(user)
  return (COLLECTION_ROUTE_MAP[collection] || []).some((r) => {
    const tab = TAB_OF_COLLECTION[`${collection} ${r}`]
    return tab ? isTabPermitted(r, tab, user.allowedPages) : isPagePermitted(r, user.allowedPages)
  })
}

export function canManageUsers(user: AuthenticatedUser): boolean {
  if (user.isAdmin) return true
  if (isPagePermitted('/users-roles', user.allowedPages, user.isAdmin)) return true
  return false
}

export function canWriteSettings(user: AuthenticatedUser): boolean {
  if (user.isAdmin) return true
  return isPagePermitted('/settings', user.allowedPages, user.isAdmin)
}

/** Score identifier match for login (email, username, id, email prefix, name, mobile). */
export function matchLoginScore(
  u: { id?: string; username?: string; email?: string; name?: string; mobile?: string },
  identifier: string
): number {
  const rawId = (identifier || '').trim()
  const cleanLower = rawId.toLowerCase()
  const cleanNoSpace = cleanLower.replace(/\s+/g, '')
  const cleanDigits = rawId.replace(/\D/g, '')
  if (!cleanLower) return 0

  const uEmail = (u.email || '').trim().toLowerCase()
  const uPrefix = uEmail ? uEmail.split('@')[0] : ''
  const uUsername = (u.username || '').trim().toLowerCase()
  const uId = (u.id || '').trim().toLowerCase()
  const uName = (u.name || '').trim().toLowerCase().replace(/\s+/g, ' ')
  const uNameFirst = uName ? uName.split(' ')[0] : ''
  const uNameNoSpace = uName.replace(/\s+/g, '')
  const uMobile = (u.mobile || '').replace(/\D/g, '')

  if (uEmail && uEmail === cleanLower) return 100
  if (uUsername && uUsername === cleanLower) return 90
  if (uId && uId === cleanLower) return 85
  if (uPrefix && uPrefix === cleanLower) return 80
  if (uName && uName === cleanLower) return 70
  if (uNameNoSpace && uNameNoSpace === cleanNoSpace) return 60
  if (uNameFirst && uNameFirst === cleanLower) return 50
  if (cleanDigits.length >= 10 && uMobile && uMobile.endsWith(cleanDigits.slice(-10))) return 40
  return 0
}
