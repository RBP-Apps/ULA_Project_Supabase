// Server-only: who may open an uploaded file.
// A record is sent only to users who may read it, and every file link in it carries a signature for
// that user. /api/files opens a file for its uploader, an administrator, or a link signed for the user.

import crypto from 'crypto'
import { getSessionSecret, type AuthenticatedUser } from './auth'

const LINK = /\/api\/files\?path=([^"&\s]+)(?:&sig=[a-f0-9]*)?/g
/** Path given by the upload route: .../u-<uploader>/<time>_<random>_<name> */
const UPLOAD_PATH = /(^|\/)u-[A-Za-z0-9_-]+\/[^/]+$/

/** Marks a link added here to an old file reference that has none. It is taken out again before saving. */
const ADDED = '&added=1'

/** Files are kept under the uploader's folder. */
export const ownerFolder = (user: AuthenticatedUser) => `u-${user.id.replace(/[^a-zA-Z0-9_-]/g, '')}`
export const ownsFile = (user: AuthenticatedUser, path: string) => path.split('/').includes(ownerFolder(user))

/** Changes with the role, partner and godown, so old links stop working when a login is moved. */
export function fileSignature(user: AuthenticatedUser, path: string): string {
  const who = [user.id, user.ulaRole || '', user.ipId || '', user.warehouseId || '', path].join('\n')
  return crypto.createHmac('sha256', getSessionSecret()).update(`file:${who}`).digest('hex').slice(0, 32)
}

export function mayOpenFile(user: AuthenticatedUser, path: string, sig: string | null): boolean {
  if (user.isAdmin || ownsFile(user, path)) return true
  const want = Buffer.from(fileSignature(user, path))
  const got = Buffer.from(sig || '')
  return got.length === want.length && crypto.timingSafeEqual(got, want)
}

const decode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** Sign every file link in records that are about to be sent to this user. */
export function signFileLinks<T>(user: AuthenticatedUser, value: T): T {
  if (user.isAdmin || !value) return value
  const text = JSON.stringify(value, (_, v) => (v && typeof v === 'object' && typeof v.id === 'string' && !v.url && UPLOAD_PATH.test(v.id) ? { ...v, url: `/api/files?path=${encodeURIComponent(v.id)}${ADDED}` } : v))
  if (!text.includes('/api/files?path=')) return value
  return JSON.parse(text.replace(LINK, (_, p) => `/api/files?path=${p}&sig=${fileSignature(user, decode(p))}`))
}

/** Signatures belong to one user and are never stored. */
export function stripFileSignatures<T>(value: T): T {
  if (!value || typeof value !== 'object') return value
  const text = JSON.stringify(value, (k, v) => (k === 'url' && typeof v === 'string' && v.endsWith(ADDED) ? undefined : v))
  return text.includes('&sig=') ? JSON.parse(text.replace(LINK, (_, p) => `/api/files?path=${p}`)) : JSON.parse(text)
}

/** File paths used in a record, each with the signature found beside it. */
function filePaths(value: unknown): Map<string, string> {
  const out = new Map<string, string>()
  JSON.stringify(value ?? null, (_, v) => {
    if (typeof v === 'string') {
      const link = /\/api\/files\?path=([^&\s]+)(?:&sig=([a-f0-9]*))?/.exec(v)
      if (link) out.set(decode(link[1]), link[2] || out.get(decode(link[1])) || '')
      else if (UPLOAD_PATH.test(v) && !/\s|:\/\//.test(v) && !out.has(v)) out.set(v, '')
    }
    return v
  })
  return out
}

/** A record may only gain files that this user uploaded or was shown: otherwise saving somebody else's path would open it. */
export function hasForeignFile(user: AuthenticatedUser, incoming: unknown, stored: unknown): boolean {
  if (user.isAdmin) return false
  const known = filePaths(stored)
  return [...filePaths(incoming)].some(([path, sig]) => !known.has(path) && !mayOpenFile(user, path, sig))
}
