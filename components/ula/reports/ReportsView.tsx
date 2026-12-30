'use client'

import React, { useMemo, useState } from 'react'
import {
  Download,
  Search,
  Zap,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Wallet,
  Info,
  Clock3,
  FileCheck2,
  Users,
  Activity,
} from 'lucide-react'
import { PageHeader, Tabs, EmptyBlock, Chip, ProgressBar, DaysChip, MiniStat, usePaged, Pager } from '../ui'
import {
  useBeneficiaries,
  useContracts,
  useIps,
  useLotMap,
  useLotSummaries,
  usePurchaseOrders,
  useDispatches,
} from '@/lib/ula/data'
import { useCollection } from '@/lib/ula/storage'
import { indiaDay,
  ldLabel,
  STAGES,
  stageOf,
  completeness,
  completenessPct,
  annexGSteps,
  packageLd,
  portfolioLdSummary,
  useSettings,
  fmtDate,
  fmtDateTime,
  fmtInr,
  fmtInrShort,
  downloadCsv,
  isCommissioned,
  commissionedKw,
  isLotAtRisk,
  isLotPastDue,
  type Stage,
} from '@/lib/ula/workflow'
import type { ActivityLog, PaymentFollowUp, PaymentSource } from '@/lib/ula/types'

const TABS = [
  'kW by stage',
  'Lots at risk & LD',
  'Completeness',
  'CSPDCL delays',
  'Receivables',
  'IP performance',
  'Activity log',
] as const
type Tab = (typeof TABS)[number]

const STAGE_COLORS: Record<Stage, string> = {
  Survey: '#f59e0b',
  'CSPDCL Review': '#ea580c',
  Design: '#8b5cf6',
  'Awaiting Dispatch': '#64748b',
  'In Transit': '#3b82f6',
  Installation: '#2563eb',
  QC: '#06b6d4',
  'Portal Update': '#14b8a6',
  Inspection: '#0d9488',
  Commissioning: '#10b981',
  Commissioned: '#059669',
  Dropped: '#e11d48',
}

function CsvBtn({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="outline-btn" onClick={onClick} disabled={disabled}>
      <Download className="w-4 h-4" /> Export CSV
    </button>
  )
}

function Section({
  title,
  sub,
  action,
  children,
}: {
  title: string
  sub?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="card section-card">
      <div className="section-title">
        <div>
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function GuideBanner({
  tone,
  title,
  text,
}: {
  tone: 'teal' | 'rose' | 'blue' | 'amber' | 'violet' | 'emerald' | 'slate'
  title: string
  text: string
}) {
  return (
    <div className={`rpt-guide-banner rpt-guide-${tone}`}>
      <Info className="w-4 h-4 shrink-0 mt-0.5" />
      <div>
        <strong>{title}</strong>
        <span>{text}</span>
      </div>
    </div>
  )
}

/** Crisp pure-SVG Donut chart (zero external deps, crisp on every screen). */
function SvgDonut({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: { label: string; value: number; color: string }[]
  centerValue: string
  centerLabel: string
}) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1
  const r = 78
  const c = 2 * Math.PI * r
  let offset = 0

  return (
    <div className="rpt-donut-box">
      <svg viewBox="0 0 200 200" width="220" height="220" role="img" aria-label={centerLabel}>
        <circle cx="100" cy="100" r={r} fill="none" stroke="#edf2f7" strokeWidth="26" />
        {segments
          .filter((s) => s.value > 0)
          .map((seg) => {
            const len = (seg.value / total) * c
            const el = (
              <circle
                key={seg.label}
                cx="100"
                cy="100"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="26"
                strokeDasharray={`${Math.max(len - 1.5, 0)} ${c}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 100 100)"
              >
                <title>{`${seg.label}: ${seg.value} (${Math.round((seg.value / total) * 100)}%)`}</title>
              </circle>
            )
            offset += len
            return el
          })}
      </svg>
      <div className="rpt-donut-center">
        <strong>{centerValue}</strong>
        <span>{centerLabel}</span>
      </div>
    </div>
  )
}

export function ReportsView() {
  const [tab, setTab] = useState<Tab>('kW by stage')
  const bens = useBeneficiaries()
  const contracts = useContracts()
  const summaries = useLotSummaries()
  const payments = useCollection<PaymentFollowUp>('payments')
  const settings = useSettings()

  const hero = useMemo(() => {
    const active = bens.filter((b) => stageOf(b) !== 'Dropped')
    const { total: totalKw, done: commKw, pct: commPct } = commissionedKw(active.map((b) => ({ stage: stageOf(b), kw: b.sanctionedKw })))
    const riskLots = summaries.filter(isLotAtRisk).length
    const pastDueLots = summaries.filter(isLotPastDue).length
    const ld = portfolioLdSummary(contracts, summaries, bens, settings)
    const outstanding = payments
      .filter((p) => !p.closed)
      .reduce((acc, p) => {
        const exp = p.expected.reduce((a, e) => a + e.amount, 0)
        const rec = p.receipts.reduce((a, r) => a + r.gross, 0)
        return acc + Math.max(0, exp - rec - (p.writeOff?.amount || 0))
      }, 0)
    return { sites: active.length, totalKw, commKw, commPct, riskLots, pastDueLots, ldNet: ld.net, outstanding }
  }, [bens, contracts, summaries, payments, settings])

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="Live Analytics · Exportable CSV"
        title="Reports & Insights"
        description="Ek hi jagah se project progress, LD penalty risk, missing documents, CSPDCL delays, payments aur IP performance — hamesha live database se synced."
      />

      {/* Colorful Clickable Hero KPI Strip */}
      <div className="rpt-kpi-grid">
        <button
          type="button"
          className={`rpt-kpi-card tone-teal ${tab === 'kW by stage' ? 'is-active' : ''}`}
          onClick={() => setTab('kW by stage')}
        >
          <div className="rpt-kpi-top">
            <span className="rpt-kpi-label">Total Active Capacity</span>
            <span className="rpt-kpi-icon"><Zap className="w-4 h-4" /></span>
          </div>
          <strong className="rpt-kpi-value">{hero.totalKw.toLocaleString('en-IN')} kW</strong>
          <span className="rpt-kpi-hint">{hero.sites} active site(s) · excl. dropped</span>
        </button>

        <button
          type="button"
          className={`rpt-kpi-card tone-emerald ${tab === 'kW by stage' ? 'is-active' : ''}`}
          onClick={() => setTab('kW by stage')}
        >
          <div className="rpt-kpi-top">
            <span className="rpt-kpi-label">Commissioned</span>
            <span className="rpt-kpi-icon"><CheckCircle2 className="w-4 h-4" /></span>
          </div>
          <strong className="rpt-kpi-value">{hero.commKw.toLocaleString('en-IN')} kW</strong>
          <span className="rpt-kpi-hint">{hero.commPct}% of active capacity live</span>
        </button>

        <button
          type="button"
          className={`rpt-kpi-card tone-rose ${tab === 'Lots at risk & LD' ? 'is-active' : ''}`}
          onClick={() => setTab('Lots at risk & LD')}
        >
          <div className="rpt-kpi-top">
            <span className="rpt-kpi-label">Lots at Risk</span>
            <span className="rpt-kpi-icon"><AlertTriangle className="w-4 h-4" /></span>
          </div>
          <strong className="rpt-kpi-value">{hero.riskLots}</strong>
          <span className="rpt-kpi-hint">{hero.pastDueLots} past due · at risk = overdue or ≤ 7 days left</span>
        </button>

        <button
          type="button"
          className={`rpt-kpi-card tone-amber ${tab === 'Lots at risk & LD' ? 'is-active' : ''}`}
          onClick={() => setTab('Lots at risk & LD')}
        >
          <div className="rpt-kpi-top">
            <span className="rpt-kpi-label">Net LD Exposure</span>
            <span className="rpt-kpi-icon"><ShieldAlert className="w-4 h-4" /></span>
          </div>
          <strong className="rpt-kpi-value">{fmtInrShort(hero.ldNet)}</strong>
          <span className="rpt-kpi-hint">{settings.sla.ldCapPercent}% cap · after eligible refunds</span>
        </button>

        <button
          type="button"
          className={`rpt-kpi-card tone-blue ${tab === 'Receivables' ? 'is-active' : ''}`}
          onClick={() => setTab('Receivables')}
        >
          <div className="rpt-kpi-top">
            <span className="rpt-kpi-label">Pending Receivables</span>
            <span className="rpt-kpi-icon"><Wallet className="w-4 h-4" /></span>
          </div>
          <strong className="rpt-kpi-value">{fmtInrShort(hero.outstanding)}</strong>
          <span className="rpt-kpi-hint">MNRE (CFA) + CSPDCL due</span>
        </button>
      </div>

      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'kW by stage' && <StageReport />}
      {tab === 'Lots at risk & LD' && <LdReport />}
      {tab === 'Completeness' && <CompletenessReport />}
      {tab === 'CSPDCL delays' && <DelayReport />}
      {tab === 'Receivables' && <ReceivablesReport />}
      {tab === 'IP performance' && <IpReport />}
      {tab === 'Activity log' && <ActivityReport />}
    </div>
  )
}

// 1 ---------------- kW by stage ----------------

function StageReport() {
  const bens = useBeneficiaries()
  const lots = useLotMap()
  const contracts = useContracts()
  const [by, setBy] = useState<'package' | 'district'>('package')

  const { groups, totals, stageSites } = useMemo(() => {
    const groups = new Map<string, Record<Stage, number>>()
    const totals = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>
    const stageSites = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>
    bens.forEach((b) => {
      const lot = lots.get(b.lotId)
      const key =
        by === 'package'
          ? contracts.find((c) => c.id === lot?.contractId)?.packageCode || 'No package'
          : b.district || lot?.district || 'No district'
      if (!groups.has(key)) groups.set(key, Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>)
      const st = stageOf(b)
      groups.get(key)![st] += b.sanctionedKw || 0
      totals[st] += b.sanctionedKw || 0
      stageSites[st] += 1
    })
    return { groups: Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0])), totals, stageSites }
  }, [bens, lots, contracts, by])
  const totalKw = STAGES.reduce((a, s) => a + totals[s], 0)
  const activeStages = STAGES.filter((s) => stageSites[s] > 0)

  if (!bens.length) {
    return (
      <Section title="kW at each stage">
        <EmptyBlock title="No beneficiaries yet" />
      </Section>
    )
  }

  return (
    <div className="stack">
      <GuideBanner
        tone="teal"
        title="Is report se kya pata chalta hai?"
        text="Dekhein ki aapka total solar capacity (kW) kis stage par kitna atka hai ya complete ho chuka hai. Niche Package ya District ke hisaab se compare kar sakte hain."
      />

      <Section
        title="kW Distribution by Stage"
        sub={`${totalKw.toLocaleString('en-IN')} kW across ${bens.length} total sites`}
      >
        <div className="rpt-visual-split">
          <SvgDonut
            segments={activeStages.map((s) => ({ label: s, value: totals[s], color: STAGE_COLORS[s] }))}
            centerValue={`${totalKw.toLocaleString('en-IN')}`}
            centerLabel="Total kW"
          />
          <div className="rpt-bars-wrap">
            {activeStages.map((s) => {
              const pct = totalKw ? Math.round((totals[s] / totalKw) * 100) : 0
              return (
                <div className="rpt-bar-item" key={s}>
                  <div className="rpt-bar-meta">
                    <span className="rpt-bar-label">
                      <span className="rpt-color-dot" style={{ background: STAGE_COLORS[s] }} />
                      {s} <span className="muted" style={{ fontWeight: 500 }}>({stageSites[s]} sites)</span>
                    </span>
                    <strong>
                      {totals[s].toLocaleString('en-IN')} kW · <span style={{ color: STAGE_COLORS[s] }}>{pct}%</span>
                    </strong>
                  </div>
                  <div className="rpt-bar-track">
                    <div
                      className="rpt-bar-fill"
                      style={{ width: `${pct}%`, background: STAGE_COLORS[s] }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </Section>

      <Section
        title={`kW by Stage × ${by === 'package' ? 'Package' : 'District'}`}
        sub="Har row me color bar se turant samjhein ki kaunsa package ya district aage hai."
        action={
          <div className="row">
            <select
              className="filter-select"
              value={by}
              onChange={(e) => setBy(e.target.value as typeof by)}
              aria-label="Group by"
            >
              <option value="package">By package</option>
              <option value="district">By district</option>
            </select>
            <CsvBtn
              onClick={() =>
                downloadCsv(`kw-by-stage-${by}.csv`, [
                  [by, ...STAGES, 'Total'],
                  ...groups.map(([k, r]) => [k, ...STAGES.map((s) => r[s]), STAGES.reduce((a, s) => a + r[s], 0)]),
                ])
              }
            />
          </div>
        }
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{by === 'package' ? 'Package' : 'District'}</th>
                <th>Visual Split</th>
                {STAGES.map((s) => (
                  <th key={s}>{s}</th>
                ))}
                <th>Total kW</th>
              </tr>
            </thead>
            <tbody>
              {groups.map(([k, r]) => {
                const t = STAGES.reduce((a, s) => a + r[s], 0)
                return (
                  <tr key={k}>
                    <td data-label={by === 'package' ? 'Package' : 'District'} className="strong-cell">{k}</td>
                    <td data-label="Visual Split" style={{ minWidth: 150 }}>
                      <div className="stage-bar" style={{ height: 10 }}>
                        {STAGES.filter((s) => r[s]).map((s) => (
                          <span
                            key={s}
                            title={`${s}: ${r[s]} kW`}
                            style={{ width: `${t ? (r[s] / t) * 100 : 0}%`, background: STAGE_COLORS[s] }}
                          />
                        ))}
                      </div>
                    </td>
                    {STAGES.map((s) => (
                      <td key={s} data-label={s} style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {r[s] ? (
                          <span style={{ color: STAGE_COLORS[s], fontWeight: 700 }}>{r[s]}</span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    ))}
                    <td data-label="Total kW" className="strong-cell" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{t}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  )
}

// 2 ---------------- Lots at risk & LD ----------------

function LdReport() {
  const summaries = useLotSummaries()
  const contracts = useContracts()
  const bens = useBeneficiaries()
  const settings = useSettings()
  const [onlyRisk, setOnlyRisk] = useState(true)

  const portfolio = useMemo(
    () => portfolioLdSummary(contracts, summaries, bens, settings),
    [contracts, summaries, bens, settings]
  )
  const rows = summaries
    .filter((s) => !s.allCommissioned && (!onlyRisk || isLotAtRisk(s)))
    .sort((a, b) => a.daysLeft - b.daysLeft)
  const packages = contracts
    .map((c) => {
      const ls = summaries.filter((s) => s.lot.contractId === c.id)
      return { c, ls, ld: packageLd(c, ls, settings.sla, portfolio.refundRows) }
    })
    .filter((p) => p.ls.length)

  return (
    <div className="stack">
      <GuideBanner
        tone="rose"
        title="LD Penalty & Risk Tracker (Sec-4 cl. 8.1)"
        text={`Unfinished lot value par har late hafte ${settings.sla.ldPercentPerWeek}% penalty lagti hai (maximum ${settings.sla.ldCapPercent}% contract value cap). Refund eligible aur Net LD alag-alag dikhaya gaya hai.`}
      />

      <div className="mini-stats">
        <MiniStat label="Unfinished LD (live)" value={fmtInrShort(portfolio.applied)} tone={portfolio.applied ? 'bad' : 'good'} hint={`Capped at ${settings.sla.ldCapPercent}% per contract`} />
        <MiniStat label="Total Accrued LD" value={fmtInrShort(portfolio.accrued)} tone={portfolio.accrued ? 'warn' : 'good'} hint="Incl. late finished sites" />
        <MiniStat label="Refund Eligible" value={fmtInrShort(portfolio.refundEligible)} tone="good" hint="Catch-up till 30 Apr 2027" />
        <MiniStat label="Net LD Liability" value={fmtInrShort(portfolio.net)} tone={portfolio.net ? 'bad' : 'good'} hint="Accrued − eligible refunds" />
      </div>

      <Section
        title={`Package-wise LD Breakdown (${settings.sla.ldCapPercent}% Cap Applied)`}
        action={
          <CsvBtn
            disabled={!packages.length}
            onClick={() =>
              downloadCsv('package-ld.csv', [
                ['Package', 'Contract value', 'Lots', 'Unfinished LD', 'Accrued LD', 'Cap', 'Refund Eligible', 'Net LD'],
                ...packages.map((p) => [
                  p.c.packageCode,
                  p.c.contractValue,
                  p.ls.length,
                  Math.round(p.ld.raw),
                  Math.round(p.ld.accrued),
                  Math.round(p.ld.cap),
                  Math.round(p.ld.refundEligible),
                  Math.round(p.ld.net),
                ]),
              ])
            }
          />
        }
      >
        {packages.length === 0 ? (
          <EmptyBlock title="No lots registered" />
        ) : (
          <div className="mini-stats">
            {packages.map((p) => (
              <MiniStat
                key={p.c.id}
                label={p.c.packageCode || p.c.contractName}
                value={fmtInrShort(p.ld.net)}
                tone={p.ld.net ? 'bad' : 'good'}
                hint={`Accrued ${fmtInrShort(p.ld.accruedCapped)} · Refund ${fmtInrShort(p.ld.refundEligible)} · Cap ${fmtInrShort(p.ld.cap)}`}
              />
            ))}
          </div>
        )}
      </Section>

      <Section
        title="Lots Overdue or Closing Soon"
        action={
          <div className="row">
            <label className="check-field">
              <input type="checkbox" checked={onlyRisk} onChange={(e) => setOnlyRisk(e.target.checked)} /> Only overdue or ≤ 7 days left
            </label>
            <CsvBtn
              disabled={!rows.length}
              onClick={() =>
                downloadCsv('lots-at-risk.csv', [
                  ['Lot', 'District', 'Due', 'One month from allotment', 'Days left', 'Sites', 'Commissioned', 'Unfinished value', 'LD weeks', 'LD'],
                  ...rows.map((s) => [
                    s.lot.lotNo,
                    s.lot.district,
                    s.dueDate,
                    s.monthDueDate,
                    s.daysLeft,
                    s.activeSites,
                    s.commissioned,
                    Math.round(s.unfinishedValue),
                    s.ldWeeks,
                    ldLabel(s, (n) => String(Math.round(n))),
                  ]),
                ])
              }
            />
          </div>
        }
      >
        {rows.length === 0 ? (
          <EmptyBlock title={onlyRisk ? 'Great! No lots at risk right now' : 'No open lots'} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Lot No.</th>
                  <th>District</th>
                  <th>Due</th>
                  <th>1 Month From D0</th>
                  <th>Days</th>
                  <th>Progress</th>
                  <th>Pending Sites</th>
                  <th>Unfinished Value</th>
                  <th>LD Amount</th>
                  <th>LD Weeks</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.lot.id}>
                    <td data-label="Lot No."><strong>{s.lot.lotNo}</strong></td>
                    <td data-label="District">{s.lot.district || '—'}</td>
                    <td data-label="Due">{fmtDate(s.dueDate)}</td>
                    <td data-label="1 Month From D0">{fmtDate(s.monthDueDate)}</td>
                    <td data-label="Days"><DaysChip days={s.daysLeft} /></td>
                    <td data-label="Progress"><ProgressBar pct={s.activeSites ? Math.round((s.commissioned / s.activeSites) * 100) : 0} /></td>
                    <td data-label="Pending Sites" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{s.activeSites - s.commissioned}</td>
                    <td data-label="Unfinished Value" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtInr(s.unfinishedValue)}</td>
                    <td data-label="LD Amount">{s.ldWeeks ? <Chip tone="bad">{ldLabel(s, fmtInr)}</Chip> : <Chip tone="good">Not late</Chip>}</td>
                    <td data-label="LD Weeks">{s.ldWeeks ? `${s.ldWeeks} wk` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  )
}

// 3 ---------------- Completeness ----------------

function CompletenessReport() {
  const bens = useBeneficiaries()
  const lots = useLotMap()
  const pos = usePurchaseOrders()
  const dispatches = useDispatches()
  const settings = useSettings()
  const [lotId, setLotId] = useState('')
  const [q, setQ] = useState('')
  const [onlyIncomplete, setOnlyIncomplete] = useState(true)

  const rows = useMemo(
    () =>
      bens
        .filter((b) => (!lotId || b.lotId === lotId) && stageOf(b) !== 'Dropped')
        .map((b) => {
          const items = completeness(
            b,
            { lotPos: pos.filter((p) => p.lotId === b.lotId && p.status === 'Received'), dispatch: dispatches.find((d) => d.id === b.dispatchId) },
            settings
          )
          return { b, pct: completenessPct(items), missing: items.filter((i) => !i.done) }
        }),
    [bens, lotId, pos, dispatches, settings]
  )
  const filtered = rows.filter((r) => {
    const t = q.toLowerCase()
    return (!t || [r.b.appNo, r.b.name].some((x) => x.toLowerCase().includes(t))) && (!onlyIncomplete || r.missing.length)
  })
  const paged = usePaged(filtered, 25)
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.pct, 0) / rows.length) : 0
  const completeCnt = rows.filter((r) => !r.missing.length).length
  const midCnt = rows.filter((r) => r.missing.length > 0 && r.pct >= 50).length
  const lowCnt = rows.filter((r) => r.missing.length > 0 && r.pct < 50).length

  return (
    <div className="stack">
      <GuideBanner
        tone="emerald"
        title="22-Item Billing Docket Readiness"
        text="Har beneficiary ke billing se pehle 22 mandatory documents/fields complete hone chahiye. Ye report batati hai kiska kitna % complete hai aur exactly kya missing hai."
      />

      <Section
        title="Checklist Overview"
        sub={`${rows.length} active sites · average ${avg}% complete`}
        action={
          <CsvBtn
            disabled={!filtered.length}
            onClick={() =>
              downloadCsv('beneficiary-completeness.csv', [
                ['Lot', 'Application', 'Name', 'Stage', 'Complete %', 'Missing items'],
                ...filtered.map((r) => [
                  lots.get(r.b.lotId)?.lotNo,
                  r.b.appNo,
                  r.b.name,
                  stageOf(r.b),
                  r.pct,
                  r.missing.map((m) => m.label).join(' | '),
                ]),
              ])
            }
          />
        }
      >
        <div className="rpt-visual-split" style={{ marginBottom: 16 }}>
          <SvgDonut
            segments={[
              { label: '100% Complete', value: completeCnt, color: '#059669' },
              { label: '50–99% Done', value: midCnt, color: '#f59e0b' },
              { label: 'Below 50%', value: lowCnt, color: '#e11d48' },
            ]}
            centerValue={`${avg}%`}
            centerLabel="Avg Ready"
          />
          <div className="mini-stats" style={{ margin: 0 }}>
            <MiniStat label="100% Complete" value={completeCnt} tone="good" hint="Ready for lot docket" />
            <MiniStat label="In Progress (50–99%)" value={midCnt} tone="warn" hint="Few items pending" />
            <MiniStat label="Needs Attention (<50%)" value={lowCnt} tone={lowCnt ? 'bad' : 'good'} hint="Multiple docs missing" />
          </div>
        </div>

        <div className="row" style={{ marginBottom: 10 }}>
          <div className="search-box table-search" style={{ minWidth: 220 }}>
            <Search className="w-4 h-4 text-slate-400" />
            <input placeholder="Search name or app no…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="filter-select" value={lotId} onChange={(e) => setLotId(e.target.value)} aria-label="Lot">
            <option value="">All lots</option>
            {Array.from(lots.values()).map((l) => (
              <option key={l.id} value={l.id}>
                {l.lotNo}
              </option>
            ))}
          </select>
          <label className="check-field">
            <input type="checkbox" checked={onlyIncomplete} onChange={(e) => setOnlyIncomplete(e.target.checked)} /> Incomplete only
          </label>
        </div>

        {filtered.length === 0 ? (
          <EmptyBlock title={rows.length ? 'All matching records are 100% complete!' : 'No beneficiaries yet'} />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Beneficiary Name</th>
                    <th>Application No.</th>
                    <th>Lot</th>
                    <th>Stage</th>
                    <th>Complete</th>
                    <th>Missing Items</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map((r) => (
                    <tr key={r.b.id}>
                      <td data-label="Beneficiary Name"><strong>{r.b.name}</strong></td>
                      <td data-label="Application No.">{r.b.appNo || '—'}</td>
                      <td data-label="Lot">{lots.get(r.b.lotId)?.lotNo || '—'}</td>
                      <td data-label="Stage">
                        <span className="chip" style={{ background: `${STAGE_COLORS[stageOf(r.b)]}18`, color: STAGE_COLORS[stageOf(r.b)], borderColor: `${STAGE_COLORS[stageOf(r.b)]}44` }}>
                          {stageOf(r.b)}
                        </span>
                      </td>
                      <td data-label="Complete"><ProgressBar pct={r.pct} /></td>
                      <td data-label="Missing Items" style={{ maxWidth: 420, whiteSpace: 'normal' }}>
                        {r.missing.length ? r.missing.map((m) => m.label).join(' · ') : <Chip tone="good">All 22 Done</Chip>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...paged} />
          </>
        )}
      </Section>
    </div>
  )
}

// 4 ---------------- Annex G delays ----------------

function DelayReport() {
  const bens = useBeneficiaries()
  const lots = useLotMap()
  const settings = useSettings()
  const [side, setSide] = useState<'' | 'CSPDCL' | 'RBP'>('CSPDCL')

  const allDelays = useMemo(
    () =>
      bens
        .flatMap((b) => annexGSteps(b, settings.sla).map((s) => ({ b, s })))
        .filter((r) => r.s.overBy > 0)
        .sort((a, b) => b.s.overBy - a.s.overBy),
    [bens, settings]
  )
  const cspdclCount = allDelays.filter((r) => r.s.side === 'CSPDCL').length
  const rbpCount = allDelays.filter((r) => r.s.side === 'RBP').length
  const rows = side ? allDelays.filter((r) => r.s.side === side) : allDelays
  const paged = usePaged(rows, 25)

  return (
    <div className="stack">
      <GuideBanner
        tone="blue"
        title="CSPDCL Delay Evidence (Annex G Timers)"
        text="CSPDCL side (inspection 5d, net-meter 7d, commissioning 2d) par hui delay ko prove karke Extension of Time (EoT) aur LD waiver claim kar sakte hain."
      />

      <div className="rpt-source-grid">
        <div className="rpt-source-card" style={{ borderColor: '#bfdbfe' }}>
          <div className="rpt-source-head">
            <strong>CSPDCL Side Delays (EoT Evidence)</strong>
            <Clock3 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="rpt-source-amount" style={{ color: '#1d4ed8' }}>{cspdclCount}</div>
          <div className="rpt-source-sub"><span>Steps exceeding Annex G working days</span></div>
        </div>
        <div className="rpt-source-card" style={{ borderColor: '#fde68a' }}>
          <div className="rpt-source-head">
            <strong>RBP Side Delays (Internal Action)</strong>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="rpt-source-amount" style={{ color: '#b45309' }}>{rbpCount}</div>
          <div className="rpt-source-sub"><span>Portal upload beyond allowed window</span></div>
        </div>
      </div>

      <Section
        title="Steps Beyond Allowed Working Days"
        sub="Working days exclude Sundays; public holidays are not modelled."
        action={
          <div className="row">
            <select className="filter-select" value={side} onChange={(e) => setSide(e.target.value as typeof side)} aria-label="Side">
              <option value="CSPDCL">CSPDCL side</option>
              <option value="RBP">RBP side</option>
              <option value="">Both</option>
            </select>
            <CsvBtn
              disabled={!rows.length}
              onClick={() =>
                downloadCsv('annex-g-delays.csv', [
                  ['Lot', 'Application', 'Name', 'Step', 'Side', 'Start', 'End', 'Allowed WD', 'Used WD', 'Over by'],
                  ...rows.map(({ b, s }) => [
                    lots.get(b.lotId)?.lotNo,
                    b.appNo,
                    b.name,
                    s.step,
                    s.side,
                    s.start,
                    s.end || 'pending',
                    s.allowedWorkingDays,
                    s.usedWorkingDays,
                    s.overBy,
                  ]),
                ])
              }
            />
          </div>
        }
      >
        {rows.length === 0 ? (
          <EmptyBlock title="No steps over their allowed days" />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Beneficiary Name</th>
                    <th>Application No.</th>
                    <th>Lot</th>
                    <th>Step</th>
                    <th>Side</th>
                    <th>Started</th>
                    <th>Completed</th>
                    <th>Allowed WD</th>
                    <th>Used WD</th>
                    <th>Over By</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map(({ b, s }) => (
                    <tr key={b.id + s.step}>
                      <td data-label="Beneficiary Name"><strong>{b.name}</strong></td>
                      <td data-label="Application No.">{b.appNo || '—'}</td>
                      <td data-label="Lot">{lots.get(b.lotId)?.lotNo || '—'}</td>
                      <td data-label="Step">{s.step}</td>
                      <td data-label="Side"><Chip tone={s.side === 'CSPDCL' ? 'info' : 'warn'}>{s.side}</Chip></td>
                      <td data-label="Started">{fmtDate(s.start)}</td>
                      <td data-label="Completed">{s.end ? fmtDate(s.end) : <Chip tone="warn">Pending</Chip>}</td>
                      <td data-label="Allowed WD" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{s.allowedWorkingDays}</td>
                      <td data-label="Used WD" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{s.usedWorkingDays}</td>
                      <td data-label="Over By"><Chip tone="bad">+{s.overBy} WD</Chip></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...paged} />
          </>
        )}
      </Section>
    </div>
  )
}

// 5 ---------------- Receivables ----------------

const SOURCES: PaymentSource[] = ['CFA (MNRE)', 'SFA + District share (CSPDCL)']

function ReceivablesReport() {
  const payments = useCollection<PaymentFollowUp>('payments')
  const summaries = useLotSummaries()
  const rows = summaries
    .filter((s) => s.commissioned > 0 || payments.some((p) => p.lotId === s.lot.id))
    .map((s) => {
      const p = payments.find((x) => x.lotId === s.lot.id)
      const bySrc = SOURCES.map((src) => {
        const expected = p?.expected.filter((e) => e.source === src).reduce((a, e) => a + e.amount, 0) || 0
        const received = p?.receipts.filter((r) => r.source === src).reduce((a, r) => a + r.gross, 0) || 0
        return { src, expected, received, due: Math.max(0, expected - received) }
      })
      const lastDesk = p?.movements.length ? [...p.movements].sort((a, b) => b.date.localeCompare(a.date))[0] : undefined
      const writeOff = p?.writeOff?.amount || 0
      return { s, p, bySrc, lastDesk, writeOff, totalDue: Math.max(0, bySrc.reduce((a, x) => a + x.due, 0) - writeOff) }
    })

  const sourceTotals = SOURCES.map((src) => ({
    src,
    expected: rows.reduce((a, r) => a + r.bySrc.find((x) => x.src === src)!.expected, 0),
    received: rows.reduce((a, r) => a + r.bySrc.find((x) => x.src === src)!.received, 0),
    due: rows.reduce((a, r) => a + r.bySrc.find((x) => x.src === src)!.due, 0),
  }))

  return (
    <div className="stack">
      <GuideBanner
        tone="amber"
        title="Payment Follow-up by Source"
        text="Lot-wise MNRE (CFA) aur CSPDCL (SFA + District share) ka expected, received aur pending amount dekhein — saath me ye bhi ki file abhi kis desk par hai."
      />

      <div className="rpt-source-grid">
        {sourceTotals.map((st, idx) => {
          const pct = st.expected ? Math.round((st.received / st.expected) * 100) : 0
          const color = idx === 0 ? '#0d9488' : '#2563eb'
          return (
            <div key={st.src} className="rpt-source-card" style={{ borderColor: idx === 0 ? '#99f6e4' : '#bfdbfe' }}>
              <div className="rpt-source-head">
                <strong>{st.src}</strong>
                <span className="rpt-color-dot" style={{ background: color, width: 10, height: 10 }} />
              </div>
              <div className="rpt-source-amount" style={{ color }}>{fmtInrShort(st.due)} <small style={{ fontSize: 11, fontWeight: 600, color: '#64748b' }}>due</small></div>
              <div className="rpt-bar-track">
                <div className="rpt-bar-fill" style={{ width: `${pct}%`, background: color }} />
              </div>
              <div className="rpt-source-sub">
                <span>Received: <b>{fmtInrShort(st.received)}</b> ({pct}%)</span>
                <span>Expected: <b>{fmtInrShort(st.expected)}</b></span>
              </div>
            </div>
          )
        })}
      </div>

      <Section
        title="Receivables per Lot"
        action={
          <CsvBtn
            disabled={!rows.length}
            onClick={() =>
              downloadCsv('receivables.csv', [
                ['Lot', ...SOURCES.flatMap((s) => [`${s} expected`, `${s} received`]), 'Write-off', 'Outstanding', 'Current desk', 'Closed'],
                ...rows.map((r) => [
                  r.s.lot.lotNo,
                  ...r.bySrc.flatMap((x) => [x.expected, x.received]),
                  r.writeOff,
                  r.totalDue,
                  r.lastDesk?.desk || '',
                  r.p?.closed ? 'Yes' : 'No',
                ]),
              ])
            }
          />
        }
      >
        {rows.length === 0 ? (
          <EmptyBlock title="No commissioned lots or payment records yet" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Lot</th>
                  {SOURCES.flatMap((s) => [
                    <th key={`${s}-recv`}>{s} Received</th>,
                    <th key={`${s}-exp`}>{s} Expected</th>,
                  ])}
                  <th>Outstanding</th>
                  <th>Current Desk</th>
                  <th>Last Movement</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.s.lot.id}>
                    <td data-label="Lot" className="strong-cell">{r.s.lot.lotNo}</td>
                    {r.bySrc.flatMap((x) => [
                      <td key={`${x.src}-recv`} data-label={`${x.src} Received`} style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtInrShort(x.received)}</td>,
                      <td key={`${x.src}-exp`} data-label={`${x.src} Expected`} style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtInrShort(x.expected)}</td>,
                    ])}
                    <td data-label="Outstanding">{r.totalDue > 0 ? <Chip tone="warn">{fmtInr(r.totalDue)}</Chip> : <Chip tone="good">{fmtInr(0)}</Chip>}</td>
                    <td data-label="Current Desk">{r.lastDesk?.desk || '—'}</td>
                    <td data-label="Last Movement">{r.lastDesk?.date ? fmtDate(r.lastDesk.date) : '—'}</td>
                    <td data-label="Status">{r.p ? r.p.closed ? <Chip tone="good">Closed</Chip> : <Chip tone="info">Following up</Chip> : <Chip>No record</Chip>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  )
}

// 6 ---------------- IP performance ----------------

function IpReport() {
  const ips = useIps()
  const bens = useBeneficiaries()
  const settings = useSettings()
  const rows = ips.map((ip) => {
    const mine = bens.filter((b) => b.ipId === ip.id)
    const installed = mine.filter((b) => b.installation.status === 'Submitted' || b.qc.history.length).length
    const rejections = mine.reduce((a, b) => a + b.qc.history.filter((h) => h.result === 'Rejected').length, 0)
    const passed = mine.filter((b) => b.qc.status === 'Passed').length
    const commissioned = mine.filter((b) => isCommissioned(b, settings)).length
    return { ip, assigned: mine.length, kw: mine.reduce((a, b) => a + b.sanctionedKw, 0), installed, rejections, passed, commissioned }
  })
  const max = Math.max(1, ...rows.map((r) => r.assigned))
  const totalAssigned = rows.reduce((a, r) => a + r.assigned, 0)
  const totalInst = rows.reduce((a, r) => a + r.installed, 0)
  const totalRej = rows.reduce((a, r) => a + r.rejections, 0)
  const totalComm = rows.reduce((a, r) => a + r.commissioned, 0)

  return (
    <div className="stack">
      <GuideBanner
        tone="violet"
        title="Installation Partner (IP) Scorecard"
        text="Compare karein ki kaunsa IP fast install kar raha hai, kiski QC rejection rate zyada hai, aur kitni sites successfully commission hui hain."
      />

      <div className="mini-stats">
        <MiniStat label="Total IPs" value={rows.length} />
        <MiniStat label="Assigned Sites" value={totalAssigned} />
        <MiniStat label="Commissioned" value={totalComm} tone="good" />
        <MiniStat label="Avg Rejection Rate" value={`${totalInst ? Math.round((totalRej / totalInst) * 100) : 0}%`} tone={totalRej ? 'warn' : 'good'} />
      </div>

      <Section
        title="Partner-wise Performance"
        sub="QC rejection rate = rejections ÷ installations submitted."
        action={
          <CsvBtn
            disabled={!rows.length}
            onClick={() =>
              downloadCsv('ip-performance.csv', [
                ['IP', 'Assigned', 'kW', 'Installed', 'QC passed', 'QC rejections', 'Commissioned'],
                ...rows.map((r) => [r.ip.name, r.assigned, r.kw, r.installed, r.passed, r.rejections, r.commissioned]),
              ])
            }
          />
        }
      >
        {rows.length === 0 ? (
          <EmptyBlock title="No installation partners" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>IP</th>
                  <th>Assigned Sites</th>
                  <th>Capacity (kW)</th>
                  <th>Installed</th>
                  <th>QC Passed</th>
                  <th>QC Rejections</th>
                  <th>Rejection Rate</th>
                  <th>Commissioned</th>
                  <th>Completion Share</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.ip.id}>
                    <td data-label="IP" className="strong-cell">{r.ip.name}</td>
                    <td data-label="Assigned Sites" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.assigned}</td>
                    <td data-label="Capacity (kW)" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.kw}</td>
                    <td data-label="Installed" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.installed}</td>
                    <td data-label="QC Passed" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.passed}</td>
                    <td data-label="QC Rejections">{r.rejections ? <Chip tone={r.installed && r.rejections / r.installed > 0.2 ? 'bad' : 'warn'}>{r.rejections}</Chip> : <Chip tone="good">0</Chip>}</td>
                    <td data-label="Rejection Rate" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.installed ? `${Math.round((r.rejections / r.installed) * 100)}%` : '0%'}</td>
                    <td data-label="Commissioned" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.commissioned}</td>
                    <td data-label="Completion Share" style={{ minWidth: 160 }}>
                      <div className="bar-row" style={{ gridTemplateColumns: '1fr 40px' }}>
                        <div className="track" style={{ height: 9 }}>
                          <span style={{ width: `${(r.assigned / max) * 100}%`, background: '#e2e8f0', display: 'flex' }}>
                            <span style={{ width: `${r.assigned ? (r.commissioned / r.assigned) * 100 : 0}%`, background: 'linear-gradient(90deg, #0d9488, #10b981)' }} />
                          </span>
                        </div>
                        <b>{r.assigned ? Math.round((r.commissioned / r.assigned) * 100) : 0}%</b>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  )
}

// 7 ---------------- Activity log ----------------

function entityBadgeClass(entity: string) {
  if (['Lot', 'Beneficiary', 'WorkOrder', 'Payment', 'Contract'].includes(entity)) {
    return `rpt-entity-pill rpt-entity-${entity}`
  }
  return 'rpt-entity-pill rpt-entity-default'
}

function ActivityReport() {
  const log = useCollection<ActivityLog>('activity')
  const [q, setQ] = useState('')
  const [userF, setUserF] = useState('')
  const [entity, setEntity] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const users = useMemo(() => Array.from(new Set(log.map((l) => l.by))).sort(), [log])
  const entities = useMemo(() => Array.from(new Set(log.map((l) => l.entity))).sort(), [log])
  const rows = log.filter((l) => {
    const d = indiaDay(l.at)
    const t = q.toLowerCase()
    return (
      (!t || [l.action, l.entityId].some((x) => x.toLowerCase().includes(t))) &&
      (!userF || l.by === userF) &&
      (!entity || l.entity === entity) &&
      (!from || d >= from) &&
      (!to || d <= to)
    )
  })
  const paged = usePaged(rows, 50)

  return (
    <div className="stack">
      <GuideBanner
        tone="slate"
        title="Complete Database Audit Trail"
        text="Kis user ne kab, kis Lot/Beneficiary/WorkOrder/Payment par kya change kiya — poori live history yahan date aur user filter ke saath milti hai."
      />

      <Section
        title="Activity Log"
        sub="Live audit trail synced from database (latest actions first)."
        action={
          <CsvBtn
            disabled={!rows.length}
            onClick={() =>
              downloadCsv('activity-log.csv', [
                ['Time', 'User', 'Entity', 'Entity ID', 'Action'],
                ...rows.map((l) => [l.at, l.by, l.entity, l.entityId, l.action]),
              ])
            }
          />
        }
      >
        <div className="row" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <div className="search-box table-search" style={{ minWidth: 200 }}>
            <Search className="w-4 h-4 text-slate-400" />
            <input placeholder="Search action or ID…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="filter-select" value={userF} onChange={(e) => setUserF(e.target.value)} aria-label="User">
            <option value="">All users</option>
            {users.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
          <select className="filter-select" value={entity} onChange={(e) => setEntity(e.target.value)} aria-label="Entity">
            <option value="">All entities</option>
            {entities.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
          <input type="date" className="filter-select" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
          <input type="date" className="filter-select" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        </div>
        {rows.length === 0 ? (
          <EmptyBlock title={log.length ? 'No entries match' : 'No activity recorded yet'} />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>User</th>
                    <th>Entity</th>
                    <th>Entity ID</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map((l) => (
                    <tr key={l.id}>
                      <td data-label="Time">{fmtDateTime(l.at)}</td>
                      <td data-label="User"><strong>{l.by}</strong></td>
                      <td data-label="Entity"><span className={entityBadgeClass(l.entity)}>{l.entity}</span></td>
                      <td data-label="Entity ID">{l.entityId || '—'}</td>
                      <td data-label="Action" style={{ maxWidth: 340, whiteSpace: 'normal' }}>{l.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...paged} />
          </>
        )}
      </Section>
    </div>
  )
}
