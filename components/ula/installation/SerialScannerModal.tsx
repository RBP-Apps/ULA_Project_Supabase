'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Camera, CheckCircle2, Plus, X, AlertTriangle, RefreshCw } from 'lucide-react'
import { toast } from '../ui'

interface SerialScannerModalProps {
  title?: string
  existingSerials: string[]
  expectedSerials?: string[]
  onAddSerial: (serial: string) => void
  onClose: () => void
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => {
      detect: (source: ImageBitmapSource) => Promise<{ rawValue?: string }[]>
    }
  }
}

export function SerialScannerModal({
  title = 'Scan Module Serials (Camera)',
  existingSerials,
  expectedSerials = [],
  onAddSerial,
  onClose,
}: SerialScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const cooldownRef = useRef<Map<string, number>>(new Map())

  const [cameraError, setCameraError] = useState('')
  const [detectorSupported, setDetectorSupported] = useState(true)
  const [lastScanned, setLastScanned] = useState('')
  const [manualInput, setManualInput] = useState('')
  const [capturedList, setCapturedList] = useState<string[]>([])
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')

  const existingSet = useRef(new Set(existingSerials.map((s) => s.trim().toUpperCase())))
  useEffect(() => {
    existingSet.current = new Set(existingSerials.map((s) => s.trim().toUpperCase()))
  }, [existingSerials])

  const recordSerial = (raw: string) => {
    const clean = raw.trim()
    if (!clean) return
    const upper = clean.toUpperCase()
    const now = Date.now()
    const lastTs = cooldownRef.current.get(upper) || 0
    if (now - lastTs < 2000) return
    cooldownRef.current.set(upper, now)

    if (existingSet.current.has(upper)) {
      toast(`Serial "${clean}" already scanned.`, 'info')
      return
    }
    existingSet.current.add(upper)
    onAddSerial(clean)
    setCapturedList((prev) => [clean, ...prev])
    setLastScanned(clean)
    toast(`Scanned: ${clean}`, 'success')
  }

  useEffect(() => {
    let active = true

    const stopCamera = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
    }

    const startCamera = async () => {
      setCameraError('')
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API is not available in this browser (use HTTPS or localhost).')
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        })
        if (!active) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        const video = videoRef.current
        if (video) {
          video.srcObject = stream
          await video.play().catch(() => undefined)
        }

        if (!('BarcodeDetector' in window) || !window.BarcodeDetector) {
          setDetectorSupported(false)
          return
        }

        let detector: { detect: (source: ImageBitmapSource) => Promise<{ rawValue?: string }[]> }
        try {
          detector = new window.BarcodeDetector({
            formats: ['qr_code', 'code_128', 'code_39', 'code_93', 'ean_13', 'ean_8', 'itf', 'data_matrix'],
          })
        } catch {
          detector = new window.BarcodeDetector()
        }

        const tick = async () => {
          if (!active) return
          const v = videoRef.current
          if (v && v.readyState >= 2) {
            try {
              const codes = await detector.detect(v)
              for (const code of codes) {
                if (code.rawValue) recordSerial(code.rawValue)
              }
            } catch {
              /* ignore single frame decode errors */
            }
          }
          rafRef.current = requestAnimationFrame(() => void tick())
        }
        rafRef.current = requestAnimationFrame(() => void tick())
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Camera permission denied.'
        setCameraError(`Unable to open camera: ${msg}`)
      }
    }

    void startCamera()
    return () => {
      active = false
      stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing])

  const addManual = () => {
    const clean = manualInput.trim()
    if (!clean) return
    recordSerial(clean)
    setManualInput('')
  }

  return (
    <div
      className="drawer-backdrop"
      style={{ zIndex: 1200, alignItems: 'center', justifyContent: 'center', padding: 16 }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 520,
          overflow: 'hidden',
          borderRadius: 14,
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.35)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Camera className="w-4 h-4 text-teal-600" />
            <strong style={{ fontSize: 14, color: '#0f172a' }}>{title}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="outline-btn btn-sm"
              title="Switch camera"
              onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Flip
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close scanner">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '4 / 3',
              background: '#0f172a',
              borderRadius: 10,
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {cameraError ? (
              <div style={{ color: '#fecaca', padding: 16, textAlign: 'center', fontSize: 12 }}>
                <AlertTriangle className="w-6 h-6 mx-auto mb-2" />
                <div>{cameraError}</div>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: '18% 12%',
                    border: '2px solid #2dd4bf',
                    borderRadius: 10,
                    boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.35)',
                    pointerEvents: 'none',
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    bottom: 8,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: 'rgba(15,23,42,0.75)',
                    color: '#fff',
                    fontSize: 11,
                    padding: '3px 10px',
                    borderRadius: 999,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {detectorSupported
                    ? 'Point camera at module barcode / QR code'
                    : 'Auto-scan unsupported in this browser — enter serial below'}
                </span>
              </>
            )}
          </div>

          {!detectorSupported && (
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Use Chrome/Edge (Android or Desktop) for automatic barcode/QR scanning, or type serial below while viewing it in the camera.</span>
            </div>
          )}

          {lastScanned && (
            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Last scanned: <strong style={{ fontFamily: 'monospace' }}>{lastScanned}</strong>
              </span>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="text-input"
              style={{ flex: 1, fontFamily: 'monospace' }}
              placeholder="Or type / paste serial number…"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addManual()
                }
              }}
            />
            <button type="button" className="outline-btn" onClick={addManual}>
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>

          <div style={{ fontSize: 11, color: '#475569' }}>
            Total captured in this session: <strong>{capturedList.length}</strong>
            {expectedSerials.length > 0 && ` · Dispatched expected: ${expectedSerials.length}`}
            {capturedList.length > 0 && (
              <div
                style={{
                  marginTop: 6,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 4,
                  maxHeight: 68,
                  overflowY: 'auto',
                }}
              >
                {capturedList.map((s) => (
                  <span
                    key={s}
                    style={{
                      fontFamily: 'monospace',
                      fontSize: 10.5,
                      background: '#f0fdfa',
                      color: '#0f766e',
                      border: '1px solid #99f6e4',
                      padding: '2px 7px',
                      borderRadius: 5,
                    }}
                  >
                    {s}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            padding: '10px 14px',
            borderTop: '1px solid #e2e8f0',
            background: '#f8fafc',
          }}
        >
          <button type="button" className="primary-btn" onClick={onClose}>
            Done Scanning
          </button>
        </div>
      </div>
    </div>
  )
}
