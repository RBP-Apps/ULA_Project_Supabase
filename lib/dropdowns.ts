'use client'

// Centralized live in-memory dropdown store synced with /api/dropdowns (zero browser storage).
// Automatically refreshes across components and browser tabs via BroadcastChannel.

import { useEffect, useMemo, useSyncExternalStore } from 'react'
import {
  buildDefaultCatalog,
  type DropdownCatalog,
  type DropdownOption,
} from './dropdown-defaults'

interface StoreState {
  catalog: DropdownCatalog
  loaded: boolean
  loading: boolean
  error: string | null
  migrationRecommended: boolean
}

let state: StoreState = {
  catalog: buildDefaultCatalog(),
  loaded: false,
  loading: false,
  error: null,
  migrationRecommended: false,
}

const listeners = new Set<() => void>()
let inflight: Promise<void> | null = null
let channel: BroadcastChannel | null = null

function emit() {
  listeners.forEach((fn) => fn())
}

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null
  if (!channel) {
    channel = new BroadcastChannel('suryasetu-dropdowns')
    channel.onmessage = () => {
      void refreshDropdowns(true)
    }
  }
  return channel
}

export async function refreshDropdowns(force = false): Promise<void> {
  if (typeof window === 'undefined') return
  if (state.loaded && !force) return
  if (inflight && !force) return inflight

  state = { ...state, loading: true, error: null }
  emit()

  inflight = (async () => {
    try {
      const res = await fetch('/api/dropdowns', { credentials: 'include', cache: 'no-store' })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        if (res.status === 401) {
          state = { ...state, loading: false }
          emit()
          return
        }
        state = { ...state, loading: false, error: j.error || 'Unable to load dropdown settings.' }
        emit()
        return
      }
      const json = await res.json()
      state = {
        catalog: {
          categories: Array.isArray(json.categories) ? json.categories : state.catalog.categories,
          options: Array.isArray(json.options) ? json.options : state.catalog.options,
          storageMode: json.storageMode === 'relational' ? 'relational' : 'settings-fallback',
        },
        loaded: true,
        loading: false,
        error: null,
        migrationRecommended: Boolean(json.migrationRecommended),
      }
      emit()
    } catch (err: any) {
      state = { ...state, loading: false, error: err?.message || 'Network error loading dropdowns.' }
      emit()
    } finally {
      inflight = null
    }
  })()

  return inflight
}

export async function dropdownAction(payload: Record<string, any>): Promise<{ ok: boolean; error?: string; data?: any }> {
  try {
    const res = await fetch('/api/dropdowns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      return { ok: false, error: json.error || `Request failed (HTTP ${res.status})` }
    }
    await refreshDropdowns(true)
    getChannel()?.postMessage({ ts: Date.now() })
    return { ok: true, data: json }
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error.' }
  }
}

export function useDropdownCatalog() {
  const snap = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => {
        listeners.delete(cb)
      }
    },
    () => state,
    () => state
  )

  useEffect(() => {
    getChannel()
    if (!state.loaded && !state.loading) {
      void refreshDropdowns(false)
    }
  }, [])

  return snap
}

/**
 * Returns active options for a category in configured drag-and-drop sequence.
 * Always keeps `currentValue` visible if an existing record uses an option that was later deactivated.
 */
export function useDropdownOptions(
  categoryKey: string,
  currentValue?: string
): { options: { value: string; label: string }[]; raw: DropdownOption[]; loading: boolean } {
  const snap = useDropdownCatalog()
  return useMemo(() => {
    const all = snap.catalog.options
      .filter((o) => o.categoryKey === categoryKey)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label))
    const active = all.filter((o) => o.active)
    const opts = active.map((o) => ({ value: o.value, label: o.label }))
    if (currentValue && !opts.some((o) => o.value === currentValue)) {
      const inactiveMatch = all.find((o) => o.value === currentValue)
      opts.push({
        value: currentValue,
        label: inactiveMatch ? `${inactiveMatch.label} (inactive)` : currentValue,
      })
    }
    return { options: opts, raw: all, loading: snap.loading }
  }, [snap.catalog.options, snap.loading, categoryKey, currentValue])
}
