'use client'

// Files (photos, PDFs, documents) are stored strictly on the server via /api/files (Supabase Storage).
// NO IndexedDB or local browser file persistence is used.

import type { FileRef } from './types'

export const STORAGE_BUCKET = 'ula-files'
export const MAX_FILE_MB = 15

export interface SaveOptions {
  accept?: string[]
  maxMb?: number
  capturedVia?: 'camera' | 'upload'
  geo?: { lat: number; lng: number }
  folder?: string
}

export function validateFile(file: File, opts: SaveOptions = {}): string | null {
  const max = opts.maxMb ?? MAX_FILE_MB
  if (file.size > max * 1024 * 1024) return `${file.name} is larger than ${max} MB.`
  if (opts.accept && opts.accept.length) {
    const name = file.name.toLowerCase()
    const ok = opts.accept.some((a) =>
      a.startsWith('.') ? name.endsWith(a) : file.type.startsWith(a)
    )
    if (!ok) return `${file.name} is not an allowed file type (${opts.accept.join(', ')}).`
  }
  return null
}

/** Upload a file through the authenticated backend API (/api/files). */
export async function saveFile(file: File, opts: SaveOptions = {}): Promise<FileRef> {
  const err = validateFile(file, opts)
  if (err) throw new Error(err)

  const formData = new FormData()
  formData.append('file', file)
  if (opts.folder) formData.append('folder', opts.folder)
  if (opts.capturedVia === 'camera') formData.append('source', 'camera')

  const res = await fetch('/api/files', {
    method: 'POST',
    credentials: 'include',
    body: formData,
  })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.id) {
    throw new Error(json?.error || `File upload failed (HTTP ${res.status}).`)
  }

  return {
    id: json.id,
    name: json.name || file.name,
    size: json.size || file.size,
    type: json.type || file.type || 'application/octet-stream',
    uploadedAt: json.uploadedAt || new Date().toISOString(),
    url: json.url,
    capturedVia: opts.capturedVia || 'upload',
    ...(opts.geo ? { lat: opts.geo.lat, lng: opts.geo.lng } : {}),
  }
}

export async function getFileBlob(file: Pick<FileRef, 'id' | 'url'>): Promise<Blob | undefined> {
  try {
    // The link in the record carries this user's permission to open the file
    const res = await fetch(file.url?.startsWith('/api/files') ? file.url : `/api/files?path=${encodeURIComponent(file.id)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
    if (!res.ok) return undefined
    return await res.blob()
  } catch {
    return undefined
  }
}

export async function deleteFile(id: string): Promise<void> {
  try {
    await fetch(`/api/files?path=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
  } catch (e) {
    console.error('Could not delete file from server storage', e)
  }
}

/** Open a stored file through its authenticated server URL. */
export async function openFile(ref: FileRef): Promise<boolean> {
  const url = ref.url?.startsWith('/api/files') || ref.url?.startsWith('http')
    ? ref.url
    : ref.id
    ? `/api/files?path=${encodeURIComponent(ref.id)}`
    : ''
  if (!url) return false
  window.open(url, '_blank', 'noopener')
  return true
}

/** Current GPS position, or null if unavailable / denied (15 s timeout). */
export function getPosition(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 }
    )
  })
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
