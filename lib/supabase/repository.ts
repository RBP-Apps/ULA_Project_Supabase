'use client'

// Thin client API wrapper for backend database endpoints.
// Direct browser-to-Supabase database queries have been replaced with authenticated server API calls.

import type { Contract } from '../types'
import type { Settings } from '../ula/types'

export { TABLE_MAP, toDatabaseRecord, fromDatabaseRecord } from '../server/transforms'

export async function fetchCollection<T>(collection: string): Promise<T[]> {
  try {
    const res = await fetch(`/api/data/${encodeURIComponent(collection)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
    if (!res.ok) return []
    const json = await res.json()
    return Array.isArray(json.data) ? (json.data as T[]) : []
  } catch {
    return []
  }
}

export async function upsertRecord<T extends { id: string }>(
  collection: string,
  record: T
): Promise<boolean> {
  try {
    const res = await fetch(`/api/data/${encodeURIComponent(collection)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ record }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function upsertManyRecords<T extends { id: string }>(
  collection: string,
  records: T[]
): Promise<boolean> {
  if (records.length === 0) return true
  try {
    const res = await fetch(`/api/data/${encodeURIComponent(collection)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ records }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function deleteRecord(collection: string, id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/data/${encodeURIComponent(collection)}?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    return res.ok
  } catch {
    return false
  }
}

export async function fetchSettings(): Promise<Settings | null> {
  try {
    const res = await fetch('/api/settings', { credentials: 'include', cache: 'no-store' })
    if (!res.ok) return null
    const json = await res.json()
    return json.data || null
  } catch {
    return null
  }
}

export async function saveSettings(settings: Settings): Promise<boolean> {
  try {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(settings),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function fetchContracts(): Promise<Contract[]> {
  return fetchCollection<Contract>('contracts')
}

export async function saveContract(contract: Contract): Promise<boolean> {
  return upsertRecord('contracts', contract)
}

export async function deleteContract(id: string): Promise<boolean> {
  return deleteRecord('contracts', id)
}

export interface AppUserRow {
  id: string
  name: string
  email: string
  role: string
  entity: string
  mobile?: string
  avatar?: string
  active?: boolean
  ulaRole?: string
  ipId?: string
  allowedPages?: string[]
  isAdmin?: boolean
}

export async function fetchAppUsers(): Promise<AppUserRow[]> {
  const res = await fetch('/api/users', { credentials: 'include', cache: 'no-store' })
  if (!res.ok) {
    const json = await res.json().catch(() => ({}))
    throw new Error(json.error || `Failed to load users (HTTP ${res.status})`)
  }
  const json = await res.json()
  return Array.isArray(json.data) ? (json.data as AppUserRow[]) : []
}

export async function saveAppUser(user: Record<string, any>): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(user),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, error: json.error || `Failed to save user (HTTP ${res.status})` }
    return { ok: true }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Network error while saving user.' }
  }
}

export async function deleteAppUser(email: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/users?email=${encodeURIComponent(email)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, error: json.error || `Failed to delete user (HTTP ${res.status})` }
    return { ok: true }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Network error while deleting user.' }
  }
}
