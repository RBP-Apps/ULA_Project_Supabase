'use client'

import React, { useMemo } from 'react'
import Link from 'next/link'
import { ArrowRight, CheckCircle2, CircleDot, LockKeyhole } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { useAllowedPages, useMyRole } from '@/components/ula/users/roles'
import { isPagePermitted } from '@/lib/permissions'
import { useLotMap } from '@/lib/ula/data'
import type { Beneficiary, Lot, Settings, UlaRole } from '@/lib/ula/types'
import {
  commissioningGate,
  designGate,
  installationGate,
  jirGate,
  portalGate,
  stageOf,
  surveyGate,
  useSettings,
  type Stage,
} from '@/lib/ula/workflow'

type Step = { label: string; href: string; role: UlaRole; matches: Stage[] }

const STEPS: Step[] = [
  { label: 'Survey & feasibility', href: '/survey', role: 'Survey team / IP surveyor', matches: ['Survey', 'CSPDCL Review'] },
  { label: 'Design & approval', href: '/design', role: 'Engineering', matches: ['Design'] },
  { label: 'Dispatch & receiving', href: '/dispatch', role: 'Dispatch team', matches: ['Awaiting Dispatch', 'In Transit'] },
  { label: 'Installation', href: '/installation', role: 'IP (Installation Partner)', matches: ['Installation'] },
  { label: 'Quality check', href: '/qc', role: 'QC team', matches: ['QC'] },
  { label: 'Portal update', href: '/portal-update', role: 'Portal / Sync team', matches: ['Portal Update'] },
  { label: 'Inspection & JIR', href: '/jcr-status', role: 'Liaison team (district)', matches: ['Inspection'] },
  { label: 'Commissioning', href: '/commissioning', role: 'Liaison team (district)', matches: ['Commissioning'] },
  { label: 'Commissioned', href: '/invoicing', role: 'Billing / Accounts', matches: ['Commissioned'] },
]

function pendingItems(b: Beneficiary, stage: Stage, settings: Settings, lot: Lot | undefined): string[] {
  switch (stage) {
    case 'Survey': return surveyGate(b, lot)
    case 'CSPDCL Review': return ['Record the CSPDCL feasibility decision for this non-feasible site.']
    case 'Design': return designGate(b)
    case 'Awaiting Dispatch': return b.ipId ? ['Create and approve the dispatch plan, then record materials against this site.'] : ['Assign this site to an accepted Installation Partner work order first.']
    case 'In Transit': return ['Confirm receipt with the Installation Partner, including any shortage or damage.']
    case 'Installation': return installationGate(b, settings)
    case 'QC': return b.qc.status === 'Rejected' ? ['Correct the rejected QC observations and resubmit the installation.'] : ['Complete the QC review and record the result.']
    case 'Portal Update': return portalGate(b)
    case 'Inspection': return jirGate(b)
    case 'Commissioning': return commissioningGate(b, settings)
    case 'Commissioned': return ['This site is commissioned. It is billed with its lot in Lot Docket & Billing.']
    default: return []
  }
}

function isAllowed(path: string, allowedPages: string[] | undefined, isAdmin: boolean) {
  return isPagePermitted(path.split('?')[0], allowedPages, isAdmin)
}

/** Read-only record workspace driven entirely by the existing derived workflow. */
export function RecordWorkflowPanel({ beneficiary }: { beneficiary: Beneficiary }) {
  const settings = useSettings()
  const lot = useLotMap().get(beneficiary.lotId)
  const { user } = useAuth()
  const myRole = useMyRole()
  const stage = stageOf(beneficiary)
  const currentIndex = STEPS.findIndex((step) => step.matches.includes(stage))
  const activeStep = currentIndex >= 0 ? STEPS[currentIndex] : null
  const nextStep = currentIndex >= 0 ? STEPS[currentIndex + 1] : null
  const allowedPages = useAllowedPages()
  const admin = Boolean(user?.isAdmin || myRole?.role === 'Director / Management' || myRole?.role === 'Project Head')
  const missing = useMemo(() => pendingItems(beneficiary, stage, settings, lot), [beneficiary, stage, settings, lot])

  if (stage === 'Dropped') return <section className="record-workflow dropped"><span className="record-workflow-kicker">Workflow status</span><h3>Closed — not eligible for execution</h3><p>This site was removed by the existing feasibility or rooftop-solar rules. Its history remains available below.</p></section>

  return (
    <section className="record-workflow" aria-label="Record workflow">
      <div className="record-workflow-head">
        <div>
          <span className="record-workflow-kicker">Live record workflow</span>
          <h3>{activeStep?.label || stage}</h3>
          <p>Current stage: <strong>{stage}</strong>{nextStep ? ` · Next: ${nextStep.label}` : ''}</p>
        </div>
        {activeStep && isAllowed(activeStep.href, allowedPages, admin) ? <Link href={activeStep.href} className="primary-btn btn-sm">Open action <ArrowRight className="w-3.5 h-3.5" /></Link> : activeStep ? <span className="record-workflow-wait"><LockKeyhole className="w-3.5 h-3.5" /> Waiting on {activeStep.role}</span> : null}
      </div>

      <ol className="record-stepper">
        {STEPS.map((step, index) => {
          const state = index < currentIndex ? 'complete' : index === currentIndex ? 'current' : 'upcoming'
          return <li key={step.label} className={state}><span className="record-step-icon">{state === 'complete' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <CircleDot className="w-3.5 h-3.5" />}</span><span><strong>{step.label}</strong><small>{step.role}</small></span></li>
        })}
      </ol>

      {activeStep && <div className="record-next-action"><div><span>Next action required</span><strong>{missing[0] || 'Review this record and complete the current stage.'}</strong><small>Responsible: {activeStep.role}{nextStep ? ` · Then: ${nextStep.label}` : ''}</small></div>{missing.length > 1 && <small className="record-missing-count">+{missing.length - 1} more required item{missing.length === 2 ? '' : 's'}</small>}</div>}
    </section>
  )
}
