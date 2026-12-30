'use client'

// In-memory reactive state store backed 100% by secure server API routes (/api/data/*, /api/settings).
// NO localStorage, sessionStorage, or IndexedDB is used anywhere in this module.
// Real-time synchronization uses controlled visibility-aware polling + focus refresh + BroadcastChannel.

import { useSyncExternalStore } from 'react'

export const COLLECTIONS = {
  lots: 'lots',
  beneficiaries: 'beneficiaries',
  workOrders: 'work-orders',
  ips: 'ips',
  warehouses: 'warehouses',
  items: 'items',
  bomTemplates: 'bom-templates',
  purchaseOrders: 'purchase-orders',
  stockMoves: 'stock-moves',
  stockTransfers: 'stock-transfers',
  stockReturns: 'stock-returns',
  stockCounts: 'stock-counts',
  stockMinLevels: 'stock-min-levels',
  dispatches: 'dispatches',
  dockets: 'dockets',
  payments: 'payments',
  ipBills: 'ip-bills',
  cmcVisits: 'cmc-visits',
  tickets: 'tickets',
  cmcBills: 'cmc-bills',
  monitoring: 'monitoring',
  handovers: 'handovers',
  roles: 'roles',
  activity: 'activity',
  contracts: 'contracts',
} as const

export type CollectionName = keyof typeof COLLECTIONS

type Listener = () => void
const listeners = new Set<Listener>()

// Pure in-memory store (never persisted in browser storage)
const memoryStore = new Map<string, unknown>()
let lastError: string | null = null
let dbStatus: {
  isLoaded: boolean
  isSyncing: boolean
  error: string | null
  lastSyncedAt: string | null
  connected: boolean
} = {
  isLoaded: false,
  isSyncing: false,
  error: null,
  lastSyncedAt: null,
  connected: true,
}

type ErrorListener = (message: string) => void
const mutationErrorListeners = new Set<ErrorListener>()

export function onMutationError(listener: ErrorListener) {
  mutationErrorListeners.add(listener)
  return () => {
    mutationErrorListeners.delete(listener)
  }
}

function reportMutationError(message: string) {
  lastError = message
  mutationErrorListeners.forEach((l) => l(message))
}

function emit() {
  listeners.forEach((l) => l())
}

// BroadcastChannel keeps multiple tabs of the same browser in sync without using persistent storage
let channel: BroadcastChannel | null = null
function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null
  if (!channel) {
    channel = new BroadcastChannel('surya-setu-db-sync')
    channel.onmessage = (ev) => {
      if (ev?.data?.type === 'refresh') {
        const col = ev.data.collection as CollectionName | 'settings' | undefined
        if (col === 'settings') {
          void refreshSettings()
        } else if (col && col in COLLECTIONS) {
          void refreshCollection(col)
        } else {
          void syncWithSupabase(true)
        }
      }
    }
  }
  return channel
}

function broadcastRefresh(collection?: CollectionName | 'settings') {
  try {
    getChannel()?.postMessage({ type: 'refresh', collection })
  } catch {
    /* ignore */
  }
}

export function subscribe(l: Listener) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

const EMPTY: never[] = []

// ---------------- write confirmation ----------------
// upsert/patch/remove update the screen at once and save in the background. Success messages and
// activity entries must wait for the database, so every background write started by the current
// user action is collected here and checked by writesConfirmed().

let actionWrites: Promise<boolean>[] = []

function trackWrite(write: Promise<boolean>) {
  if (actionWrites.length === 0) {
    // A new user action always starts in a later task, so the list never mixes two actions.
    setTimeout(() => {
      actionWrites = []
    }, 0)
  }
  actionWrites.push(write.catch(() => false))
}

/** True when every database write started by the current action was accepted. */
export async function writesConfirmed(): Promise<boolean> {
  const results = await Promise.all([...actionWrites])
  return results.every(Boolean)
}

export function readKey<T>(name: string, fallback: T): T {
  if (memoryStore.has(name)) {
    const val = memoryStore.get(name)
    if (Array.isArray(fallback) && !Array.isArray(val)) return fallback
    return val as T
  }
  return fallback
}

function setMemoryKey(name: string, value: unknown) {
  memoryStore.set(name, value)
  emit()
}

/** Update an in-memory key and persist settings to backend when name === 'settings'. */
export function writeKey(name: string, value: unknown): boolean {
  lastError = null
  setMemoryKey(name, value)

  if (name === 'settings' && value && typeof value === 'object') {
    void saveSettingsViaApi(value).then((res) => {
      if (!res.ok) {
        reportMutationError(res.error || 'Failed to save settings to database.')
        void refreshSettings()
      } else {
        broadcastRefresh('settings')
      }
    })
  }
  return true
}

export function getStorageError() {
  return lastError
}

export function getDbStatus() {
  return dbStatus
}

export function useDbStatus() {
  return useSyncExternalStore(
    subscribe,
    () => dbStatus,
    () => dbStatus
  )
}

export function getAll<T extends { id: string }>(c: CollectionName): T[] {
  return readKey<T[]>(COLLECTIONS[c], EMPTY as T[])
}

export function getById<T extends { id: string }>(c: CollectionName, id: string): T | undefined {
  return getAll<T>(c).find((r) => r.id === id)
}

// ---------------- Backend API helpers ----------------

// A background reload that started before a save still carries the old record. It must not replace the
// saved one, so a reload skips every collection that was written while it was on its way.
const writeCount = new Map<CollectionName, number>()
const openWrites = new Map<CollectionName, number>()
const countOf = (c: CollectionName) => writeCount.get(c) || 0

async function duringWrite<R>(c: CollectionName, write: () => Promise<R>): Promise<R> {
  openWrites.set(c, (openWrites.get(c) || 0) + 1)
  try {
    return await write()
  } finally {
    openWrites.set(c, (openWrites.get(c) || 1) - 1)
    writeCount.set(c, countOf(c) + 1)
  }
}

const isStale = (c: CollectionName, countAtStart: number) => countOf(c) !== countAtStart || (openWrites.get(c) || 0) > 0

/** Shows what the server stored: it fills in amounts, names and login ids itself. */
function takeSaved<T extends { id: string }>(c: CollectionName, saved: T[] | undefined) {
  const byId = new Map((saved || []).filter((r) => r?.id).map((r) => [r.id, r]))
  if (byId.size) setMemoryKey(COLLECTIONS[c], getAll<T>(c).map((r) => byId.get(r.id) || r))
}

async function apiUpsert<T extends { id: string }>(
  c: CollectionName,
  record: T
): Promise<{ ok: boolean; data?: T; error?: string }> {
  try {
    const res = await duringWrite(c, () => fetch(`/api/data/${encodeURIComponent(c)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ record }),
    }))
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      return { ok: false, error: json.error || `Save failed (HTTP ${res.status})` }
    }
    return { ok: true, data: json.data as T }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Database connection failed.' }
  }
}

async function apiUpsertMany<T extends { id: string }>(
  c: CollectionName,
  records: T[]
): Promise<{ ok: boolean; data?: T[]; error?: string }> {
  if (records.length === 0) return { ok: true, data: [] }
  try {
    const res = await duringWrite(c, () => fetch(`/api/data/${encodeURIComponent(c)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ records }),
    }))
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      return { ok: false, error: json.error || `Batch save failed (HTTP ${res.status})` }
    }
    return { ok: true, data: json.data as T[] }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Database connection failed.' }
  }
}

async function apiDelete(c: CollectionName, id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await duringWrite(c, () => fetch(`/api/data/${encodeURIComponent(c)}?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    }))
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      return { ok: false, error: json.error || `Delete failed (HTTP ${res.status})` }
    }
    return { ok: true }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Database connection failed.' }
  }
}

export async function saveSettingsViaApi(settings: unknown): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(settings),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      return { ok: false, error: json.error || `Settings save failed (HTTP ${res.status})` }
    }
    if (json.data) {
      setMemoryKey('settings', json.data)
    }
    return { ok: true, data: json.data }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Database connection failed.' }
  }
}

// ---------------- Collection CRUD ----------------

/** Insert or update by id. Updates memory immediately and persists to backend API; rolls back on DB failure. */
export function upsert<T extends { id: string }>(c: CollectionName, record: T): boolean {
  const all = getAll<T>(c)
  const exists = all.some((r) => r.id === record.id)
  const next = exists ? all.map((r) => (r.id === record.id ? record : r)) : [record, ...all]
  setMemoryKey(COLLECTIONS[c], next)

  trackWrite(apiUpsert(c, record).then((res) => {
    if (!res.ok) {
      reportMutationError(res.error || `Failed to save ${c} record to database.`)
      void refreshCollection(c)
    } else {
      takeSaved(c, res.data && [res.data])
      broadcastRefresh(c)
    }
    return res.ok
  }))

  return true
}

/** Insert or update by id and await confirmed database persistence. */
export async function upsertAsync<T extends { id: string }>(c: CollectionName, record: T): Promise<boolean> {
  const res = await apiUpsert(c, record)
  if (!res.ok) {
    lastError = res.error || `Failed to save ${c} record.`
    reportMutationError(lastError)
    return false
  }
  const saved = res.data && res.data.id ? res.data : record
  const all = getAll<T>(c)
  const exists = all.some((r) => r.id === saved.id)
  const next = exists ? all.map((r) => (r.id === saved.id ? saved : r)) : [saved, ...all]
  lastError = null
  setMemoryKey(COLLECTIONS[c], next)
  broadcastRefresh(c)
  return true
}

export function upsertMany<T extends { id: string }>(c: CollectionName, records: T[]): boolean {
  if (!records.length) return true
  const byId = new Map(getAll<T>(c).map((r) => [r.id, r]))
  const fresh: T[] = []
  for (const r of records) {
    if (byId.has(r.id)) byId.set(r.id, r)
    else fresh.push(r)
  }
  const next = [...fresh, ...Array.from(byId.values())]
  setMemoryKey(COLLECTIONS[c], next)

  trackWrite(apiUpsertMany(c, records).then((res) => {
    if (!res.ok) {
      reportMutationError(res.error || `Failed to batch save ${c} to database.`)
      void refreshCollection(c)
    } else {
      takeSaved(c, res.data)
      broadcastRefresh(c)
    }
    return res.ok
  }))

  return true
}

export async function upsertManyAsync<T extends { id: string }>(c: CollectionName, records: T[]): Promise<boolean> {
  if (!records.length) return true
  const res = await apiUpsertMany(c, records)
  if (!res.ok) {
    lastError = res.error || `Failed to batch save ${c}.`
    reportMutationError(lastError)
    return false
  }
  await refreshCollection(c)
  broadcastRefresh(c)
  return true
}

export function patch<T extends { id: string }>(c: CollectionName, id: string, fn: (r: T) => T): boolean {
  const all = getAll<T>(c)
  let found = false
  let updatedRecord: T | null = null
  const next = all.map((r) => {
    if (r.id !== id) return r
    found = true
    updatedRecord = fn(r)
    return updatedRecord
  })

  if (!found || !updatedRecord) return false
  setMemoryKey(COLLECTIONS[c], next)

  const rec = updatedRecord as T
  trackWrite(apiUpsert(c, rec).then((res) => {
    if (!res.ok) {
      reportMutationError(res.error || `Failed to update ${c} record in database.`)
      void refreshCollection(c)
    } else {
      takeSaved(c, res.data && [res.data])
      broadcastRefresh(c)
    }
    return res.ok
  }))

  return true
}

export async function patchAsync<T extends { id: string }>(
  c: CollectionName,
  id: string,
  fn: (r: T) => T
): Promise<boolean> {
  const current = getById<T>(c, id)
  if (!current) return false
  return upsertAsync(c, fn(current))
}

export function patchMany<T extends { id: string }>(c: CollectionName, ids: string[], fn: (r: T) => T): boolean {
  const set = new Set(ids)
  const updatedRecords: T[] = []
  const next = getAll<T>(c).map((r) => {
    if (set.has(r.id)) {
      const up = fn(r)
      updatedRecords.push(up)
      return up
    }
    return r
  })

  setMemoryKey(COLLECTIONS[c], next)

  if (updatedRecords.length > 0) {
    trackWrite(apiUpsertMany(c, updatedRecords).then((res) => {
      if (!res.ok) {
        reportMutationError(res.error || `Failed to update ${c} records in database.`)
        void refreshCollection(c)
      } else {
        takeSaved(c, res.data)
        broadcastRefresh(c)
      }
      return res.ok
    }))
  }

  return true
}

export async function patchManyAsync<T extends { id: string }>(
  c: CollectionName,
  ids: string[],
  fn: (r: T) => T
): Promise<boolean> {
  if (!ids.length) return true
  const set = new Set(ids)
  const updatedRecords: T[] = []
  for (const r of getAll<T>(c)) {
    if (set.has(r.id)) updatedRecords.push(fn(r))
  }
  if (!updatedRecords.length) return true
  return upsertManyAsync(c, updatedRecords)
}

export function remove(c: CollectionName, id: string): boolean {
  setMemoryKey(
    COLLECTIONS[c],
    getAll<{ id: string }>(c).filter((r) => r.id !== id)
  )

  trackWrite(apiDelete(c, id).then((res) => {
    if (!res.ok) {
      reportMutationError(res.error || `Failed to delete ${c} record from database.`)
      void refreshCollection(c)
    } else {
      broadcastRefresh(c)
    }
    return res.ok
  }))

  return true
}

export async function removeAsync(c: CollectionName, id: string): Promise<boolean> {
  const res = await apiDelete(c, id)
  if (!res.ok) {
    lastError = res.error || `Failed to delete ${c} record.`
    reportMutationError(lastError)
    return false
  }
  setMemoryKey(
    COLLECTIONS[c],
    getAll<{ id: string; code?: string }>(c).filter((r) => r.id !== id && r.code !== id)
  )
  broadcastRefresh(c)
  return true
}

export function removeWhere<T extends { id: string }>(c: CollectionName, pred: (r: T) => boolean): boolean {
  const all = getAll<T>(c)
  const toDelete = all.filter(pred)
  const toKeep = all.filter((r) => !pred(r))

  setMemoryKey(COLLECTIONS[c], toKeep)

  if (toDelete.length > 0) {
    trackWrite(Promise.all(toDelete.map((r) => apiDelete(c, r.id))).then((results) => {
      const failed = results.find((r) => !r.ok)
      if (failed) {
        reportMutationError(failed.error || `Failed to delete some ${c} records from database.`)
        void refreshCollection(c)
      } else {
        broadcastRefresh(c)
      }
      return !failed
    }))
  }

  return true
}

/** Run one stock action on the server. It is saved and logged there, or refused with the reason. */
export async function stockAction(action: string, payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ action, payload }),
    })
    const json = await res.json().catch(() => null)
    if (!res.ok) return { ok: false, error: json?.error || `Not saved (HTTP ${res.status}).` }
    const changed = json.collection as CollectionName
    const reload = [...new Set<CollectionName>([changed, 'stockMoves', ...((json.linked as CollectionName[]) || [])])]
    await Promise.all(reload.map((c) => refreshCollection(c)))
    reload.forEach((c) => broadcastRefresh(c))
    return { ok: true }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Could not reach the server. Nothing was saved.' }
  }
}

// ---------------- IDs & React Hooks ----------------

/** Decides a correction request of a locked list. The server applies it and writes the log. */
export async function decideCorrection(lotId: string, requestId: string, approve: boolean): Promise<string | null> {
  try {
    const res = await fetch('/api/corrections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ lotId, requestId, approve }),
    })
    const json = await res.json().catch(() => ({}))
    await Promise.all([refreshCollection('lots'), refreshCollection('beneficiaries'), refreshCollection('activity')])
    return res.ok ? null : json.error || 'The request could not be decided.'
  } catch {
    return 'Could not reach the server. Try again.'
  }
}

export function newId(prefix: string) {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase()
  return `${prefix}-${Date.now().toString(36).toUpperCase()}${rand}`
}

export function nextNumber(existing: string[], prefix: string, width = 4) {
  let max = 0
  for (const s of existing) {
    const m = s?.match(/(\d+)$/)
    if (m) max = Math.max(max, Number(m[1]))
  }
  return `${prefix}-${String(max + 1).padStart(width, '0')}`
}

export function useCollection<T extends { id: string }>(c: CollectionName): T[] {
  return useSyncExternalStore(
    subscribe,
    () => getAll<T>(c),
    () => EMPTY as T[]
  )
}

export function useKey<T>(name: string, fallback: T): T {
  return useSyncExternalStore(
    subscribe,
    () => readKey<T>(name, fallback),
    () => fallback
  )
}

export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
}

export function notifyChange() {
  emit()
}

/** Record a completed action. Nothing is logged when any database write of the same action failed. */
export function logActivity(by: string, entity: string, entityId: string, action: string) {
  void writesConfirmed().then(async (saved) => {
    if (!saved) return
    const entry = { id: newId('ACT'), at: new Date().toISOString(), by, entity, entityId, action }
    const res = await apiUpsert('activity', entry)
    if (!res.ok) {
      console.error('Activity log API error:', res.error)
      return
    }
    setMemoryKey(COLLECTIONS.activity, [res.data || entry, ...getAll<{ id: string }>('activity')].slice(0, 500))
  })
}

export function clearAllUlaData() {
  memoryStore.clear()
  dbStatus = {
    isLoaded: false,
    isSyncing: false,
    error: null,
    lastSyncedAt: null,
    connected: true,
  }
  lastError = null
  emit()
}

// ---------------- Live Database Synchronization ----------------

let syncInFlight: Promise<boolean> | null = null
let pollTimer: ReturnType<typeof setInterval> | null = null
let listenersAttached = false

export async function refreshSettings(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    const res = await fetch('/api/settings', { credentials: 'include', cache: 'no-store' })
    if (!res.ok) return false
    const json = await res.json()
    if (json.data) {
      setMemoryKey('settings', json.data)
    }
    return true
  } catch {
    return false
  }
}

export async function refreshCollection(c: CollectionName): Promise<boolean> {
  if (typeof window === 'undefined') return false
  const started = countOf(c)
  try {
    const res = await fetch(`/api/data/${encodeURIComponent(c)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
    if (!res.ok) return false
    const json = await res.json()
    if (Array.isArray(json.data)) {
      if (!isStale(c, started)) setMemoryKey(COLLECTIONS[c], json.data)
      return true
    }
    return false
  } catch {
    return false
  }
}

export async function syncWithSupabase(force = false): Promise<boolean> {
  if (typeof window === 'undefined') return false
  if (syncInFlight && !force) return syncInFlight
  if (dbStatus.isLoaded && !force && !dbStatus.error) return true

  dbStatus = { ...dbStatus, isSyncing: true }
  emit()
  const started = new Map(writeCount)

  const task = (async () => {
    try {
      const res = await fetch('/api/data/bootstrap', {
        credentials: 'include',
        cache: 'no-store',
      })

      if (res.status === 401) {
        dbStatus = { ...dbStatus, isSyncing: false, connected: true, error: null }
        emit()
        return false
      }

      const json = await res.json().catch(() => null)
      if (!res.ok || !json) {
        dbStatus = {
          ...dbStatus,
          isSyncing: false,
          connected: false,
          error: json?.error || `Database connection error (HTTP ${res.status})`,
        }
        emit()
        return false
      }

      // Database is the single source of truth — always mirror exact server state (including empty arrays)
      if (json.settings) {
        memoryStore.set('settings', json.settings)
      }
      if (json.collections && typeof json.collections === 'object') {
        for (const c of Object.keys(COLLECTIONS) as CollectionName[]) {
          if (Array.isArray(json.collections[c]) && !isStale(c, started.get(c) || 0)) {
            memoryStore.set(COLLECTIONS[c], json.collections[c])
          }
        }
      }

      dbStatus = {
        isLoaded: true,
        isSyncing: false,
        connected: true,
        error: json.errors ? `Partial sync issues: ${Object.keys(json.errors).join(', ')}` : null,
        lastSyncedAt: json.syncedAt || new Date().toISOString(),
      }
      lastError = null
      emit()
      return true
    } catch (err: any) {
      dbStatus = {
        ...dbStatus,
        isSyncing: false,
        connected: false,
        error: err?.message || 'Unable to connect to the server database.',
      }
      emit()
      return false
    } finally {
      syncInFlight = null
    }
  })()

  syncInFlight = task
  return task
}

function handleVisibilityOrFocus() {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    void syncWithSupabase(true)
  }
}

export function startRealtimeSync(intervalMs = 15_000) {
  if (typeof window === 'undefined') return
  getChannel()
  void syncWithSupabase(true)

  if (!pollTimer) {
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && !syncInFlight) {
        void syncWithSupabase(true)
      }
    }, intervalMs)
  }

  if (!listenersAttached) {
    window.addEventListener('focus', handleVisibilityOrFocus)
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    listenersAttached = true
  }
}

export function stopRealtimeSync() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  if (typeof window !== 'undefined' && listenersAttached) {
    window.removeEventListener('focus', handleVisibilityOrFocus)
    document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
    listenersAttached = false
  }
  clearAllUlaData()
}
