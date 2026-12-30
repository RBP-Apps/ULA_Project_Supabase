import type { PaymentFollowUp, PaymentSource, Docket } from '@/lib/ula/types'
import { indiaDay, daysBetween, fmtInr, indiaToday, today } from '@/lib/ula/workflow-core'

export const SOURCES: PaymentSource[] = ['CFA (MNRE)', 'SFA + District share (CSPDCL)']
export const DESKS = ['District office', 'Circle office', 'HO (RA&PM)', 'Accounts', 'Paid'] as const

/** Why this payment file cannot be saved, or null. Used by the form and by the server. */
export function paymentError(p: PaymentFollowUp, before?: PaymentFollowUp, asOf = indiaToday()): string | null {
  const known = (list: { id: string }[] | undefined, id: string) => (list || []).some((x) => x.id === id)
  if ((p.expected || []).some((e) => !(Number(e.amount) >= 0) || !SOURCES.includes(e.source))) return 'Expected amounts must be zero or more'
  for (const m of p.movements || []) {
    if (known(before?.movements, m.id)) continue
    if (!m.desk) return 'Select the desk'
    if (!m.date || m.date > asOf) return 'File movement date must be today or earlier'
  }
  if ((p.queries || []).some((q) => !(q.query || '').trim())) return 'Enter the query text'
  const utr = (r: { utr: string }) => (r.utr || '').trim().toLowerCase()
  for (const r of p.receipts || []) {
    const old = (before?.receipts || []).find((x) => x.id === r.id)
    if (old && JSON.stringify(old) === JSON.stringify(r)) continue
    if (!SOURCES.includes(r.source)) return 'Select the paying source'
    if (!r.date || r.date > asOf) return 'Receipt date must be today or earlier'
    if (!(r.gross > 0)) return 'Gross amount must be greater than 0'
    if ([r.tds, r.ld, r.otherDeduction].some((v) => Number(v) < 0)) return 'Deductions cannot be negative'
    if (r.gross - r.tds - r.ld - r.otherDeduction < 0) return 'Deductions exceed the gross amount'
    if (!utr(r)) return 'UTR / bank reference is required for reconciliation'
    if (p.receipts.some((x) => x.id !== r.id && utr(x) === utr(r))) return 'A receipt with this UTR already exists'
  }
  const s = paymentStats(p, undefined, 0)
  const w = p.writeOff
  if (w && JSON.stringify(w) !== JSON.stringify(before?.writeOff)) {
    if (!(w.amount > 0) || w.amount > s.expected - s.gross + 1) return `Write-off must be between 1 and the outstanding ${fmtInr(Math.max(0, s.expected - s.gross))}`
    if (!(w.approvedBy || '').trim() || !(w.reason || '').trim()) return 'Approver (Director) and reason are required'
  }
  if (p.closed && !before?.closed && s.outstanding > 1) return `Cannot close: ${fmtInr(s.outstanding)} still outstanding. Record receipts or an approved write-off.`
  return null
}

export interface PaymentStats {
  expected: number
  gross: number
  deductions: number
  net: number
  writeOff: number
  outstanding: number
  bySource: Record<PaymentSource, { expected: number; gross: number; outstanding: number }>
  lastActivity: string
  idleDays: number
  idle: boolean
  desk: string
  openQueries: number
}

export function paymentStats(p: PaymentFollowUp, docket: Docket | undefined, idleLimit: number): PaymentStats {
  const expected = p.expected.reduce((a, e) => a + (e.amount || 0), 0)
  const gross = p.receipts.reduce((a, r) => a + r.gross, 0)
  const deductions = p.receipts.reduce((a, r) => a + r.tds + r.ld + r.otherDeduction, 0)
  const net = p.receipts.reduce((a, r) => a + r.net, 0)
  const writeOff = p.writeOff?.amount || 0
  const outstanding = Math.max(0, expected - gross - writeOff)
  const bySource = Object.fromEntries(
    SOURCES.map((s) => {
      const ex = p.expected.filter((e) => e.source === s).reduce((a, e) => a + e.amount, 0)
      const g = p.receipts.filter((r) => r.source === s).reduce((a, r) => a + r.gross, 0)
      return [s, { expected: ex, gross: g, outstanding: Math.max(0, ex - g) }]
    })
  ) as PaymentStats['bySource']
  const dates = [
    indiaDay(docket?.submittedAt),
    ...p.movements.map((m) => m.date),
    ...p.receipts.map((r) => r.date),
    ...p.queries.flatMap((q) => [indiaDay(q.raisedAt), indiaDay(q.repliedAt)]),
  ].filter(Boolean)
  const lastActivity = dates.sort().slice(-1)[0] || ''
  const idleDays = lastActivity ? Math.max(0, daysBetween(lastActivity, today())) : 0
  const lastMove = [...p.movements].sort((a, b) => a.date.localeCompare(b.date)).slice(-1)[0]
  return {
    expected,
    gross,
    deductions,
    net,
    writeOff,
    outstanding,
    bySource,
    lastActivity,
    idleDays,
    idle: !p.closed && idleDays > idleLimit,
    desk: p.closed ? 'Closed' : lastMove?.desk || '—',
    openQueries: p.queries.filter((q) => !q.reply.trim()).length,
  }
}
