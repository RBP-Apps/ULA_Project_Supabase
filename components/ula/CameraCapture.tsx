'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Camera, Loader2 } from 'lucide-react'
import { Modal } from './ui'
import { getPosition, saveFile } from '@/lib/ula/files'
import { FIELD_PHOTO_FOLDER } from '@/lib/ula/rules'
import type { FileRef } from '@/lib/ula/types'

export type PhotoPlace = { lat: number; lng: number }

/**
 * Site photos are taken here and nowhere else: the picture comes straight from the live camera, so a
 * file or a screenshot cannot be chosen. Date, time and location are printed on it before it is saved.
 */
export function CameraCapture({ title, check, onDone, onClose }: { title: string; check?: (at: PhotoPlace) => string | null; onDone: (f: FileRef) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let stream: MediaStream | null = null
    let closed = false
    const open = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setError('The camera works only on a secure (https) address. Open the app with https and try again.')
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false })
        if (closed) return stream.getTracks().forEach((t) => t.stop())
        if (video.current) {
          video.current.srcObject = stream
          await video.current.play()
          setReady(true)
        }
      } catch {
        if (!closed) setError('The camera could not be opened. Allow camera access for this site in the browser, then try again.')
      }
    }
    void open()
    return () => {
      closed = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const take = async () => {
    const v = video.current
    if (!v || !v.videoWidth || busy) return
    setBusy(true)
    setError('')
    try {
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1600 / v.videoWidth)
      canvas.width = Math.round(v.videoWidth * scale)
      canvas.height = Math.round(v.videoHeight * scale)
      const g = canvas.getContext('2d')!
      g.drawImage(v, 0, 0, canvas.width, canvas.height)
      const at = await getPosition()
      if (!at) throw new Error('Location is unavailable. Allow location access so the photo can be geotagged.')
      const far = check?.(at)
      if (far) throw new Error(`This photo ${far}. Take it at the site.`)
      const size = Math.max(14, Math.round(canvas.width / 50))
      const text = `${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium' })} IST   ${at.lat.toFixed(6)}, ${at.lng.toFixed(6)}`
      g.fillStyle = 'rgba(0,0,0,0.6)'
      g.fillRect(0, canvas.height - size * 2, canvas.width, size * 2)
      g.fillStyle = '#fff'
      g.font = `${size}px sans-serif`
      g.fillText(text, size / 2, canvas.height - size * 0.65, canvas.width - size)
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
      if (!blob) throw new Error('The photo could not be read from the camera. Try again.')
      const file = new File([blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' })
      onDone(await saveFile(file, { accept: ['image/'], capturedVia: 'camera', geo: at, folder: FIELD_PHOTO_FOLDER }))
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      size="narrow"
      eyebrow="App camera"
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="primary-btn" onClick={() => void take()} disabled={!ready || busy}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />} {busy ? 'Saving…' : 'Take photo'}
          </button>
        </>
      }
    >
      <video ref={video} playsInline muted style={{ width: '100%', borderRadius: 8, background: '#10252d', aspectRatio: '4 / 3', objectFit: 'cover' }} />
      {error ? (
        <div className="gate-box bad" role="alert">
          <strong>{error}</strong>
        </div>
      ) : (
        <small className="muted">Date, time and location are printed on the photo.</small>
      )}
    </Modal>
  )
}
