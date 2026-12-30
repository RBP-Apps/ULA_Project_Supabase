'use client'

// Shared building blocks for the ULA modules. Styling comes from globals.css + app/ula.css.

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  X,
  Upload,
  Camera,
  Eye,
  Trash2,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Info,
  MapPin,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Check,
  Inbox,
  Calendar,
  LucideIcon,
} from 'lucide-react'
import { useAllowedPages } from './users/roles'
import type { FileRef } from '@/lib/ula/types'
import { saveFile, deleteFile, openFile, getFileBlob, formatSize } from '@/lib/ula/files'
import { indiaDay, fmtDateTime } from '@/lib/ula/workflow'
import { onMutationError, useCollection, writesConfirmed } from '@/lib/ula/storage'
import { useAuth } from '@/lib/auth-context'
import { CameraCapture, type PhotoPlace } from './CameraCapture'
import { getAllowedTabsForPage, isTabPermitted } from '@/lib/permissions'

// ---------------- toasts ----------------

type ToastKind = 'success' | 'error' | 'info'
interface ToastMsg {
  id: number
  kind: ToastKind
  text: string
}
let toasts: ToastMsg[] = []
const toastListeners = new Set<() => void>()
let toastSeq = 0

export function toast(text: string, kind: ToastKind = 'success') {
  const id = ++toastSeq
  toasts = [...toasts, { id, kind, text }]
  toastListeners.forEach((l) => l())
  // Error popups stay centered on screen until the user explicitly dismisses them
  if (kind !== 'error') {
    setTimeout(() => {
      toasts = toasts.filter((t) => t.id !== id)
      toastListeners.forEach((l) => l())
    }, 3500)
  }
}

function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id)
  toastListeners.forEach((l) => l())
}

const EMPTY_TOASTS: ToastMsg[] = []

function formatFriendlyError(raw: string): { issue: string; reason: string; action: string } {
  const text = (raw || '').trim()
  const lower = text.toLowerCase()

  if (lower.includes('material ready not sent')) {
    return {
      issue: 'Dispatch plan cannot be saved yet because Material Ready has not been sent for this lot.',
      reason: 'Purchase / Stores must confirm that stock covers this lot before dispatch planning begins.',
      action: 'Open Material Planning & Purchase → Material Ready tab → click "Send Material Ready" for this lot, then come back and save the dispatch plan.',
    }
  }
  if (lower.includes('not yet commissioned or dropped')) {
    return {
      issue: 'This Work Order cannot be closed yet.',
      reason: text,
      action: 'Open the View (eye) icon on this Work Order to check which site is pending, and complete all stages up to Commissioned (or mark it Dropped if ineligible).',
    }
  }
  if (lower.includes('already dispatched')) {
    return {
      issue: 'This dispatched site cannot be removed or declined.',
      reason: text,
      action: 'Material has already been dispatched to this site. Complete the receiving and installation workflow instead.',
    }
  }
  if (lower.includes('row-level security')) {
    return {
      issue: 'Database security blocked this change.',
      reason: text,
      action: 'Ask your administrator to verify the Supabase RLS policy or server service-role key, then try again.',
    }
  }
  const notNullMatch = text.match(/null value in column "([^"]+)"/i)
  if (notNullMatch) {
    const fieldName = notNullMatch[1].replace(/_/g, ' ')
    return {
      issue: 'This record was not saved.',
      reason: `Required information is missing (${fieldName}).`,
      action: 'Complete the form and save again. If every field is filled, share this message with your administrator.',
    }
  }
  if (lower.includes('foreign key constraint')) {
    return {
      issue: 'This record is linked to another record.',
      reason: text,
      action: 'Make sure the linked parent record (Lot, Work Order, or IP) exists first, or unlink dependent sites before deleting.',
    }
  }
  if (lower.includes('schema cache') || lower.includes('schema update required') || /could not find the .+ column/i.test(text)) {
    return {
      issue: 'Database update is required.',
      reason: text,
      action: 'Run the latest SQL migration file in Supabase SQL Editor, then refresh and retry.',
    }
  }
  if (lower.includes('duplicate') || lower.includes('already exists') || lower.includes('already registered')) {
    return {
      issue: 'Duplicate value is not allowed.',
      reason: text,
      action: 'Check the existing record or enter a unique value before saving again.',
    }
  }
  if (/\blist\b.*\bis locked\b/.test(lower)) {
    return {
      issue: 'This beneficiary list is locked.',
      reason: text,
      action: 'Direct edits or deletions are disabled for locked records. On the lot page use Request correction or Request addition; another authorised person approves it.',
    }
  }
  if (lower.includes('survey or dispatch data')) {
    return {
      issue: 'This record cannot be deleted.',
      reason: text,
      action: 'Because work has already started on one or more sites, edit or decline the record instead of deleting it.',
    }
  }
  if (lower.includes('unauthorized') || lower.includes('http 401')) {
    return {
      issue: 'Your login session has expired.',
      reason: 'The server could not verify your active session.',
      action: 'Please sign out, sign in again, and retry your action.',
    }
  }
  if (lower.includes('permission denied') || lower.includes('http 403')) {
    return {
      issue: 'You do not have permission for this action.',
      reason: text,
      action: 'Contact your administrator if you need access to this page, tab, or action.',
    }
  }
  if (lower.includes('failed to fetch') || lower.includes('network') || lower.includes('connection failed')) {
    return {
      issue: 'Unable to reach the server.',
      reason: 'Your internet connection or server may be temporarily unavailable.',
      action: 'Check your connection and click Retry / Save again in a few seconds.',
    }
  }

  return {
    issue: 'Could not complete this request.',
    reason: text || 'An unexpected error occurred.',
    action: 'Please check the entered details and try again. If the problem continues, share this message with your administrator.',
  }
}

export function Toaster() {
  useEffect(() => {
    return onMutationError((msg) => {
      toast(msg, 'error')
    })
  }, [])
  const list = useSyncExternalStore(
    (l) => {
      toastListeners.add(l)
      return () => {
        toastListeners.delete(l)
      }
    },
    () => toasts,
    () => EMPTY_TOASTS
  )

  const errors = list.filter((t) => t.kind === 'error')
  const activeError = errors[errors.length - 1] || null
  const nonErrors = list.filter((t) => t.kind !== 'error')

  useEffect(() => {
    if (!activeError) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissToast(activeError.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeError])

  return (
    <>
      {nonErrors.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {nonErrors.map((t) => (
            <div key={t.id} className={`toast ${t.kind}`}>
              {t.kind === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Info className="w-4 h-4 shrink-0" />}
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      )}

      {activeError && (() => {
        const info = formatFriendlyError(activeError.text)
        return (
          <div
            className="center-error-backdrop"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="center-error-title"
            onMouseDown={() => dismissToast(activeError.id)}
          >
            <div className="center-error-modal" onMouseDown={(e) => e.stopPropagation()}>
              <div className="center-error-icon">
                <AlertTriangle className="w-9 h-9" />
              </div>
              <h2 id="center-error-title">Action Cannot Be Completed</h2>
              <div className="center-error-structured">
                <div className="ce-row">
                  <span className="ce-label">Issue</span>
                  <p>{info.issue}</p>
                </div>
                <div className="ce-row">
                  <span className="ce-label">Reason</span>
                  <p>{info.reason}</p>
                </div>
                <div className="ce-row ce-row-action">
                  <span className="ce-label">What to do</span>
                  <p>{info.action}</p>
                </div>
              </div>
              {errors.length > 1 && (
                <small className="center-error-more">+{errors.length - 1} more issue(s)</small>
              )}
              <button
                type="button"
                className="center-error-btn"
                autoFocus
                onClick={() => dismissToast(activeError.id)}
              >
                OK, Got It
              </button>
            </div>
          </div>
        )
      })()}
    </>
  )
}

/** Show the success message only after the database has accepted every write of this action.
 *  A rejected write shows its own error through the Toaster. */
export function reportSave(ok: boolean, successText: string) {
  if (ok)
    void writesConfirmed().then((saved) => {
      if (saved) toast(successText, 'success')
    })
  else toast('Save failed: database rejected or could not be reached. Nothing was changed.', 'error')
  return ok
}

export function confirmAction(message: string) {
  return typeof window !== 'undefined' && window.confirm(message)
}

/** Login id of the signed-in user, as the server stamps it on records. */
export function useUserId(): string | undefined {
  return useAuth().user?.id
}

export function useUserName() {
  const { user } = useAuth()
  return user?.name || 'Unknown user'
}

// ---------------- layout ----------------

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string
  title: string
  description: string
  actions?: React.ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">
          <span className="live-dot" />
          {eyebrow}
        </span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="heading-actions">{actions}</div>}
    </div>
  )
}

export function MiniStat({
  label,
  value,
  hint,
  tone,
  active,
  onClick,
}: {
  label: string
  value: React.ReactNode
  hint?: string
  tone?: 'good' | 'warn' | 'bad'
  active?: boolean
  onClick?: () => void
}) {
  const cls = `mini-stat ${tone || ''} ${active ? 'active' : ''}`
  const body = (
    <>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </>
  )
  return onClick ? (
    <button type="button" className={cls} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  counts,
}: {
  tabs: readonly T[]
  value: T
  onChange: (t: T) => void
  counts?: Partial<Record<T, number>>
}) {
  const pathname = usePathname()
  const { user } = useAuth()
  const allowedPages = useAllowedPages()

  // Live tab-level filtering directly from DB-synced permissions (zero browser storage)
  const visibleTabs = useMemo(
    () => getAllowedTabsForPage(pathname || '/', tabs, allowedPages, user?.isAdmin),
    [pathname, tabs, allowedPages, user?.isAdmin]
  )

  // Automatically switch to ?tab=... deep-link tab when permitted (e.g. from red ProcessActionButton)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const qTab = new URLSearchParams(window.location.search).get('tab')
    if (qTab && visibleTabs.includes(qTab as T) && value !== qTab) {
      onChange(qTab as T)
    }
    // Run only when pathname or visibleTabs changes so manual user tab clicks always win
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, visibleTabs.join('|')])

  // Automatically switch to the first authorized tab if current tab is restricted
  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.includes(value)) {
      onChange(visibleTabs[0])
    }
  }, [visibleTabs, value, onChange])

  // Automatically detect the next recommended tab: first permitted tab with pending count > 0 that isn't currently active
  const nextTab = useMemo(() => {
    if (!counts) return null
    for (const t of visibleTabs) {
      if (t !== value && (counts[t] ?? 0) > 0 && !/dropped|rejected|history|all|closed/i.test(String(t))) {
        return t
      }
    }
    return null
  }, [visibleTabs, value, counts])

  if (visibleTabs.length === 0) {
    return (
      <div className="gate-box bad" role="alert" style={{ marginBottom: 14 }}>
        <strong>No tabs on this page are enabled for your account. Contact your administrator to request tab access.</strong>
      </div>
    )
  }

  return (
    <div className="tab-bar" role="tablist" aria-label="Page workflow tabs">
      {visibleTabs.map((t, idx) => {
        const isActive = value === t
        const count = counts?.[t]
        const hasPending = typeof count === 'number' && count > 0 && !/dropped|closed/i.test(String(t))
        const isDoneZero = typeof count === 'number' && count === 0 && !/dropped|closed/i.test(String(t))
        const isNext = nextTab === t
        return (
          <React.Fragment key={t}>
            {idx > 0 && (
              <span className="tab-arrow" aria-hidden="true">
                →
              </span>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              data-tab-name={t}
              data-next-tab={isNext ? 'true' : undefined}
              className={`tab-btn ${isActive ? 'active' : ''} ${hasPending ? 'has-pending' : ''} ${isDoneZero ? 'is-clear' : ''} ${isNext ? 'is-next' : ''}`}
              onClick={() => onChange(t)}
            >
              <span className="tab-step-num" aria-hidden="true">
                {idx + 1}
              </span>
              <span className="tab-label">{t}</span>
              {counts && count !== undefined && (
                <b className={`tab-count ${hasPending ? 'pending' : isDoneZero ? 'zero' : ''}`}>
                  {count}
                </b>
              )}
              {isNext && <em className="tab-next-hint">Next</em>}
            </button>
          </React.Fragment>
        )
      })}
    </div>
  )
}

export function EmptyBlock({
  icon: Icon = Inbox,
  title,
  text,
  action,
}: {
  icon?: LucideIcon
  title: string
  text?: string
  action?: React.ReactNode
}) {
  return (
    <div className="empty-block">
      <Icon className="w-9 h-9 mx-auto text-slate-300" />
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

export function GateBox({ missing, okText, title }: { missing: string[]; okText: string; title?: string }) {
  if (!missing.length)
    return (
      <div className="gate-box ok">
        <strong>
          <CheckCircle2 className="w-4 h-4" /> {okText}
        </strong>
      </div>
    )
  return (
    <div className="gate-box">
      <strong>
        <AlertTriangle className="w-4 h-4" /> {title || `Gate closed — ${new Set(missing).size} item(s) missing`}
      </strong>
      <ul>
        {[...new Set(missing)].map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </div>
  )
}

export function NoteBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="note-banner">
      <Info className="w-4 h-4 shrink-0 mt-px" />
      <div>{children}</div>
    </div>
  )
}

/** Link to a tab of Settings, or a plain text for someone who cannot open Settings. */
export function SettingsLink({ tab }: { tab: 'General & SLA' | 'Areas' }) {
  const { user } = useAuth()
  const allowed = useAllowedPages()
  if (!isTabPermitted('/settings', tab, allowed, user?.isAdmin)) return <>Ask the Director to set it in Settings › {tab}.</>
  return (
    <Link href={`/settings?tab=${encodeURIComponent(tab)}`} className="underline font-semibold">
      Open Settings › {tab}
    </Link>
  )
}

// ---------------- modal / drawer ----------------

export function Modal({
  title,
  eyebrow,
  subtitle,
  onClose,
  children,
  footer,
  size = 'normal',
  drawer = false,
  onSubmit,
}: {
  title: string
  eyebrow?: string
  subtitle?: string
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
  size?: 'narrow' | 'normal' | 'wide'
  drawer?: boolean
  onSubmit?: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const panelCls = `drawer-panel ${drawer ? 'ula-drawer' : `ula-modal ${size === 'normal' ? '' : size}`}`
  const inner = (
    <>
      <div className="drawer-header">
        <div>
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="form-scroll">{children}</div>
      {footer && <div className="drawer-footer">{footer}</div>}
    </>
  )
  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      {onSubmit ? (
        <form
          className={panelCls}
          onMouseDown={(e) => e.stopPropagation()}
          onSubmit={(e) => {
            e.preventDefault()
            onSubmit()
          }}
          noValidate
        >
          {inner}
        </form>
      ) : (
        <div className={panelCls} onMouseDown={(e) => e.stopPropagation()}>
          {inner}
        </div>
      )}
    </div>
  )
}

export function FormSection({ title, icon: Icon, children, aside }: { title: string; icon?: LucideIcon; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="form-section">
      <div className="form-section-title" style={{ justifyContent: 'space-between' }}>
        <div className="row">
          {Icon && <Icon className="w-4 h-4 text-teal-600" />}
          <h3>{title}</h3>
        </div>
        {aside}
      </div>
      {children}
    </div>
  )
}

// ---------------- form fields ----------------

interface BaseFieldProps {
  label: string
  required?: boolean
  hint?: string
  error?: string
  span2?: boolean
  disabled?: boolean
}

function FieldWrap({ label, required, hint, error, span2, children }: BaseFieldProps & { children: React.ReactNode }) {
  return (
    <label className={`field ${span2 ? 'span-2' : ''}`}>
      <span>
        {label}
        {required && ' *'}
      </span>
      {children}
      {error ? <small className="err">{error}</small> : hint ? <small className="hint">{hint}</small> : null}
    </label>
  )
}

export function TextField(p: BaseFieldProps & { value: string; onChange: (v: string) => void; placeholder?: string; type?: string; maxLength?: number }) {
  return (
    <FieldWrap {...p}>
      <input type={p.type || 'text'} value={p.value ?? ''} placeholder={p.placeholder} maxLength={p.maxLength} disabled={p.disabled} onChange={(e) => p.onChange(e.target.value)} />
    </FieldWrap>
  )
}

export function NumberField(p: BaseFieldProps & { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; placeholder?: string }) {
  // While the box is cleared (or only a minus is typed) the value counts as 0 but the box stays empty
  const [cleared, setCleared] = useState(false)
  return (
    <FieldWrap {...p}>
      <input
        type="number"
        value={!cleared && (p.value === 0 || p.value) ? String(p.value) : ''}
        min={p.min}
        max={p.max}
        step={p.step ?? 'any'}
        placeholder={p.placeholder}
        disabled={p.disabled}
        onChange={(e) => {
          setCleared(e.target.value === '')
          p.onChange(e.target.value === '' ? 0 : Number(e.target.value))
        }}
        onBlur={() => setCleared(false)}
      />
    </FieldWrap>
  )
}

export function DateField(p: BaseFieldProps & { value: string; onChange: (v: string) => void; min?: string; max?: string }) {
  return (
    <FieldWrap {...p}>
      <input type="date" value={p.value || ''} min={p.min} max={p.max} disabled={p.disabled} onChange={(e) => p.onChange(e.target.value)} />
    </FieldWrap>
  )
}

export function SelectField(
  p: BaseFieldProps & {
    value: string
    onChange: (v: string) => void
    options: (string | { value: string; label: string })[]
    placeholder?: string
    searchPlaceholder?: string
  }
) {
  return <SearchableSelectField {...p} />
}

export function SearchableSelectField(
  p: BaseFieldProps & {
    value: string
    onChange: (v: string) => void
    options: (string | { value: string; label: string })[]
    placeholder?: string
    searchPlaceholder?: string
  }
) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlight, setHighlight] = useState(0)
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxHeight: number; up: boolean } | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const normalized = useMemo(
    () => p.options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)),
    [p.options]
  )

  const selectedLabel = useMemo(() => {
    if (!p.value) return ''
    return normalized.find((o) => o.value === p.value)?.label || p.value
  }, [normalized, p.value])

  const filtered = useMemo(() => {
    const t = query.trim().toLowerCase()
    if (!t) return normalized
    return normalized.filter((o) => o.label.toLowerCase().includes(t) || o.value.toLowerCase().includes(t))
  }, [normalized, query])

  const updatePos = () => {
    const el = triggerRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const spaceBelow = window.innerHeight - r.bottom - 12
    const spaceAbove = r.top - 12
    const desired = 260
    const up = spaceBelow < 180 && spaceAbove > spaceBelow
    const maxHeight = Math.max(140, Math.min(desired, up ? spaceAbove : spaceBelow))
    setPos({
      top: up ? r.top - 4 : r.bottom + 4,
      left: r.left,
      width: r.width,
      maxHeight,
      up,
    })
  }

  useEffect(() => {
    if (!open) return
    updatePos()
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 0)

    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    const onScrollOrResize = () => updatePos()

    document.addEventListener('mousedown', onOutside)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', onScrollOrResize)
    window.addEventListener('scroll', onScrollOrResize, true)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('mousedown', onOutside)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', onScrollOrResize)
      window.removeEventListener('scroll', onScrollOrResize, true)
    }
  }, [open])

  useEffect(() => {
    setHighlight(0)
  }, [query, open])

  const pick = (val: string) => {
    p.onChange(val)
    setOpen(false)
    setQuery('')
    triggerRef.current?.focus()
  }

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlight((h) => (filtered.length ? (h + 1) % filtered.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight((h) => (filtered.length ? (h - 1 + filtered.length) % filtered.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (filtered[highlight]) pick(filtered[highlight].value)
    }
  }

  return (
    <div className={`field ${p.span2 ? 'span-2' : ''}`}>
      <span
        onClick={() => {
          if (!p.disabled) triggerRef.current?.focus()
        }}
      >
        {p.label}
        {p.required && ' *'}
      </span>
      <div className={`ss-wrap ${p.disabled ? 'disabled' : ''}`}>
        <button
          ref={triggerRef}
          type="button"
          className={`ss-trigger ${open ? 'open' : ''} ${!p.value ? 'placeholder' : ''}`}
          disabled={p.disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => {
            if (p.disabled) return
            setQuery('')
            setOpen((v) => !v)
          }}
        >
          <span className="ss-value">{selectedLabel || p.placeholder || 'Select…'}</span>
          <span className="ss-icons">
            {p.value && !p.disabled && (
              <span
                role="button"
                tabIndex={-1}
                className="ss-clear"
                title="Clear selection"
                aria-label="Clear selection"
                onClick={(e) => {
                  e.stopPropagation()
                  p.onChange('')
                }}
              >
                <X className="w-3.5 h-3.5" />
              </span>
            )}
            <ChevronDown className={`w-4 h-4 ss-chevron ${open ? 'rot' : ''}`} />
          </span>
        </button>

        {open &&
          pos &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={menuRef}
              className="ss-menu"
              style={{
                top: pos.up ? undefined : pos.top,
                bottom: pos.up ? window.innerHeight - pos.top : undefined,
                left: pos.left,
                width: pos.width,
                maxHeight: pos.maxHeight,
              }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="ss-search-box">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder={p.searchPlaceholder || 'Search…'}
                  aria-label={`Search ${p.label}`}
                />
                {query && (
                  <button type="button" className="ss-search-clear" onClick={() => setQuery('')} aria-label="Clear search">
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="ss-list" role="listbox">
                {filtered.length === 0 ? (
                  <div className="ss-empty">No matching options</div>
                ) : (
                  filtered.map((opt, idx) => {
                    const active = opt.value === p.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={`ss-opt ${active ? 'selected' : ''} ${idx === highlight ? 'highlighted' : ''}`}
                        onMouseEnter={() => setHighlight(idx)}
                        onClick={() => pick(opt.value)}
                      >
                        <span className="ss-opt-label">{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0 text-teal-700" />}
                      </button>
                    )
                  })
                )}
              </div>
            </div>,
            document.body
          )}
      </div>
      {p.error ? <small className="err">{p.error}</small> : p.hint ? <small className="hint">{p.hint}</small> : null}
    </div>
  )
}

export function TextArea(p: BaseFieldProps & { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return (
    <FieldWrap {...p}>
      <textarea value={p.value ?? ''} rows={p.rows || 3} placeholder={p.placeholder} disabled={p.disabled} onChange={(e) => p.onChange(e.target.value)} />
    </FieldWrap>
  )
}

export function CheckField({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`check-field ${disabled ? 'disabled' : ''}`}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

// ---------------- files ----------------

export function FileChip({ file, onRemove, disabled }: { file: FileRef; onRemove?: () => void; disabled?: boolean }) {
  return (
    <span className="file-chip" title={`${file.name} · ${formatSize(file.size)} · ${fmtDateTime(file.uploadedAt)}`}>
      <span className="name">{file.name}</span>
      <span className="muted">{formatSize(file.size)}</span>
      {file.lat !== undefined && <MapPin className="w-3 h-3 text-teal-600" aria-label="Geotagged" />}
      <button
        type="button"
        title="View"
        onClick={async () => {
          const ok = await openFile(file)
          if (!ok) toast('This file could not be loaded from server storage.', 'error')
        }}
      >
        <Eye className="w-3.5 h-3.5" />
      </button>
      {onRemove && !disabled && (
        <button type="button" title="Remove" onClick={onRemove}>
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </span>
  )
}

/** Single document upload with view / replace / remove. Files go to server storage via /api/files. */
export function FileField({
  label,
  value,
  onChange,
  accept = ['.pdf', 'image/'],
  required,
  hint,
  disabled,
  span2,
}: {
  label: string
  value?: FileRef
  onChange: (f: FileRef | undefined) => void
  accept?: string[]
  required?: boolean
  hint?: string
  disabled?: boolean
  span2?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const acceptAttr = accept.map((a) => (a.endsWith('/') ? `${a}*` : a)).join(',')
  const pick = async (file?: File) => {
    if (!file) return
    setBusy(true)
    try {
      const ref = await saveFile(file, { accept })
      if (value) await deleteFile(value.id)
      onChange(ref)
      toast(`${file.name} attached`, 'success')
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={`field ${span2 ? 'span-2' : ''}`}>
      <span>
        {label}
        {required && ' *'}
      </span>
      {value ? (
        <div className="row">
          <FileChip
            file={value}
            disabled={disabled}
            onRemove={() => {
              if (!confirmAction(`Remove ${value.name}?`)) return
              deleteFile(value.id)
              onChange(undefined)
            }}
          />
          {!disabled && (
            <label className="outline-btn btn-sm" style={{ position: 'relative' }}>
              <RefreshCw className="w-3 h-3" /> Replace
              <input type="file" accept={acceptAttr} style={{ position: 'absolute', inset: 0, opacity: 0 }} onChange={(e) => pick(e.target.files?.[0])} />
            </label>
          )}
        </div>
      ) : (
        <div className="upload-box" aria-disabled={disabled}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-slate-400" />}
          <span>{busy ? 'Saving…' : disabled ? 'Not uploaded' : 'Choose file…'}</span>
          {!disabled && <input type="file" accept={acceptAttr} onChange={(e) => pick(e.target.files?.[0])} />}
        </div>
      )}
      {hint && <small className="hint">{hint}</small>}
    </div>
  )
}

function useObjectUrl(id?: string, link?: string) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    let u: string | null = null
    if (id)
      getFileBlob({ id, url: link }).then((b) => {
        if (!alive || !b) return
        u = URL.createObjectURL(b)
        setUrl(u)
      })
    return () => {
      alive = false
      if (u) URL.revokeObjectURL(u)
      setUrl(null)
    }
  }, [id, link])
  return url
}

export function Thumb({ file }: { file: FileRef }) {
  const url = useObjectUrl(file.type.startsWith('image/') ? file.id : undefined, file.url)
  return url ? <img src={url} alt={file.name} /> : <div style={{ height: 90, borderRadius: 5, background: '#eef3f4', display: 'grid', placeItems: 'center' }}>{file.name.split('.').pop()?.toUpperCase()}</div>
}

/** Opens the app camera. There is no file input, so a gallery picture cannot be chosen. */
function PhotoInput({ onPhoto, label, title, check }: { onPhoto: (f: FileRef) => void; label: string; title: string; check?: (at: PhotoPlace) => string | null }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="outline-btn btn-sm" style={{ justifyContent: 'center' }} onClick={() => setOpen(true)}>
        <Camera className="w-3 h-3" /> {label}
      </button>
      {open && createPortal(<CameraCapture title={title} check={check} onDone={onPhoto} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

function PhotoMeta({ file }: { file: FileRef }) {
  return (
    <span className="meta">
      {fmtDateTime(file.uploadedAt)}
      {file.lat !== undefined ? ` · ${file.lat.toFixed(5)}, ${file.lng?.toFixed(5)}` : ' · no GPS'}
    </span>
  )
}

/** Fixed photo list (one slot per required photo). */
export function PhotoSlots({
  slots,
  labelOf = (s) => s,
  value,
  onChange,
  disabled,
  check,
}: {
  slots: string[]
  /** Wording of a slot, when it differs from the name it is stored under */
  labelOf?: (slot: string) => string
  /** Refuses a photo taken at the wrong place, before it is saved */
  check?: (at: PhotoPlace) => string | null
  value: Record<string, FileRef | undefined>
  onChange: (next: Record<string, FileRef | undefined>) => void
  disabled?: boolean
}) {
  const take = (slot: string, ref: FileRef) => {
    const old = value[slot]
    if (old) void deleteFile(old.id)
    onChange({ ...value, [slot]: ref })
  }
  return (
    <div className="photo-grid">
      {slots.map((s) => {
        const f = value[s]
        return (
          <div key={s} className={`photo-slot ${f ? 'filled' : ''}`}>
            <span className="label">{labelOf(s)}</span>
            {f ? (
              <>
                <Thumb file={f} />
                <PhotoMeta file={f} />
                {!disabled && (
                  <div className="row">
                    <PhotoInput label="Retake" title={s} check={check} onPhoto={(f2) => take(s, f2)} />
                    <button
                      type="button"
                      className="outline-btn btn-sm"
                      onClick={() => {
                        if (!confirmAction(`Remove photo "${s}"?`)) return
                        deleteFile(f.id)
                        onChange({ ...value, [s]: undefined })
                      }}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </>
            ) : disabled ? (
              <span className="muted">Not captured</span>
            ) : (
              <PhotoInput label="Capture" title={s} check={check} onPhoto={(f2) => take(s, f2)} />
            )}
          </div>
        )
      })}
    </div>
  )
}

/** Open-ended photo list (e.g. survey photos, damage photos). */
/**
 * Asks for a reason inside the app instead of a browser prompt. `ask` gives the text, or null when
 * cancelled; the second value is the window itself, to be placed in the page.
 */
export function useReason(): [ask: (title: string, label?: string) => Promise<string | null>, window: React.ReactNode] {
  const [open, setOpen] = useState<{ title: string; label: string; done: (v: string | null) => void } | null>(null)
  const ask = (title: string, label = 'Reason') => new Promise<string | null>((done) => setOpen({ title, label, done }))
  const finish = (v: string | null) => {
    open?.done(v)
    setOpen(null)
  }
  return [ask, open && <ReasonModal key={open.title} title={open.title} label={open.label} onDone={finish} />]
}

function ReasonModal({ title, label, onDone }: { title: string; label: string; onDone: (v: string | null) => void }) {
  const [text, setText] = useState('')
  const [tried, setTried] = useState(false)
  const blank = !text.trim()
  return (
    <Modal
      size="narrow"
      title={title}
      onClose={() => onDone(null)}
      onSubmit={() => (blank ? setTried(true) : onDone(text.trim()))}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={() => onDone(null)}>
            Cancel
          </button>
          <button type="submit" className="primary-btn">
            Save
          </button>
        </>
      }
    >
      <TextArea label={label} required value={text} onChange={setText} />
      {tried && blank && (
        <small className="err" role="alert">
          {label} is required
        </small>
      )}
    </Modal>
  )
}

export function PhotoList({
  value,
  onChange,
  disabled,
  min,
  check,
}: {
  /** Refuses a photo taken at the wrong place, before it is saved */
  check?: (at: PhotoPlace) => string | null
  value: FileRef[]
  onChange: (next: FileRef[]) => void
  disabled?: boolean
  min?: number
}) {
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="photo-grid">
        {value.map((f) => (
          <div key={f.id} className="photo-slot filled">
            <Thumb file={f} />
            <PhotoMeta file={f} />
            {!disabled && (
              <button
                type="button"
                className="outline-btn btn-sm"
                onClick={() => {
                  if (!confirmAction('Remove this photo?')) return
                  deleteFile(f.id)
                  onChange(value.filter((x) => x.id !== f.id))
                }}
              >
                <Trash2 className="w-3 h-3" /> Remove
              </button>
            )}
          </div>
        ))}
        {!disabled && (
          <div className="photo-slot" style={{ justifyContent: 'center', alignItems: 'center' }}>
            <PhotoInput label="Capture photo" title="Take a site photo" check={check} onPhoto={(ref) => onChange([...value, ref])} />
          </div>
        )}
      </div>
      {min !== undefined && (
        <small className="muted">
          {value.length} of minimum {min} photos captured
        </small>
      )}
    </div>
  )
}

// ---------------- tables ----------------

export function usePaged<T>(rows: T[], pageSize = 25) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const current = Math.min(page, pages)
  const slice = useMemo(() => rows.slice((current - 1) * pageSize, current * pageSize), [rows, current, pageSize])
  return { slice, page: current, pages, setPage, total: rows.length, pageSize }
}

export function Pager({ page, pages, setPage, total, pageSize }: { page: number; pages: number; setPage: (n: number) => void; total: number; pageSize: number }) {
  if (total <= pageSize) return total ? <div className="pager">{total} record(s)</div> : null
  return (
    <div className="pager">
      <span>
        {(page - 1) * pageSize + 1}–{Math.min(total, page * pageSize)} of {total}
      </span>
      <div className="row">
        <button type="button" className="outline-btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="w-3 h-3" />
        </button>
        <span>
          Page {page} / {pages}
        </span>
        <button type="button" className="outline-btn btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page">
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  )
}

export function useSort<T>(rows: T[], initial: { key: string; dir: 1 | -1 }, get: (r: T, key: string) => string | number) {
  const [sort, setSort] = useState(initial)
  const sorted = useMemo(() => {
    return [...rows].sort((a, b) => {
      const va = get(a, sort.key)
      const vb = get(b, sort.key)
      if (va < vb) return -1 * sort.dir
      if (va > vb) return 1 * sort.dir
      return 0
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort])
  const header = (key: string, label: string) => (
    <th className="sortable" onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }))}>
      {label} {sort.key === key ? (sort.dir === 1 ? '▲' : '▼') : ''}
    </th>
  )
  return { sorted, header }
}

export function Chip({ tone, children }: { tone?: 'good' | 'warn' | 'bad' | 'info'; children: React.ReactNode }) {
  return <span className={`chip ${tone || ''}`}>{children}</span>
}

/** Days-left chip: negative = overdue. */
export function DaysChip({ days, doneText }: { days: number; doneText?: string }) {
  if (doneText) return <Chip tone="good">{doneText}</Chip>
  if (days < 0) return <Chip tone="bad">{-days}d overdue</Chip>
  if (days === 0) return <Chip tone="warn">Due today</Chip>
  if (days <= 2) return <Chip tone="warn">{days}d left</Chip>
  return <Chip tone="info">{days}d left</Chip>
}

export function ProgressBar({ pct }: { pct: number }) {
  return (
    <div className="progress-cell">
      <div className="progress-track">
        <div className={`progress-fill ${pct >= 100 ? '' : pct < 50 ? 'bad' : 'risk'}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <span>{pct}%</span>
    </div>
  )
}

// ---------------- shared Serial Number & Register Date helpers (matches ContractList) ----------------

export function isoRegDate(val?: string): string {
  return indiaDay(val)
}

export function fmtRegDate(val?: string): string {
  if (!val) return '—'
  const s = String(val)
  const d = new Date(s.length === 10 ? `${s}T00:00:00` : s)
  if (isNaN(d.getTime())) return s.slice(0, 10)
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function matchesRegDate(val: string | undefined, fromDate: string, toDate: string): boolean {
  if (!fromDate && !toDate) return true
  const d = isoRegDate(val)
  if (!d) return false
  if (fromDate && d < fromDate) return false
  if (toDate && d > toDate) return false
  return true
}

export function sortLatestFirst<T extends { createdAt?: string; id?: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const dc = (b.createdAt || '').localeCompare(a.createdAt || '')
    if (dc !== 0) return dc
    return (b.id || '').localeCompare(a.id || '')
  })
}

export function SerialBadge({ value, fallback }: { value?: string; fallback?: string }) {
  const sn = value || fallback || '—'
  return (
    <button
      type="button"
      onClick={() => {
        if (sn !== '—' && typeof navigator !== 'undefined' && navigator.clipboard) {
          void navigator.clipboard.writeText(sn)
          toast(`Copied ${sn}`, 'info')
        }
      }}
      title="Permanent Unique Serial No. (Click to copy)"
      style={{
        border: '1px solid #bce4dc',
        background: '#eefaf7',
        color: '#0e6f63',
        borderRadius: 6,
        padding: '2px 7px',
        fontSize: 10.5,
        fontWeight: 700,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        cursor: sn === '—' ? 'default' : 'pointer',
        whiteSpace: 'nowrap',
      }}
    >
      {sn}
    </button>
  )
}

export function RegDateCell({ value }: { value?: string }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        fontSize: 11,
        fontWeight: 600,
        color: '#274751',
        whiteSpace: 'nowrap',
      }}
    >
      <Calendar className="w-3 h-3 text-teal-600 shrink-0" />
      <span>{fmtRegDate(value)}</span>
    </span>
  )
}

export function RegDateRangeFilter({
  fromDate,
  toDate,
  onFrom,
  onTo,
  onClear,
}: {
  fromDate: string
  toDate: string
  onFrom: (v: string) => void
  onTo: (v: string) => void
  onClear?: () => void
}) {
  return (
    <>
      <div className="table-filter-group" title="Filter by Register Date">
        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <input
          type="date"
          value={fromDate}
          onChange={(e) => onFrom(e.target.value)}
          aria-label="Registered from date"
          style={{ border: 0, background: 'transparent', fontSize: 11, color: '#3b535d', outline: 'none', width: 112 }}
        />
        <span style={{ fontSize: 10, color: '#94a3b8' }}>to</span>
        <input
          type="date"
          value={toDate}
          onChange={(e) => onTo(e.target.value)}
          aria-label="Registered to date"
          style={{ border: 0, background: 'transparent', fontSize: 11, color: '#3b535d', outline: 'none', width: 112 }}
        />
      </div>
      {onClear && (fromDate || toDate) && (
        <button
          type="button"
          className="outline-btn btn-sm"
          onClick={onClear}
          style={{ fontSize: 10.5, padding: '5px 8px' }}
        >
          Clear Date
        </button>
      )}
    </>
  )
}
