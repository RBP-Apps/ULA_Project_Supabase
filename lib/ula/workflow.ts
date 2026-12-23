'use client'

// Browser-side settings hooks and downloads. The business rules live in ./workflow-core,
// which is shared with the server so the AI assistant reports the same stages and dates as the UI.

import type { Settings } from './types'
import { readKey, writeKey, useKey, saveSettingsViaApi } from './storage'
import { mergeSettings } from './workflow-core'

export * from './workflow-core'

// ---------------- settings ----------------

let mergedCache: { src: unknown; value: Settings } | null = null

export function getSettings(): Settings {
  const raw = readKey<Partial<Settings> | null>('settings', null)
  if (mergedCache && mergedCache.src === raw) return mergedCache.value
  const value = mergeSettings(raw)
  mergedCache = { src: raw, value }
  return value
}

export function saveSettings(s: Settings): boolean {
  return writeKey('settings', s)
}

export async function saveSettingsAsync(s: Settings): Promise<boolean> {
  const res = await saveSettingsViaApi(s)
  return res.ok
}

export function useSettings(): Settings {
  const raw = useKey<Partial<Settings> | null>('settings', null)
  if (mergedCache && mergedCache.src === raw) return mergedCache.value
  const value = mergeSettings(raw)
  mergedCache = { src: raw, value }
  return value
}

// ---------------- downloads ----------------

/** CSV download built entirely in the browser. */
export function downloadCsv(filename: string, rows: (string | number | undefined)[][]) {
  const esc = (v: string | number | undefined) => {
    const s = v === undefined || v === null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = rows.map((r) => r.map(esc).join(',')).join('\r\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
