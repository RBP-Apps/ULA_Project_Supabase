'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Compass,
  Crosshair,
  EyeOff,
  FileText,
  HelpCircle,
  PlayCircle,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import {
  emitGuideCommand,
  getPageTourSteps,
  subscribeGuideCommands,
  useSmartWorkflow,
  type TourStep,
  type WorkflowStageState,
  type WorkflowStageStatus,
} from '@/lib/ula/smart-workflow'

interface SpotlightState {
  selector: string
  stageLabel: string
  text: string
  actionLabel?: string
  rect: { top: number; left: number; width: number; height: number } | null
  tourStepIdx?: number
  tourTotal?: number
}

const STATUS_META: Record<WorkflowStageStatus, { label: string; symbol: string }> = {
  completed: { label: 'Completed', symbol: '✓' },
  current: { label: 'In Progress', symbol: '●' },
  pending: { label: 'Pending', symbol: '◐' },
  blocked: { label: 'Blocked', symbol: '!' },
  upcoming: { label: 'Upcoming', symbol: '○' },
}

function findVisibleElement(selectorCsv: string): HTMLElement | null {
  if (typeof document === 'undefined' || !selectorCsv) return null
  const selectors = selectorCsv.split(',').map((s) => s.trim()).filter(Boolean)
  for (const sel of selectors) {
    try {
      const candidate = document.querySelector(sel) as HTMLElement | null
      if (candidate && candidate.getBoundingClientRect().width > 0 && candidate.getBoundingClientRect().height > 0) {
        return candidate
      }
    } catch {
      /* ignore invalid selector */
    }
  }
  return null
}

/** Dynamic SVG arrow pointing cleanly from the tooltip box toward the highlighted UI element. */
function DynamicArrow({
  target,
  tooltip,
}: {
  target: { top: number; left: number; width: number; height: number }
  tooltip: { top: number; left: number; width: number; height: number }
}) {
  const tCx = target.left + target.width / 2
  const tCy = target.top + target.height / 2
  const tipCx = tooltip.left + tooltip.width / 2
  const tipCy = tooltip.top + tooltip.height / 2

  // Pick closest edge on tooltip and target so arrow stays short and readable
  const startX = Math.max(tooltip.left + 16, Math.min(tooltip.left + tooltip.width - 16, tCx))
  const startY = tipCy > tCy ? tooltip.top : tooltip.top + tooltip.height
  const endX = tCx
  const endY = tipCy > tCy ? target.top + target.height + 6 : target.top - 6

  const ctrlX = (startX + endX) / 2
  const ctrlY = (startY + endY) / 2 + (startX < endX ? -18 : 18)

  return (
    <svg className="swg-arrow-svg" aria-hidden="true">
      <defs>
        <marker id="swg-arrowhead" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
          <path d="M0,1 L8,5 L0,9 Z" fill="#2563eb" />
        </marker>
      </defs>
      <path
        d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`}
        fill="none"
        stroke="#2563eb"
        strokeWidth="3"
        strokeDasharray="6 4"
        markerEnd="url(#swg-arrowhead)"
        className="swg-arrow-path"
      />
    </svg>
  )
}

export function SmartWorkflowOverlay() {
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useAuth()
  const wf = useSmartWorkflow(pathname)

  // DB-backed guidance preferences (zero localStorage/sessionStorage)
  const [guidanceEnabled, setGuidanceEnabled] = useState(true)
  const [completedTours, setCompletedTours] = useState<string[]>([])
  const [cardVisible, setCardVisible] = useState(true)
  const [stepperExpanded, setStepperExpanded] = useState(true)

  const [spotlight, setSpotlight] = useState<SpotlightState | null>(null)
  const [tourSteps, setTourSteps] = useState<TourStep[] | null>(null)
  const [tourIdx, setTourIdx] = useState(0)
  const [pendingHighlight, setPendingHighlight] = useState<{
    selector: string
    title: string
    text: string
    route?: string
    actionLabel?: string
  } | null>(null)

  const highlightedElRef = useRef<HTMLElement | null>(null)

  // Load user guidance preferences from DB
  useEffect(() => {
    if (!user) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/guidance/preferences', { credentials: 'include', cache: 'no-store' })
        if (!res.ok || cancelled) return
        const json = await res.json()
        const p = json.preferences
        if (p) {
          setGuidanceEnabled(p.guidance_enabled !== false)
          if (Array.isArray(p.tour_completed_pages)) {
            setCompletedTours(p.tour_completed_pages)
          }
        }
      } catch {
        /* non-blocking */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user])

  const persistGuidancePrefs = useCallback(
    async (patch: { guidance_enabled?: boolean; tour_completed_pages?: string[]; tour_dismissed?: boolean }) => {
      if (patch.guidance_enabled !== undefined) setGuidanceEnabled(patch.guidance_enabled)
      if (patch.tour_completed_pages) setCompletedTours(patch.tour_completed_pages)
      try {
        await fetch('/api/guidance/preferences', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(patch),
        })
      } catch {
        /* best-effort DB sync */
      }
    },
    []
  )

  const clearSpotlight = useCallback(() => {
    highlightedElRef.current = null
    setSpotlight(null)
    setTourSteps(null)
    setTourIdx(0)
  }, [])

  const applyHighlight = useCallback(
    (
      selector: string,
      stageLabel: string,
      text: string,
      opts?: { fallbackHref?: string; actionLabel?: string; tourStepIdx?: number; tourTotal?: number }
    ) => {
      if (typeof document === 'undefined') return
      let el = findVisibleElement(selector)
      if (!el && opts?.fallbackHref) {
        el = document.querySelector(`aside a[href="${opts.fallbackHref}"]`) as HTMLElement | null
      }
      if (el) {
        highlightedElRef.current = el
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
        setTimeout(() => {
          if (!el) return
          const r = el.getBoundingClientRect()
          setSpotlight({
            selector,
            stageLabel,
            text,
            actionLabel: opts?.actionLabel,
            rect: { top: r.top, left: r.left, width: r.width, height: r.height },
            tourStepIdx: opts?.tourStepIdx,
            tourTotal: opts?.tourTotal,
          })
        }, 240)
      } else {
        highlightedElRef.current = null
        setSpotlight({
          selector: '',
          stageLabel,
          text,
          actionLabel: opts?.actionLabel,
          rect: null,
          tourStepIdx: opts?.tourStepIdx,
          tourTotal: opts?.tourTotal,
        })
      }
    },
    []
  )

  // Auto-dismiss spotlight once user clicks the highlighted target element (non-tour mode)
  useEffect(() => {
    if (!spotlight || tourSteps) return
    const target = highlightedElRef.current
    if (!target) return
    const onClick = () => {
      setSpotlight(null)
      highlightedElRef.current = null
    }
    target.addEventListener('click', onClick, { once: true })
    return () => target.removeEventListener('click', onClick)
  }, [spotlight, tourSteps])

  // Keep ring & arrow aligned on scroll / resize
  useEffect(() => {
    if (!spotlight?.selector) return
    const recalc = () => {
      const el = highlightedElRef.current || findVisibleElement(spotlight.selector)
      if (!el) return
      const r = el.getBoundingClientRect()
      setSpotlight((prev) =>
        prev ? { ...prev, rect: { top: r.top, left: r.left, width: r.width, height: r.height } } : null
      )
    }
    window.addEventListener('resize', recalc)
    window.addEventListener('scroll', recalc, true)
    return () => {
      window.removeEventListener('resize', recalc)
      window.removeEventListener('scroll', recalc, true)
    }
  }, [spotlight?.selector])

  // Execute deferred highlight after route navigation finishes
  useEffect(() => {
    if (!pendingHighlight) return
    if (!pendingHighlight.route || pathname === pendingHighlight.route || pathname.startsWith(`${pendingHighlight.route}/`)) {
      const t = setTimeout(() => {
        applyHighlight(pendingHighlight.selector, pendingHighlight.title, pendingHighlight.text, {
          fallbackHref: pendingHighlight.route,
          actionLabel: pendingHighlight.actionLabel,
        })
        setPendingHighlight(null)
      }, 360)
      return () => clearTimeout(t)
    }
  }, [pathname, pendingHighlight, applyHighlight])

  const startTour = useCallback(() => {
    setGuidanceEnabled(true)
    setCardVisible(true)
    const steps = getPageTourSteps(pathname, wf.activePageStage, wf.recommendedStage)
    const available = steps.filter((s) => findVisibleElement(s.selector))
    const finalSteps = available.length > 0 ? available : steps.slice(0, 2)
    setTourSteps(finalSteps)
    setTourIdx(0)
    const first = finalSteps[0]
    if (first) {
      applyHighlight(first.selector, first.title, first.body, {
        tourStepIdx: 0,
        tourTotal: finalSteps.length,
      })
    }
  }, [pathname, wf.activePageStage, wf.recommendedStage, applyHighlight])

  const moveTour = useCallback(
    (delta: number) => {
      if (!tourSteps) return
      const next = tourIdx + delta
      if (next >= tourSteps.length) {
        const nextPages = Array.from(new Set([...completedTours, pathname]))
        void persistGuidancePrefs({ tour_completed_pages: nextPages })
        clearSpotlight()
        return
      }
      if (next < 0) return
      setTourIdx(next)
      const step = tourSteps[next]
      applyHighlight(step.selector, step.title, step.body, {
        tourStepIdx: next,
        tourTotal: tourSteps.length,
      })
    },
    [tourSteps, tourIdx, completedTours, pathname, persistGuidancePrefs, clearSpotlight, applyHighlight]
  )

  const skipTour = useCallback(() => {
    void persistGuidancePrefs({ tour_dismissed: true })
    clearSpotlight()
  }, [persistGuidancePrefs, clearSpotlight])

  const goToStage = useCallback(
    (stage: WorkflowStageState, withSpotlight = false) => {
      const sel = `main .tab-bar button[data-next-tab="true"], ${stage.targetSelector}`
      if (withSpotlight) {
        setPendingHighlight({
          selector: sel,
          title: `Step ${stage.stepNumber}: ${stage.label}`,
          text: stage.targetHint,
          route: stage.href,
          actionLabel: stage.actionTitle,
        })
      }
      if (pathname === stage.href || pathname.startsWith(`${stage.href}/`)) {
        if (withSpotlight) {
          applyHighlight(sel, `Step ${stage.stepNumber}: ${stage.label}`, stage.targetHint, {
            fallbackHref: stage.href,
            actionLabel: stage.actionTitle,
          })
          setPendingHighlight(null)
        }
      } else {
        router.push(stage.href)
      }
    },
    [pathname, router, applyHighlight]
  )

  // Subscribe to global commands from Topbar ("Show Me How") & AI Chatbot ("Show Me on Page")
  useEffect(() => {
    return subscribeGuideCommands((cmd) => {
      if (cmd.type === 'open-card') {
        setGuidanceEnabled(true)
        setCardVisible(true)
      } else if (cmd.type === 'toggle-guidance') {
        void persistGuidancePrefs({ guidance_enabled: cmd.enabled })
        if (cmd.enabled) setCardVisible(true)
      } else if (cmd.type === 'start-tour') {
        startTour()
      } else if (cmd.type === 'start-spotlight') {
        setGuidanceEnabled(true)
        setCardVisible(true)
        const target =
          (cmd.stageId && wf.stages.find((s) => s.id === cmd.stageId)) ||
          wf.activePageStage ||
          wf.recommendedStage ||
          wf.currentStage
        if (target) goToStage(target, true)
      } else if (cmd.type === 'highlight-element') {
        setGuidanceEnabled(true)
        setCardVisible(true)
        if (cmd.route && pathname !== cmd.route && !pathname.startsWith(`${cmd.route}/`)) {
          setPendingHighlight({
            selector: cmd.selector,
            title: cmd.title,
            text: cmd.text,
            route: cmd.route,
            actionLabel: cmd.actionLabel,
          })
          router.push(cmd.route)
        } else {
          applyHighlight(cmd.selector, cmd.title, cmd.text, {
            fallbackHref: cmd.route,
            actionLabel: cmd.actionLabel,
          })
        }
      } else if (cmd.type === 'restart') {
        setGuidanceEnabled(true)
        setCardVisible(true)
        void persistGuidancePrefs({ guidance_enabled: true })
        startTour()
      }
    })
  }, [pathname, router, wf.stages, wf.activePageStage, wf.recommendedStage, wf.currentStage, goToStage, applyHighlight, startTour, persistGuidancePrefs])

  const recommended = wf.recommendedStage
  const nextRec = wf.nextActionRecord
  const showTopCard =
    guidanceEnabled &&
    cardVisible &&
    !wf.isLoading &&
    !pathname.startsWith('/guidance') &&
    (pathname === '/dashboard' || pathname === '/' || wf.activePageStage !== null)

  // Compute tooltip position cleanly inside viewport
  const tooltipPos = useMemo(() => {
    const tipW = 320
    const tipH = tourSteps ? 200 : 150
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    if (!spotlight?.rect) {
      return { top: 88, left: Math.max(16, vw - tipW - 24), width: tipW, height: tipH }
    }
    const r = spotlight.rect
    const placeBelow = r.top + r.height + tipH + 34 < vh
    const top = placeBelow ? r.top + r.height + 24 : Math.max(16, r.top - tipH - 24)
    const left = Math.min(Math.max(16, r.left), Math.max(16, vw - tipW - 16))
    return { top, left, width: tipW, height: tipH }
  }, [spotlight?.rect, tourSteps])

  const handlePointToNextAction = () => {
    if (!nextRec) return
    const sel = nextRec.targetSelector || 'main .tab-bar button[data-next-tab="true"], main .tab-bar, main .primary-btn'
    if (pathname === nextRec.href || pathname.startsWith(`${nextRec.href}/`)) {
      applyHighlight(
        sel,
        `${nextRec.refNo} · Next Step`,
        nextRec.tabHint || nextRec.requiredAction,
        { fallbackHref: nextRec.href }
      )
    } else {
      setPendingHighlight({
        selector: sel,
        title: `${nextRec.refNo} · Next Step`,
        text: nextRec.tabHint || nextRec.requiredAction,
        route: nextRec.href,
      })
      router.push(nextRec.href)
    }
  }

  return (
    <>
      {showTopCard && (
        <section className="swg-banner" aria-label="Smart Workflow Guidance">
          <div className="swg-banner-head">
            <div className="swg-title-group">
              <span className="swg-badge">
                <Sparkles className="w-3.5 h-3.5" /> Workflow Guide
              </span>
              <strong>{wf.progressPct}% complete</strong>
              <span className="swg-sub">
                {wf.completedCount}/{wf.stages.length} stages done · Role: {wf.userRoleLabel}
              </span>
              {completedTours.includes(pathname) && (
                <span className="swg-tour-done-pill">
                  <CheckCircle2 className="w-3 h-3" /> Tour done
                </span>
              )}
            </div>
            <div className="swg-head-actions">
              <button type="button" className="outline-btn btn-sm" onClick={startTour} title="Start interactive guided tour for this page">
                <PlayCircle className="w-3.5 h-3.5" /> Show Me How
              </button>
              <button
                type="button"
                className="outline-btn btn-sm"
                onClick={() => setStepperExpanded((v) => !v)}
              >
                {stepperExpanded ? 'Compact' : 'Show Steps'}
              </button>
              <button
                type="button"
                className="icon-btn"
                title="Hide guidance (reopen anytime via Show Me How in top bar)"
                aria-label="Hide workflow guidance"
                onClick={() => {
                  setCardVisible(false)
                  void persistGuidancePrefs({ guidance_enabled: false })
                }}
              >
                <EyeOff className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="swg-progress-bar" aria-hidden="true">
            <div className="swg-progress-fill" style={{ width: `${wf.progressPct}%` }} />
          </div>

          {/* Dynamic Arrow-Connected Stepper */}
          {stepperExpanded && (
            <div className="swg-stepper-wrap" role="list" aria-label="Workflow progression stepper">
              {wf.stages.map((s, idx) => {
                const isHere = pathname === s.href || pathname.startsWith(`${s.href}/`)
                return (
                  <React.Fragment key={s.id}>
                    {idx > 0 && (
                      <span
                        className={`swg-step-arrow ${s.status === 'completed' || wf.stages[idx - 1].status === 'completed' ? 'done' : ''}`}
                        aria-hidden="true"
                      >
                        →
                      </span>
                    )}
                    <button
                      type="button"
                      role="listitem"
                      className={`swg-stage-pill ${s.status} ${isHere ? 'is-here' : ''}`}
                      title={`Step ${s.stepNumber}: ${s.label} — ${STATUS_META[s.status].label} (${s.done}/${s.total}) · Owner: ${s.ownerRole}`}
                      onClick={() => router.push(s.href)}
                    >
                      <span className="swg-step-symbol" aria-hidden="true">
                        {STATUS_META[s.status].symbol}
                      </span>
                      <span className="swg-pill-label">{s.shortLabel}</span>
                    </button>
                  </React.Fragment>
                )
              })}
            </div>
          )}

          {/* Clearly Visible "Next Action Required" Card */}
          {wf.allCompleted ? (
            <div className="swg-next-card completed">
              <div className="swg-next-copy">
                <div className="swg-next-meta">
                  <span className="swg-status-tag completed">
                    <CheckCircle2 className="w-3.5 h-3.5" /> All Stages Completed
                  </span>
                </div>
                <strong>Every tracked workflow stage is complete.</strong>
                <p>Monitor CMC service visits, performance alerts, and downloadable reports.</p>
              </div>
              <Link href="/reports" className="primary-btn btn-sm">
                Open Reports <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : nextRec ? (
            <div className={`swg-next-card ${nextRec.status}`}>
              <div className="swg-next-copy">
                <div className="swg-next-meta">
                  <span className={`swg-status-tag ${nextRec.status}`}>
                    {nextRec.status === 'blocked' ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <Compass className="w-3.5 h-3.5" />
                    )}
                    Next Action Required
                  </span>
                  <span className="swg-ref-chip" title="Permanent Reference Number">
                    Ref: {nextRec.refNo}
                  </span>
                  <span className="swg-stage-flow">
                    {nextRec.currentStage} <strong>→</strong> {nextRec.nextStage}
                  </span>
                </div>

                <strong>
                  {nextRec.authorized
                    ? nextRec.requiredAction
                    : `Awaiting ${nextRec.ownerRole} — No action required from you`}
                </strong>

                <div className="swg-meta-grid">
                  <span>
                    <UserCheck className="w-3 h-3" /> Owner: <b>{nextRec.ownerRole}</b>
                  </span>
                  <span>
                    <Clock3 className="w-3 h-3" /> Duration: <b>{nextRec.pendingDuration}</b>
                  </span>
                  {nextRec.requiredDocs.length > 0 && (
                    <span>
                      <FileText className="w-3 h-3" /> Required: <b>{nextRec.requiredDocs.slice(0, 3).join(', ')}</b>
                    </span>
                  )}
                </div>

                {recommended && (recommended.blockers.length > 0 || recommended.missing.length > 0) && (
                  <div className="swg-missing-list">
                    {recommended.blockers.slice(0, 2).map((b) => (
                      <span key={b} className="swg-missing-chip blocked">
                        <ShieldAlert className="w-3 h-3" /> {b}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="swg-next-actions">
                {nextRec.authorized ? (
                  <>
                    <button type="button" className="outline-btn btn-sm" onClick={handlePointToNextAction}>
                      <Crosshair className="w-3.5 h-3.5" /> Point Here
                    </button>
                    <button
                      type="button"
                      className="primary-btn btn-sm"
                      onClick={() => router.push(nextRec.href)}
                    >
                      Go to Next Step <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <Link href="/guidance" className="outline-btn btn-sm">
                    <HelpCircle className="w-3.5 h-3.5" /> Open Manual
                  </Link>
                )}
              </div>
            </div>
          ) : null}
        </section>
      )}

      {/* Dynamic Directional Arrow + Pulsing Spotlight Ring + Guided Tour Tooltip */}
      {spotlight && (
        <div className="swg-spotlight-layer" role="dialog" aria-label="Interactive workflow guidance">
          {spotlight.rect && (
            <>
              <div
                className="swg-spotlight-ring"
                style={{
                  top: Math.max(4, spotlight.rect.top - 5),
                  left: Math.max(4, spotlight.rect.left - 5),
                  width: spotlight.rect.width + 10,
                  height: spotlight.rect.height + 10,
                }}
              />
              <DynamicArrow target={spotlight.rect} tooltip={tooltipPos} />
            </>
          )}
          <div
            className="swg-tooltip"
            style={{ top: tooltipPos.top, left: tooltipPos.left, width: tooltipPos.width }}
          >
            <div className="swg-tooltip-head">
              <strong>
                <Sparkles className="w-3.5 h-3.5" /> {spotlight.stageLabel}
              </strong>
              <button type="button" onClick={clearSpotlight} aria-label="Close tooltip">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p>{spotlight.text}</p>

            {tourSteps ? (
              <div className="swg-tour-footer">
                <span className="swg-tour-counter">
                  Step {tourIdx + 1} of {tourSteps.length}
                </span>
                <div className="swg-tooltip-actions">
                  <button type="button" className="swg-link-btn" onClick={skipTour}>
                    Skip
                  </button>
                  {tourIdx > 0 && (
                    <button type="button" className="outline-btn btn-sm" onClick={() => moveTour(-1)}>
                      <ChevronLeft className="w-3 h-3" /> Prev
                    </button>
                  )}
                  <button type="button" className="primary-btn btn-sm" onClick={() => moveTour(1)}>
                    {tourIdx === tourSteps.length - 1 ? 'Finish' : 'Next'}
                    {tourIdx < tourSteps.length - 1 && <ChevronRight className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            ) : (
              <div className="swg-tooltip-actions">
                <button type="button" className="outline-btn btn-sm" onClick={clearSpotlight}>
                  Got it
                </button>
                <Link
                  href="/guidance"
                  className="primary-btn btn-sm"
                  onClick={clearSpotlight}
                >
                  Full Manual
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
