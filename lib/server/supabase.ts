// Server-only Supabase REST & Storage client using native fetch.
// Works reliably across Node 18/20/22+ without Realtime WebSocket dependency.
// Never import this file from Client Components.

function getConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '')
  // Prefer server-only service role key when configured; fall back to anon key
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  if (!url || !key) {
    throw new Error('Supabase database configuration is missing on the server.')
  }
  return { url, key }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const { key } = getConfig()
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...extra,
  }
}

export interface DbResult<T = any> {
  data: T | null
  error: string | null
  status: number
  count?: number | null
}

function parseCount(range: string | null): number | null {
  if (!range) return null
  const slash = range.indexOf('/')
  if (slash === -1) return null
  const n = Number(range.slice(slash + 1))
  return Number.isFinite(n) ? n : null
}

/** 401 from Supabase is about the server's own key. Passed on, it would read as "the user is not signed in". */
const upstreamStatus = (status: number) => (status === 401 ? 503 : status)

async function parseResponse<T>(res: Response): Promise<DbResult<T>> {
  const text = await res.text()
  if (!res.ok) {
    let message = `Database error (HTTP ${res.status})`
    try {
      const json = JSON.parse(text)
      message = json.message || json.error || json.details || message
    } catch {
      if (text) message = text.slice(0, 300)
    }
    return { data: null, error: message, status: upstreamStatus(res.status) }
  }
  if (!text) {
    return { data: null, error: null, status: res.status, count: parseCount(res.headers.get('content-range')) }
  }
  try {
    return {
      data: JSON.parse(text) as T,
      error: null,
      status: res.status,
      count: parseCount(res.headers.get('content-range')),
    }
  } catch {
    return { data: null, error: 'Invalid response from database.', status: 502 }
  }
}

export async function dbSelect<T = any[]>(
  table: string,
  opts?: {
    select?: string
    query?: string
    order?: string
    limit?: number
    offset?: number
    count?: boolean
  }
): Promise<DbResult<T>> {
  const { url } = getConfig()
  const params = new URLSearchParams()
  params.set('select', opts?.select || '*')
  if (opts?.order) params.set('order', opts.order)
  if (typeof opts?.limit === 'number') params.set('limit', String(opts.limit))
  if (typeof opts?.offset === 'number') params.set('offset', String(opts.offset))

  const extraQuery = opts?.query ? `&${opts.query}` : ''
  const headers = authHeaders(opts?.count ? { Prefer: 'count=exact' } : undefined)
  try {
    const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}?${params.toString()}${extraQuery}`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    })
    return await parseResponse<T>(res)
  } catch (e: any) {
    // "fetch failed" alone says nothing: the code (ECONNRESET, ETIMEDOUT...) is the cause
    const code = e?.cause?.code ? ` (${e.cause.code})` : ''
    return { data: null, error: `${e?.message || 'Could not connect to database.'}${code}`, status: 503 }
  }
}

export async function dbInsert<T = any>(table: string, payload: Record<string, any> | Record<string, any>[]): Promise<DbResult<T>> {
  const { url } = getConfig()
  try {
    const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}`, {
      method: 'POST',
      headers: authHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify(payload),
      cache: 'no-store',
    })
    return await parseResponse<T>(res)
  } catch (e: any) {
    return { data: null, error: e?.message || 'Could not connect to database.', status: 503 }
  }
}

export async function dbUpsert<T = any>(
  table: string,
  payload: Record<string, any> | Record<string, any>[],
  onConflict?: string
): Promise<DbResult<T>> {
  const { url } = getConfig()
  const conflictParam = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : ''
  try {
    const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}${conflictParam}`, {
      method: 'POST',
      headers: authHeaders({ Prefer: 'resolution=merge-duplicates,return=representation' }),
      body: JSON.stringify(payload),
      cache: 'no-store',
    })
    return await parseResponse<T>(res)
  } catch (e: any) {
    return { data: null, error: e?.message || 'Could not connect to database.', status: 503 }
  }
}

export async function dbUpdate<T = any>(
  table: string,
  filterQuery: string,
  patch: Record<string, any>
): Promise<DbResult<T>> {
  const { url } = getConfig()
  try {
    const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}?${filterQuery}`, {
      method: 'PATCH',
      headers: authHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify(patch),
      cache: 'no-store',
    })
    return await parseResponse<T>(res)
  } catch (e: any) {
    return { data: null, error: e?.message || 'Could not connect to database.', status: 503 }
  }
}

export async function dbDelete<T = any>(table: string, filterQuery: string): Promise<DbResult<T>> {
  const { url } = getConfig()
  try {
    const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}?${filterQuery}`, {
      method: 'DELETE',
      headers: authHeaders({ Prefer: 'return=representation' }),
      cache: 'no-store',
    })
    return await parseResponse<T>(res)
  } catch (e: any) {
    return { data: null, error: e?.message || 'Could not connect to database.', status: 503 }
  }
}

export async function dbRpc<T = any>(fn: string, args: Record<string, any>): Promise<DbResult<T>> {
  const { url } = getConfig()
  try {
    const res = await fetch(`${url}/rest/v1/rpc/${encodeURIComponent(fn)}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(args),
      cache: 'no-store',
    })
    return await parseResponse<T>(res)
  } catch (e: any) {
    return { data: null, error: e?.message || 'Could not connect to database.', status: 503 }
  }
}

/** Reads every row. PostgREST silently caps a single response (1,000 rows by default). */
export async function dbSelectAll(table: string, orderBy = 'id'): Promise<DbResult<any[]>> {
  const page = 1000
  const out: any[] = []
  for (let offset = 0; offset < 200_000; offset += page) {
    const res = await dbSelect<any[]>(table, { order: `${orderBy}.asc`, limit: page, offset })
    if (res.error || !Array.isArray(res.data)) return { data: null, error: res.error || 'Invalid response from database.', status: res.status }
    out.push(...res.data)
    if (res.data.length < page) break
  }
  return { data: out, error: null, status: 200 }
}

// ---------------- Storage helpers ----------------

export const STORAGE_BUCKET = 'ula-files'

export async function storageUpload(
  storagePath: string,
  fileBuffer: ArrayBuffer,
  contentType: string
): Promise<{ path: string | null; url: string | null; error: string | null; status: number }> {
  const { url, key } = getConfig()
  const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/')
  try {
    const res = await fetch(`${url}/storage/v1/object/${STORAGE_BUCKET}/${encodedPath}`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': contentType || 'application/octet-stream',
        'x-upsert': 'true',
      },
      body: fileBuffer,
      cache: 'no-store',
    })
    if (!res.ok) {
      const text = await res.text()
      let msg = `Storage upload failed (HTTP ${res.status})`
      try {
        const j = JSON.parse(text)
        msg = j.message || j.error || msg
      } catch {
        if (text) msg = text.slice(0, 200)
      }
      return { path: null, url: null, error: msg, status: res.status }
    }
    const publicUrl = `${url}/storage/v1/object/public/${STORAGE_BUCKET}/${encodedPath}`
    return { path: storagePath, url: publicUrl, error: null, status: res.status }
  } catch (e: any) {
    return { path: null, url: null, error: e?.message || 'Storage service unreachable.', status: 503 }
  }
}

export async function storageDownload(
  storagePath: string
): Promise<{ data: ArrayBuffer | null; contentType: string; error: string | null; status: number }> {
  const { url, key } = getConfig()
  const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/')
  try {
    const res = await fetch(`${url}/storage/v1/object/${STORAGE_BUCKET}/${encodedPath}`, {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: 'no-store',
    })
    if (!res.ok) {
      return { data: null, contentType: 'application/octet-stream', error: `File not found (HTTP ${res.status})`, status: res.status }
    }
    const data = await res.arrayBuffer()
    return {
      data,
      contentType: res.headers.get('content-type') || 'application/octet-stream',
      error: null,
      status: res.status,
    }
  } catch (e: any) {
    return { data: null, contentType: 'application/octet-stream', error: e?.message || 'Storage service unreachable.', status: 503 }
  }
}

export async function storageDelete(storagePath: string): Promise<{ error: string | null }> {
  const { url, key } = getConfig()
  const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/')
  try {
    const res = await fetch(`${url}/storage/v1/object/${STORAGE_BUCKET}/${encodedPath}`, {
      method: 'DELETE',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: 'no-store',
    })
    if (!res.ok && res.status !== 404) {
      const text = await res.text()
      return { error: text.slice(0, 200) || `Delete failed (HTTP ${res.status})` }
    }
    return { error: null }
  } catch (e: any) {
    return { error: e?.message || 'Storage service unreachable.' }
  }
}

export async function checkDbHealth(): Promise<{ ok: boolean; error?: string }> {
  const result = await dbSelect('app_settings', { select: 'id', limit: 1 })
  if (result.error) return { ok: false, error: result.error }
  return { ok: true }
}
