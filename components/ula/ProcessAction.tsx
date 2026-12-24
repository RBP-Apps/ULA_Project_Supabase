'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  LockKeyhole,
  User,
  Calendar,
  X,
  Zap,
} from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { useMyRole } from '@/components/ula/users/roles'
import {
  useBeneficiaries,
  useContracts,
  useDispatches,
  useLots,
  usePurchaseOrders,
  useWorkOrders,
} from '@/lib/ula/data'
import { useCollection } from '@/lib/ula/storage'
import { fmtDate, useSettings } from '@/lib/ula/workflow'
import {
  PROCESS_ACTION_LABELS,
  buildProcessActions,
  canActOnProcess,
  type ProcessAction,
  type ProcessActionStatus,
} from '@/lib/ula/process-actions'
import type {
  CmcVisit,
  ComplaintTicket,
  Docket,
  IpBill,
  MonitoringRecord,
  PaymentFollowUp,
} from '@/lib/ula/types'

/** Live hook returning prioritized Pending/Overdue/Blocked actions straight from DB collections. */
export function useProcessActions() {
  const contracts = useContracts()
  const lots = useLots()
  const bens = useBeneficiaries()
  const wos = useWorkOrders()
  const pos = usePurchaseOrders()
  const dispatches = useDispatches()
  const dockets = useCollection<Docket>('dockets')
  const payments = useCollection<PaymentFollowUp>('payments')
  const ipBills = useCollection<IpBill>('ipBills')
  const visits = useCollection<CmcVisit>('cmcVisits')
  const tickets = useCollection<ComplaintTicket>('tickets')
  const monitoring = useCollection<MonitoringRecord>('monitoring')
  const settings = useSettings()

  return useMemo(
    () =>
      buildProcessActions({
        contracts,
        lots,
        bens,
        wos,
        pos,
        dispatches,
        dockets,
        payments,
        ipBills,
        visits,
        tickets,
        monitoring,
        settings,
      }),
    [contracts, lots, bens, wos, pos, dispatches, dockets, payments, ipBills, visits, tickets, monitoring, settings]
  )
}

function StatusIcon({ status }: { status: ProcessActionStatus }) {
  if (status === 'blocked') return <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
  if (status === 'overdue') return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
  if (status === 'action-required') return <Zap className="w-3.5 h-3.5 shrink-0" />
  return <Clock3 className="w-3.5 h-3.5 shrink-0" />
}

/**
 * Reusable red highlighted action button for Pending / Overdue / Blocked / Action Required states.
 * Respects role-based, page-level, and tab-level permissions automatically.
 */
export function ProcessActionButton({
  status,
  href,
  basePath,
  tab,
  responsibleRole,
  reason,
  dueDate,
  nextAction,
  onClick,
  compact = false,
}: {
  status: ProcessActionStatus
  href?: string
  basePath?: string
  tab?: string
  responsibleRole?: string
  reason?: string
  dueDate?: string
  nextAction?: string
  onClick?: () => void
  compact?: boolean
}) {
  const { user } = useAuth()
  const myRole = useMyRole()
  const allowedPages = myRole?.allowedPages || user?.allowedPages
  const isAdmin = Boolean(
    user?.isAdmin ||
      myRole?.role === 'Director / Management' ||
      myRole?.role === 'Project Head'
  )

  const checkPath = basePath || (href ? href.split('?')[0] : '')
  const permitted = checkPath ? canActOnProcess({ basePath: checkPath, tab }, allowedPages, isAdmin) : true
  const label = PROCESS_ACTION_LABELS[status]
  const tooltip = [
    label,
    reason ? `Reason: ${reason}` : '',
    responsibleRole ? `Responsible: ${responsibleRole}` : '',
    dueDate ? `Due: ${fmtDate(dueDate)}` : '',
    nextAction ? `Next: ${nextAction}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  if (!permitted) {
    return (
      <span className="pa-locked-chip" title={tooltip}>
        <LockKeyhole className="w-3 h-3 shrink-0" />
        <span>Waiting on {responsibleRole || 'authorized team'}</span>
      </span>
    )
  }

  const cls = `process-action-btn pa-${status}${compact ? ' pa-compact' : ''}`
  const inner = (
    <>
      <span className="pa-dot" aria-hidden="true" />
      <StatusIcon status={status} />
      <span>{label}</span>
    </>
  )

  if (onClick) {
    return (
      <button type="button" className={cls} onClick={onClick} title={tooltip}>
        {inner}
      </button>
    )
  }

  return (
    <Link href={href || '#'} className={cls} title={tooltip}>
      {inner}
    </Link>
  )
}

/**
 * Global context banner shown inside AppShell when a user opens a page via a deep-link
 * (`?focus=<recordId>`) OR when the active page has blocked/overdue records requiring action.
 */
export function ProcessFocusBanner() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const actions = useProcessActions()
  const { user } = useAuth()
  const myRole = useMyRole()
  const [dismissedKey, setDismissedKey] = useState<string | null>(null)

  const allowedPages = myRole?.allowedPages || user?.allowedPages
  const isAdmin = Boolean(
    user?.isAdmin ||
      myRole?.role === 'Director / Management' ||
      myRole?.role === 'Project Head'
  )

  const focusId = searchParams?.get('focus') || ''
  const pageKey = `${pathname}|${focusId}`

  const focusedAction = useMemo(() => {
    if (!focusId) return null
    return actions.find((a) => a.recordId === focusId || a.id === focusId) || null
  }, [actions, focusId])

  const pageUrgent = useMemo(() => {
    if (!pathname || pathname === '/dashboard' || pathname === '/guidance') return []
    return actions.filter(
      (a) =>
        (a.basePath === pathname || pathname.startsWith(`${a.basePath}/`)) &&
        (a.status === 'blocked' || a.status === 'overdue')
    )
  }, [actions, pathname])

  const target: ProcessAction | null = focusedAction || pageUrgent[0] || null
  if (!target || dismissedKey === pageKey) return null

  const permitted = canActOnProcess(target, allowedPages, isAdmin)

  return (
    <div className={`process-focus-banner pa-banner-${target.status}`} role="region" aria-label="Pending or overdue process notice">
      <div className="pf-main">
        <div className="pf-head">
          <span className={`pf-badge pa-badge-${target.status}`}>
            <StatusIcon status={target.status} />
            {target.status.replace('-', ' ').toUpperCase()}
          </span>
          <strong>{target.title}</strong>
          {!focusedAction && pageUrgent.length > 1 && (
            <span className="pf-more">+{pageUrgent.length - 1} more urgent on this page</span>
          )}
        </div>

        <p className="pf-reason">{target.reason}</p>

        <div className="pf-meta">
          <span>
            <User className="w-3.5 h-3.5" /> Responsible: <b>{target.responsibleRole}</b>
          </span>
          {target.dueDate && (
            <span>
              <Calendar className="w-3.5 h-3.5" /> Due: <b>{fmtDate(target.dueDate)}</b>
            </span>
          )}
          <span>
            <ArrowRight className="w-3.5 h-3.5" /> Next: <b>{target.nextAction}</b>
          </span>
        </div>

        {target.missingItems && target.missingItems.length > 0 && (
          <div className="pf-missing">
            <span className="pf-missing-label">Incomplete / Missing:</span>
            {target.missingItems.slice(0, 6).map((item, i) => (
              <span key={i} className="pf-missing-chip">{item}</span>
            ))}
          </div>
        )}
      </div>

      <div className="pf-actions">
        {permitted && target.href && !focusedAction && (
          <ProcessActionButton
            status={target.status}
            href={target.href}
            basePath={target.basePath}
            tab={target.tab}
            responsibleRole={target.responsibleRole}
            compact
          />
        )}
        {!permitted && (
          <span className="pa-locked-chip">
            <LockKeyhole className="w-3 h-3" />
            Waiting on {target.responsibleRole}
          </span>
        )}
        <button
          type="button"
          className="icon-btn"
          onClick={() => setDismissedKey(pageKey)}
          aria-label="Dismiss banner"
          title="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

/** High-priority dashboard card surfacing Blocked, Overdue, Action Required & Pending tasks. */
export function DashboardProcessQueue() {
  const actions = useProcessActions()
  const [filter, setFilter] = useState<'all' | ProcessActionStatus>('all')

  const counts = useMemo(
    () => ({
      blocked: actions.filter((a) => a.status === 'blocked').length,
      overdue: actions.filter((a) => a.status === 'overdue').length,
      'action-required': actions.filter((a) => a.status === 'action-required').length,
      pending: actions.filter((a) => a.status === 'pending').length,
    }),
    [actions]
  )

  const shown = useMemo(
    () => (filter === 'all' ? actions : actions.filter((a) => a.status === filter)).slice(0, 10),
    [actions, filter]
  )

  if (actions.length === 0) {
    return (
      <section className="card p-4 mb-4 flex items-center gap-3 border border-emerald-200 bg-emerald-50/50">
        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
        <div className="text-xs text-emerald-800">
          <strong>All processes clear!</strong> No pending, overdue, or blocked tasks detected right now.
        </div>
      </section>
    )
  }

  return (
    <section className="card process-queue-card" aria-label="Pending, Overdue and Blocked Processes">
      <div className="pq-head">
        <div>
          <span className="eyebrow" style={{ color: '#b91c1c' }}>Priority Action Center</span>
          <h3>Pending, Overdue &amp; Blocked Processes</h3>
        </div>
        <div className="pq-filters">
          <button
            type="button"
            className={`pq-pill ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All <b>{actions.length}</b>
          </button>
          <button
            type="button"
            className={`pq-pill is-blocked ${filter === 'blocked' ? 'active' : ''}`}
            onClick={() => setFilter('blocked')}
          >
            Blocked <b>{counts.blocked}</b>
          </button>
          <button
            type="button"
            className={`pq-pill is-overdue ${filter === 'overdue' ? 'active' : ''}`}
            onClick={() => setFilter('overdue')}
          >
            Overdue <b>{counts.overdue}</b>
          </button>
          <button
            type="button"
            className={`pq-pill is-action ${filter === 'action-required' ? 'active' : ''}`}
            onClick={() => setFilter('action-required')}
          >
            Action Req. <b>{counts['action-required']}</b>
          </button>
          <button
            type="button"
            className={`pq-pill is-pending ${filter === 'pending' ? 'active' : ''}`}
            onClick={() => setFilter('pending')}
          >
            Pending <b>{counts.pending}</b>
          </button>
        </div>
      </div>

      <div className="pq-list">
        {shown.map((a) => (
          <div key={a.id} className={`pq-item pq-item-${a.status}`}>
            <div className="pq-item-body">
              <div className="pq-item-title">
                <span className={`pf-badge pa-badge-${a.status}`}>
                  <StatusIcon status={a.status} />
                  {a.status.replace('-', ' ').toUpperCase()}
                </span>
                <strong>{a.title}</strong>
                <span className="pq-module">{a.module}</span>
              </div>
              <p className="pq-item-reason">{a.reason}</p>
              <div className="pf-meta">
                <span>
                  <User className="w-3 h-3" /> {a.responsibleRole}
                </span>
                {a.dueDate && (
                  <span>
                    <Calendar className="w-3 h-3" /> Due {fmtDate(a.dueDate)}
                  </span>
                )}
                <span>{a.nextAction}</span>
              </div>
            </div>
            <div className="pq-item-cta">
              <ProcessActionButton
                status={a.status}
                href={a.href}
                basePath={a.basePath}
                tab={a.tab}
                responsibleRole={a.responsibleRole}
                reason={a.reason}
                dueDate={a.dueDate}
                nextAction={a.nextAction}
                compact
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
