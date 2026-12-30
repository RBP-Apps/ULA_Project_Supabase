// Business rules for the CSPDCL ULA lot workflow (RfS CSPDCL/NIT/ULA-114.23 + Corrigendum-1).
// No 'use client' here: this module is shared by the browser UI and the server-side AI assistant.
// Pure functions over stored records: pages derive every status, count and date from here.

import type {
  Beneficiary,
  Lot,
  Settings,
  SlaConfig,
  PurchaseOrder,
  Dispatch,
  InstallationData,
} from './types'
import type { Contract } from '../types'

// ---------------- dates ----------------

export function today(): string {
  const d = new Date()
  return toYmd(d)
}

/** Date in India, whatever clock the server or browser runs on. Used where a date is checked against today. */
export function indiaToday(): string {
  return new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10)
}

/** The date in India of a date or a time stamp. */
export const indiaDay = (s?: string): string =>
  !s ? '' : s.length <= 10 ? s : Number.isNaN(Date.parse(s)) ? s.slice(0, 10) : new Date(Date.parse(s) + 5.5 * 3_600_000).toISOString().slice(0, 10)

export function toYmd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseYmd(s: string): Date | null {
  if (!s) return null
  const d = new Date(s.length <= 10 ? `${s}T00:00:00` : s)
  return isNaN(d.getTime()) ? null : d
}

export function addDays(date: string, days: number): string {
  const d = parseYmd(date)
  if (!d) return ''
  d.setDate(d.getDate() + days)
  return toYmd(d)
}

/** Working days exclude Sundays (public holidays are not modelled). */
export function addWorkingDays(date: string, days: number): string {
  const d = parseYmd(date)
  if (!d) return ''
  let left = days
  while (left > 0) {
    d.setDate(d.getDate() + 1)
    if (d.getDay() !== 0) left--
  }
  return toYmd(d)
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  const da = parseYmd(indiaDay(a))
  const db = parseYmd(indiaDay(b))
  if (!da || !db) return 0
  return Math.round((db.getTime() - da.getTime()) / 86_400_000)
}

export function workingDaysBetween(a: string, b: string): number {
  const da = parseYmd(indiaDay(a))
  const db = parseYmd(indiaDay(b))
  if (!da || !db || db <= da) return 0
  let n = 0
  const d = new Date(da)
  while (d < db) {
    d.setDate(d.getDate() + 1)
    if (d.getDay() !== 0) n++
  }
  return n
}

export function hoursSince(iso: string): number {
  const d = parseYmd(iso)
  if (!d) return 0
  return (Date.now() - d.getTime()) / 3_600_000
}

export function fmtDate(s?: string): string {
  if (!s) return '—'
  const d = parseYmd(s)
  if (!d) return s
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function fmtDateTime(s?: string): string {
  if (!s) return '—'
  const d = parseYmd(s)
  if (!d) return s
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function fmtInr(n: number): string {
  if (!isFinite(n)) return '₹0'
  return `₹${Math.round(n).toLocaleString('en-IN')}`
}

export function fmtInrShort(n: number): string {
  if (Math.abs(n) >= 10_000_000) return `₹${(n / 10_000_000).toFixed(2)} Cr`
  if (Math.abs(n) >= 100_000) return `₹${(n / 100_000).toFixed(2)} L`
  return fmtInr(n)
}

export function nowIso() {
  return new Date().toISOString()
}

// ---------------- settings ----------------

export const DEFAULT_SLA: SlaConfig = {
  surveyDays: 5,
  commissionDaysAfterReport: 25,
  designTargetDay: 6,
  materialReadyTargetDay: 7,
  installEndTargetDay: 20,
  qcHours: 24,
  portalUploadWorkingDays: 2,
  docketDays: 3,
  cspdclInspectDays: 5,
  cspdclMeterDays: 7,
  cspdclCommissionDays: 2,
  ldPercentPerWeek: 1,
  ldCapPercent: 10,
  workOrderAcceptHours: 24,
  vehicleReceiveHours: 48,
  paymentIdleDays: 7,
  ticketCloseHours: 72,
  photoMaxDistanceM: 0, // set by RBP in Settings
}

// L1 rate card from the PDF (Rs per site, excl. GST). Editable in Settings.
export const DEFAULT_SETTINGS: Settings = {
  rateCard: [
    { kw: 1, rate: 50370 },
    { kw: 2, rate: 88670 },
  ],
  sla: DEFAULT_SLA,
  districts: [],
  circles: [],
  divisions: [],
  subDivisions: [],
  blocks: [],
  cmcSharePercent: 20,
  minPrCommissioning: 75,
  minCufCmc: 19,
  photoPolicy: 'strict',
}

export function mergeSettings(s: Partial<Settings> | null): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...(s || {}),
    sla: { ...DEFAULT_SLA, ...((s && s.sla) || {}) },
    rateCard: s?.rateCard?.length ? s.rateCard : DEFAULT_SETTINGS.rateCard,
  }
}

// ---------------- project limits (test report points 9 and 12) ----------------

/** System sizes allowed in this project. */
export const ALLOWED_KW = [1, 2]

/** CSPDCL consumer (BP) numbers have 10 digits. Returns the problem, or null. */
export function bpNumberError(bp: string): string | null {
  const v = (bp || '').trim()
  if (!v) return 'Consumer (BP) number is missing'
  return /^\d{10}$/.test(v) ? null : `Consumer (BP) number "${v}" is not valid (10 digits needed)`
}

export function sameDistrict(a?: string, b?: string): boolean {
  const norm = (s?: string) => (s || '').trim().replace(/\s+/g, ' ').toLowerCase()
  return norm(a) === norm(b)
}

/** Share in %, the same everywhere. 100 only when everything is done, 0 when there is nothing. */
export function sharePct(done: number, total: number): number {
  if (!(total > 0) || !(done > 0)) return 0
  return done >= total ? 100 : Math.min(99, Math.round((done / total) * 100))
}

/** Commissioned kW against all kW, without dropped sites (Dashboard and Reports). */
export function commissionedKw(sites: { stage: Stage; kw: number }[]) {
  const active = sites.filter((s) => s.stage !== 'Dropped')
  const sum = (list: typeof active) => list.reduce((a, s) => a + (Number(s.kw) || 0), 0)
  const total = sum(active)
  const done = sum(active.filter((s) => s.stage === 'Commissioned'))
  return { total, done, pct: sharePct(done, total) }
}

// ---------------- rates & values ----------------

/**
 * Resolve approved site rate excl. GST strictly from contract rate card (PDF p.5: 1 kW = ₹50,370; 2 kW = ₹88,670)
 * or exact match in Settings rateCard. Does NOT extrapolate/prorate unsupported capacities.
 */
export function getApprovedRateForKw(
  kw: number,
  settings: Settings,
  contract?: Contract
): { rate: number; supported: boolean } {
  if (!kw || kw <= 0) return { rate: 0, supported: false }
  if (contract) {
    if (kw === 1 && typeof contract.rate1kw === 'number' && contract.rate1kw > 0) {
      return { rate: contract.rate1kw, supported: true }
    }
    if (kw === 2 && typeof contract.rate2kw === 'number' && contract.rate2kw > 0) {
      return { rate: contract.rate2kw, supported: true }
    }
  }
  const exact = settings.rateCard.find((r) => r.kw === kw && r.rate > 0)
  if (exact) return { rate: exact.rate, supported: true }
  return { rate: 0, supported: false }
}

/** Site value excl. GST from approved rate card only. Returns 0 for unsupported capacities (no assumed proration). */
export function siteValue(kw: number, settings: Settings, contract?: Contract): number {
  return getApprovedRateForKw(kw, settings, contract).rate
}

/** Beneficiary-wise District Share aggregation (government/district share only — zero beneficiary collection). */
export function lotDistrictShareTotals(lotId: string, bens: Beneficiary[]) {
  let applicable = 0
  let received = 0
  let pending = 0
  let receivedCount = 0
  let partialCount = 0
  let pendingCount = 0
  let count = 0
  for (const b of bens) {
    if (b.lotId !== lotId || stageOf(b) === 'Dropped') continue
    const ds = b.districtShare
    if (!ds || ds.status === 'Not Applicable') continue
    const app = Math.max(0, Number(ds.applicableAmount) || 0)
    const rec = Math.max(0, Number(ds.receivedAmount) || 0)
    const pend = Math.max(0, app - rec)
    applicable += app
    received += rec
    pending += pend
    count++
    if (app > 0 && rec >= app) receivedCount++
    else if (rec > 0) partialCount++
    else pendingCount++
  }
  return { applicable, received, pending, count, receivedCount, partialCount, pendingCount }
}

// ---------------- beneficiary factory ----------------

export const INSTALL_CHECKLIST = [
  'Structure erected and anchored',
  'Modules mounted',
  'Inverter installed',
  'ACDB installed',
  'DCDB installed',
  'Earthing done (3 pits)',
  'Lightning arrester (LA) installed',
  'Cabling and conduits complete',
  'Data logger installed',
  'Danger and caution signage fixed',
]

/** The approved design decides whether a site has a DC distribution box (point 25). Old designs do not say, so it stays needed. */
export const dcdbNeeded = (b: Pick<Beneficiary, 'design'>) => b.design?.dcdb !== 'Not required'
export const installChecklist = (b: Pick<Beneficiary, 'design'>) => (dcdbNeeded(b) ? INSTALL_CHECKLIST : INSTALL_CHECKLIST.filter((c) => c !== 'DCDB installed'))
/** The stored name of a photo or check stays 'ACDB / DCDB'; only its wording changes for a site without a DCDB. */
export const boxLabel = (name: string, b?: Pick<Beneficiary, 'design'>) => (b && !dcdbNeeded(b) ? name.replace('ACDB / DCDB', 'ACDB (no DCDB in the design)') : name)

export const INSTALL_PHOTOS = [
  'Array (full view)',
  'Structure',
  'Inverter',
  'ACDB / DCDB',
  'Earthing',
  'Grid connection point',
  'Beneficiary with plant',
]

export const SURVEY_PHOTO_MIN = 3 // roof, available space, shade obstacles

export const PORTAL_FIELDS = [
  'Installation details',
  'Installation photos',
  'Module and inverter serials',
  'DCR certificate',
  'Electricity bill',
]

export const ROOF_TYPES = ['RCC flat', 'Sloped RCC', 'Tin / metal sheet', 'Asbestos', 'Tiled', 'Other']
export const STRUCTURE_TYPES = ['Standard elevated (GI)', 'Low-rise (RCC)', 'Sloped-roof mount', 'Custom']
export const ORIENTATIONS = ['South', 'South-East', 'South-West', 'East', 'West', 'Flat / tilt frame']
export const SHADE_LEVELS = ['No shade', 'Minor (< 10%)', 'Moderate (10–25%)', 'Heavy (> 25%)']

export function blankInstallation(): InstallationData {
  return {
    status: 'Not Started',
    checklist: {},
    moduleSerialsScanned: [],
    inverterSerialScanned: '',
    loggerId: '',
    simNo: '',
    loggerLive: false,
    photos: {},
    consumerSigned: false,
    prReading: 0,
    trainingDone: false,
    omManualHanded: false,
    remarks: '',
  }
}

export function blankBeneficiary(p: Partial<Beneficiary> & { id: string; lotId: string }): Beneficiary {
  const now = nowIso()
  return {
    appNo: '',
    name: '',
    address: '',
    mobile: '',
    consumerNo: '',
    sanctionedKw: 0,
    district: '',
    division: '',
    subDivision: '',
    aeName: '',
    moduleMake: '',
    moduleWp: 0,
    almmModel: '',
    moduleSerials: [],
    inverterMake: '',
    inverterSerial: '',
    survey: {
      status: 'Pending',
      surveyDate: '',
      surveyor: '',
      roofType: '',
      usableArea: 0,
      shade: '',
      orientation: '',
      structureType: '',
      existingRts: '',
      feasible: '',
      feasibilityRemarks: '',
      consumerSigned: false,
      photos: [],
      cspdclReview: '',
    },
    design: {
      status: 'Pending',
      layout: '',
      structureType: '',
      designType: '',
      tool: '',
      expectedYield: 0,
      approvedBy: '',
      remarks: '',
    },
    installation: blankInstallation(),
    qc: { status: 'Pending', history: [] },
    portal: { fields: {}, uploadedBy: '', netMeterAppliedDate: '', remarks: '' },
    commissioning: {
      inspectionDate: '',
      aeName: '',
      jirSignedConsumer: false,
      jirSignedAe: false,
      jirSignedRbp: false,
      meterInstalledDate: '',
      certificateSigned: false,
      prAtCommissioning: 0,
      commissionedDate: '',
      remarks: '',
    },
    createdAt: now,
    updatedAt: now,
    ...p,
  }
}

// ---------------- stages ----------------

export const STAGES = [
  'Survey',
  'CSPDCL Review',
  'Design',
  'Awaiting Dispatch',
  'In Transit',
  'Installation',
  'QC',
  'Portal Update',
  'Inspection',
  'Commissioning',
  'Commissioned',
  'Dropped',
] as const
export type Stage = (typeof STAGES)[number]

export const STAGE_ROUTE: Record<Stage, string> = {
  Survey: '/survey',
  'CSPDCL Review': '/survey',
  Design: '/design',
  'Awaiting Dispatch': '/dispatch',
  'In Transit': '/dispatch',
  Installation: '/installation',
  QC: '/qc',
  'Portal Update': '/portal-update',
  Inspection: '/jcr-status',
  Commissioning: '/commissioning',
  Commissioned: '/invoicing',
  Dropped: '/survey',
}

export function isSurveyFeasibleCleared(b: Beneficiary) {
  if (b.survey.status !== 'Accepted') return false
  if (b.survey.feasible === 'Yes') return true
  return b.survey.cspdclReview === 'Approved'
}

export function jirComplete(b: Beneficiary) {
  const c = b.commissioning
  return !!(c.inspectionDate && c.jir && c.jirSignedConsumer && c.jirSignedAe && c.jirSignedRbp)
}

export function isCommissioned(b: Beneficiary, settings?: Settings) {
  const c = b.commissioning
  const minPr = settings?.minPrCommissioning ?? 75
  return !!(
    jirComplete(b) &&
    c.meterInstalledDate &&
    c.certificate &&
    c.certificateSigned &&
    c.commissionedDate &&
    c.prAtCommissioning >= minPr
  )
}

export function stageOf(b: Beneficiary): Stage {
  const s = b.survey
  if (s.cspdclReview === 'Rejected' || s.existingRts === 'Yes') {
    if (s.status === 'Accepted') return 'Dropped'
  }
  if (s.status !== 'Accepted') return 'Survey'
  if (s.feasible === 'No' && s.cspdclReview !== 'Approved') return 'CSPDCL Review'
  if (b.design.status !== 'Approved') return 'Design'
  if (!b.dispatchedAt) return 'Awaiting Dispatch'
  if (!b.received) return 'In Transit'
  if (b.installation.status !== 'Submitted') return 'Installation'
  if (b.qc.status !== 'Passed') return 'QC'
  if (!b.portal.uploadedAt) return 'Portal Update'
  if (!jirComplete(b)) return 'Inspection'
  if (!isCommissioned(b)) return 'Commissioning'
  return 'Commissioned'
}

export const STAGE_TONE: Record<Stage, string> = {
  Survey: 'Pending',
  'CSPDCL Review': 'Under Review',
  Design: 'In Progress',
  'Awaiting Dispatch': 'Pending',
  'In Transit': 'In Progress',
  Installation: 'In Progress',
  QC: 'Under Review',
  'Portal Update': 'Submitted',
  Inspection: 'Scheduled',
  Commissioning: 'Scheduled',
  Commissioned: 'Completed',
  Dropped: 'Rejected',
}

/** Refuses work saved ahead of its stage. Checks only what this save adds, so old records stay editable. */
export function stageOrderError(before: Beneficiary | undefined, after: Beneficiary): string | null {
  const stage = stageOf(after)
  const reached = stage === 'Dropped' ? -1 : STAGES.indexOf(stage)
  const changed = (get: (b: Beneficiary) => unknown) => Boolean(get(after)) && get(after) !== (before ? get(before) : undefined)
  const isNew = (get: (b: Beneficiary) => unknown) => Boolean(get(after)) && !(before && get(before))
  const steps: [boolean, Stage, string][] = [
    [after.design?.status === 'Submitted' && changed((b) => b.design?.status), 'Design', 'Design cannot be submitted'],
    [after.design?.status === 'Approved' && changed((b) => b.design?.status), 'Awaiting Dispatch', 'Design cannot be approved'],
    [isNew((b) => b.dispatchedAt), 'In Transit', 'Material cannot be dispatched'],
    [isNew((b) => b.received), 'Installation', 'Material cannot be received'],
    [after.installation?.status === 'Submitted' && changed((b) => b.installation?.status), 'QC', 'Installation cannot be submitted'],
    [after.qc?.status === 'Passed' && changed((b) => b.qc?.status), 'Portal Update', 'QC cannot be passed'],
    [isNew((b) => b.portal?.uploadedAt), 'Inspection', 'Portal upload cannot be recorded'],
    [isNew((b) => b.commissioning?.inspectionDate), 'Inspection', 'Inspection cannot be recorded'],
    [isNew((b) => b.commissioning?.commissionedDate), 'Commissioning', 'Commissioning cannot be recorded'],
  ]
  const bad = steps.find(([added, needs]) => added && reached < STAGES.indexOf(needs))
  return bad ? `${bad[2]}: this site is still at the ${stage} stage.` : null
}

// ---------------- gates (return list of missing items; empty = gate open) ----------------

export interface GateItem {
  label: string
  done: boolean
}

/** The site is visited after its lot is allotted (D0), and not later than today. */
export function surveyDateError(date: string | undefined, allotted: string | undefined, asOf = indiaToday()): string | null {
  if (!date) return null
  if (date.slice(0, 10) > asOf) return 'Survey date cannot be in the future'
  return allotted && date.slice(0, 10) < allotted.slice(0, 10) ? `Survey date cannot be before the lot allotment date (D0) ${fmtDate(allotted.slice(0, 10))}` : null
}

/** Every item the survey must carry (PDF: stage 2 gate, Survey module and the 22-item checklist). */
export function surveyRequirements(b: Beneficiary, lot: Pick<Lot, 'allotmentDate'> | undefined): GateItem[] {
  const s = b.survey
  const photos = s.photos?.length || 0
  const badDate = surveyDateError(s.surveyDate, lot?.allotmentDate)
  // A site taken from the portal list may come without these (point 13)
  const blank = [['Beneficiary name', b.name], ['Address', b.address], ['Sanctioned kW', b.sanctionedKw]].filter(([, v]) => !v)
  const items: GateItem[] = [
    ...blank.map(([label]) => ({ label: String(label), done: false })),
    { label: badDate || 'Survey date', done: !!s.surveyDate && !badDate },
    { label: 'Roof type', done: !!s.roofType },
    { label: 'Usable roof area', done: Number(s.usableArea) > 0 },
    { label: 'Shade assessment', done: !!s.shade },
    { label: 'Orientation', done: !!s.orientation },
    { label: 'Structure type', done: !!s.structureType },
    { label: 'Existing rooftop solar declaration', done: !!s.existingRts },
    { label: 'Feasibility decision', done: !!s.feasible },
    { label: 'Latest electricity bill', done: !!s.electricityBill },
    {
      label: `Pre-installation geotagged photos: roof, space, shade obstacles (${Math.min(photos, SURVEY_PHOTO_MIN)} of ${SURVEY_PHOTO_MIN})`,
      done: photos >= SURVEY_PHOTO_MIN && s.photos.every((p) => typeof p.lat === 'number' && typeof p.lng === 'number'),
    },
    { label: 'Consumer signature', done: !!s.consumerSigned && !!s.signature },
  ]
  if (s.feasible === 'No') items.push({ label: 'Reason for non-feasibility', done: !!(s.feasibilityRemarks || '').trim() })
  return items
}

export function surveyGate(b: Beneficiary, lot: Pick<Lot, 'allotmentDate'> | undefined): string[] {
  return surveyRequirements(b, lot).filter((i) => !i.done).map((i) => i.label)
}

export function designGate(b: Beneficiary): string[] {
  const d = b.design
  const m: string[] = []
  if (!d.layout.trim()) m.push('Layout description')
  if (!d.structureType) m.push('Structure type')
  if (!d.tool) m.push('Simulation tool')
  if (!d.simulationReport) m.push('Simulation report upload')
  return m
}

/** Location of the site: the first survey photo that carries GPS. */
export function surveyLocation(b: Beneficiary): { lat: number; lng: number } | null {
  const p = (b.survey?.photos || []).find((x) => typeof x.lat === 'number' && typeof x.lng === 'number')
  return p ? { lat: p.lat!, lng: p.lng! } : null
}

/** Why a photo taken here cannot belong to this site, or null. */
export function photoDistanceError(b: Beneficiary, at: { lat?: number; lng?: number }, settings?: Settings): string | null {
  const site = surveyLocation(b)
  const limit = Number(settings?.sla?.photoMaxDistanceM) || 0
  if (typeof at.lat !== 'number' || typeof at.lng !== 'number') return 'has no GPS location'
  if (!site || !limit) return null
  const m = distanceMeters(site, { lat: at.lat, lng: at.lng })
  return m > limit ? `was taken ${m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`} from the survey location (limit ${limit} m)` : null
}

/** Without this limit no site can go to QC. The value is decided by management, never assumed. */
export const photoLimitMissing = (settings?: Settings) => !(Number(settings?.sla?.photoMaxDistanceM) > 0)

/** Area lists that are still empty in Settings › Areas. Billing needs a division and a sub-division on every site. */
export function emptyAreaLists(settings: Pick<Settings, 'circles' | 'divisions' | 'subDivisions' | 'blocks'>): string[] {
  const lists: [string, string[]][] = [['Circle', settings.circles], ['Division', settings.divisions], ['Sub-division', settings.subDivisions], ['Block', settings.blocks]]
  return lists.filter(([, l]) => !l?.length).map(([name]) => name)
}

/** Everything about photo locations that stops a submission to QC, and QC itself. */
export function photoLocationProblems(b: Beneficiary, settings?: Settings): string[] {
  const photos = Object.entries(b.installation?.photos || {}).filter(([, p]) => p)
  if (!photos.length) return []
  if (!surveyLocation(b)) return ['Survey photos have no GPS, so the photo location cannot be checked']
  if (photoLimitMissing(settings)) return ['Photo distance limit is not set (Settings › General & SLA)']
  return photos.flatMap(([slot, p]) => {
    const bad = photoDistanceError(b, p!, settings)
    return bad ? [`Photo "${slot}" ${bad}`] : []
  })
}

export function installationGate(b: Beneficiary, settings?: Settings): string[] {
  const i = b.installation
  const m: string[] = []
  installChecklist(b).forEach((c) => {
    if (!i.checklist[c]) m.push(c)
  })
  const missingSerials = b.moduleSerials.filter((s) => !i.moduleSerialsScanned.includes(s))
  if (!b.moduleSerials.length) m.push('Module serials not dispatched against this beneficiary')
  else if (missingSerials.length) m.push(`${missingSerials.length} module serial(s) not re-scanned`)
  const foreign = i.moduleSerialsScanned.filter((s) => s && !b.moduleSerials.includes(s))
  if (foreign.length) m.push(`${foreign.length} scanned serial(s) were not dispatched to this site`)
  if (!b.inverterSerial || i.inverterSerialScanned !== b.inverterSerial) m.push('Inverter serial re-scan')
  if (!(i?.loggerId || '').trim()) m.push('Data logger ID')
  if (!(i?.simNo || '').trim()) m.push('SIM number')
  if (!i.loggerLive) m.push('Data logger live confirmation')
  INSTALL_PHOTOS.forEach((p) => {
    if (!i.photos[p]) m.push(`Photo: ${boxLabel(p, b)}`)
  })
  if (!i.installReport) m.push('Installation report (signed)')
  else if (sameFile(i.installReport, b.design?.simulationReport)) m.push('Installation report (signed): the simulation report was attached instead')
  if (!i.consumerSigned) m.push('Consumer signature on installation report')
  if (!(i.prReading > 0)) m.push('PR reading')
  if (!i.trainingDone) m.push('Consumer training')
  if (!i.omManualHanded) m.push('O&M manual and warranty card handed over')
  if (!i.installedAt) m.push('Installation date')
  m.push(...photoLocationProblems(b, settings))
  return m
}

const sameFile = (a?: { id: string; name: string; size: number }, b?: { id: string; name: string; size: number }) =>
  Boolean(a && b && (a.id === b.id || (a.name === b.name && a.size === b.size)))

/** With the purchase orders given, the DCR certificate must also exist in a GRN linked to the site. */
export function portalGate(b: Beneficiary, pos?: PurchaseOrder[]): string[] {
  const m: string[] = []
  if (pos && !dcrSource(b, pos)) m.push('DCR certificate in a GRN linked to this site')
  PORTAL_FIELDS.forEach((f) => {
    if (!b.portal.fields[f]) m.push(f)
  })
  if (!b.portal.netMeterAppliedDate) m.push('Net-meter application date')
  return m
}

/** Received orders whose GRN holds a DCR certificate and that can supply this site: its own lot first, then general stock. */
export function dcrOptions(b: Beneficiary, pos: PurchaseOrder[]): PurchaseOrder[] {
  const ok = pos.filter((p) => p.status === 'Received' && p.grn?.dcrCertificate)
  return [...ok.filter((p) => p.lotId === b.lotId), ...ok.filter((p) => !p.lotId)]
}

/** The order the site's DCR certificate comes from: the one chosen, otherwise the only possible source, its own lot. */
export function dcrSource(b: Beneficiary, pos: PurchaseOrder[]): PurchaseOrder | undefined {
  const options = dcrOptions(b, pos)
  return b.portal?.dcrPoId ? options.find((p) => p.id === b.portal.dcrPoId) : options.find((p) => p.lotId === b.lotId)
}

export function jirGate(b: Beneficiary): string[] {
  const c = b.commissioning
  const m: string[] = []
  if (!c.inspectionDate) m.push('CSPDCL inspection date')
  if (!c.aeName.trim()) m.push('AE name')
  if (!c.jir) m.push('JIR scan')
  if (!c.jirSignedConsumer) m.push('JIR signed by consumer')
  if (!c.jirSignedAe) m.push('JIR signed by AE')
  if (!c.jirSignedRbp) m.push('JIR signed by RBP')
  return m
}

export function commissioningGate(b: Beneficiary, settings: Settings): string[] {
  const c = b.commissioning
  const m: string[] = []
  if (!jirComplete(b)) m.push('JIR not complete')
  if (!c.meterInstalledDate) m.push('Net-meter installation date')
  if (!c.certificate) m.push('Commissioning certificate (portal-generated)')
  if (!c.certificateSigned) m.push('Certificate signed by CSPDCL official')
  if (!(c.prAtCommissioning >= settings.minPrCommissioning))
    m.push(`PR at commissioning ≥ ${settings.minPrCommissioning}%`)
  if (!c.commissionedDate) m.push('Commissioning date')
  return m
}

// ---------------- 22-item completeness (needed before the lot can be billed) ----------------

export interface ChecklistItem {
  key: string
  label: string
  stage: string
  done: boolean
}

export interface CompletenessCtx {
  lotPos?: PurchaseOrder[] // received POs of this lot (for DCR certificate)
  dispatch?: Dispatch
}

export function completeness(b: Beneficiary, ctx: CompletenessCtx = {}, settings?: Settings): ChecklistItem[] {
  const s = b.survey
  const i = b.installation
  const c = b.commissioning
  const dcr = (ctx.lotPos || []).some((p) => p.grn?.dcrCertificate) || !!b.portal.dcrPoId
  return [
    { key: 'identity', label: 'Name, address, mobile, consumer no., application no., kW', stage: 'Lot allotment', done: !!(b.name && b.address && b.mobile && b.consumerNo && b.appNo && b.sanctionedKw) },
    { key: 'admin', label: 'District, division, sub-division, AE name', stage: 'Lot allotment', done: !!(b.district && b.division && b.subDivision && b.aeName) },
    { key: 'bill', label: 'Latest electricity bill', stage: 'Survey', done: !!s.electricityBill },
    { key: 'rts', label: 'No existing rooftop solar (declaration)', stage: 'Survey', done: s.existingRts === 'No' },
    { key: 'roof', label: 'Roof type, area, shade, orientation, structure', stage: 'Survey', done: !!(s.roofType && s.usableArea && s.shade && s.orientation && s.structureType) },
    { key: 'prephotos', label: 'Pre-installation geotagged photos', stage: 'Survey', done: s.photos.length >= SURVEY_PHOTO_MIN },
    { key: 'surveysign', label: 'Consumer signature on survey', stage: 'Survey', done: s.consumerSigned && !!s.signature },
    { key: 'simulation', label: 'Simulation report and approval', stage: 'Design', done: !!b.design.simulationReport && b.design.status === 'Approved' },
    { key: 'modules', label: 'Module serials, make, Wp, ALMM model', stage: 'Dispatch', done: b.moduleSerials.length > 0 && !!(b.moduleMake && b.moduleWp && b.almmModel) },
    { key: 'inverter', label: 'Inverter serial and make', stage: 'Dispatch', done: !!(b.inverterSerial && b.inverterMake) },
    { key: 'dcr', label: 'DCR certificate (module supplier PO, cell GST invoice)', stage: 'GRN', done: dcr },
    { key: 'challan', label: 'Delivery challan and tax invoice reference', stage: 'Dispatch', done: !!(ctx.dispatch?.challanNo && ctx.dispatch?.invoiceNo) },
    { key: 'logger', label: 'Data logger ID and SIM number', stage: 'Installation', done: !!(i.loggerId && i.simNo) },
    { key: 'postphotos', label: 'Post-installation geotagged photos (fixed list)', stage: 'Installation', done: INSTALL_PHOTOS.every((p) => i.photos[p]) },
    { key: 'installreport', label: 'Installation report signed by consumer and RBP', stage: 'Installation', done: !!i.installReport && i.consumerSigned },
    { key: 'training', label: 'Training done, O&M manual and warranty card handed over', stage: 'Installation', done: i.trainingDone && i.omManualHanded },
    { key: 'qc', label: 'QC result: passed', stage: 'QC', done: b.qc.status === 'Passed' },
    { key: 'portal', label: 'Portal upload and net-meter application dates', stage: 'Portal sync', done: !!(b.portal.uploadedAt && b.portal.netMeterAppliedDate) },
    { key: 'jir', label: 'JIR signed by consumer, AE and RBP', stage: 'Inspection', done: jirComplete(b) },
    { key: 'meter', label: 'Net-meter installation date', stage: 'Inspection', done: !!c.meterInstalledDate },
    { key: 'certificate', label: 'Commissioning certificate (signed) and PR reading', stage: 'Commissioning', done: isCommissioned(b, settings) },
    { key: 'warranty', label: 'Warranty certificate and Annex I DCR undertaking', stage: 'Docket', done: !!c.warrantyCertificate && dcr && b.moduleSerials.length > 0 },
  ]
}

export function completenessPct(items: ChecklistItem[]) {
  return items.length ? Math.round((items.filter((i) => i.done).length / items.length) * 100) : 0
}

// ---------------- lot clock, value and LD ----------------

export interface LotSummary {
  lot: Lot
  sites: number
  activeSites: number // excluding dropped
  kw: number
  value: number
  commissioned: number
  commissionedValue: number
  unfinishedValue: number
  unsupportedSites: number
  unsupportedKwList: number[]
  d5: string
  /** Report date + 25 days (before the report: D0 + 30). LD runs from this date. */
  dueDate: string
  /** One month from allotment, shown beside dueDate. It does not move with the report. */
  monthDueDate: string
  daysLeft: number
  surveyPending: number
  stageCounts: Record<Stage, number>
  overdue: boolean
  ldWeeks: number
  /** Current live LD on unfinished lot value (Sec-4 cl. 8.1: 1% of unfinished lot value per week). */
  ldAmount: number
  /** Historical accrued LD (including late sites subsequently commissioned — used for refund tracking). */
  ldAccrued: number
  allCommissioned: boolean
  status: 'Allotted' | 'In Execution' | 'Overdue' | 'Commissioned'
}

/** Due date for the lot: feasibility report date + 25 days; before the report, D0 + 5 + 25. */
export function lotDueDate(lot: Lot, sla: SlaConfig) {
  if (lot.feasibilityReportDate) return addDays(lot.feasibilityReportDate, sla.commissionDaysAfterReport)
  return addDays(lot.allotmentDate, sla.surveyDays + sla.commissionDaysAfterReport)
}

/** One calendar month from allotment. 31 January gives the last day of February. */
export function monthDueDate(lot: Pick<Lot, 'allotmentDate'>): string {
  const [y, m, d] = (lot.allotmentDate || '').slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return ''
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10)
}

/** Per-site due date: reviewed (non-feasible then approved) sites run 25 days from CSPDCL approval. */
export function siteDueDate(b: Beneficiary, lot: Lot, sla: SlaConfig) {
  if (b.survey.feasible === 'No' && b.survey.cspdclReview === 'Approved' && b.survey.cspdclReviewDate)
    return addDays(b.survey.cspdclReviewDate, sla.commissionDaysAfterReport)
  return lotDueDate(lot, sla)
}

export function summarizeLot(
  lot: Lot,
  all: Beneficiary[],
  settings: Settings,
  asOf = today(),
  contract?: Contract
): LotSummary {
  const list = all.filter((b) => b.lotId === lot.id)
  const stageCounts = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>
  let kw = 0
  let value = 0
  let commissioned = 0
  let commissionedValue = 0
  let surveyPending = 0
  let unsupportedSites = 0
  const unsupportedKwSet = new Set<number>()

  list.forEach((b) => {
    const st = stageOf(b)
    stageCounts[st]++
    if (st === 'Dropped') return
    const siteKw = Number(b.sanctionedKw) || 0
    kw += siteKw
    const rateInfo = getApprovedRateForKw(siteKw, settings, contract)
    if (!rateInfo.supported) {
      unsupportedSites++
      if (siteKw > 0) unsupportedKwSet.add(siteKw)
    }
    const v = rateInfo.rate
    value += v
    if (st === 'Commissioned') {
      commissioned++
      commissionedValue += v
    }
    if (st === 'Survey') surveyPending++
  })

  const activeSites = list.length - stageCounts.Dropped
  const sla = settings.sla
  const d5 = addDays(lot.allotmentDate, sla.surveyDays)
  const dueDate = lotDueDate(lot, sla)
  const daysLeft = daysBetween(asOf, dueDate)
  const allCommissioned = activeSites > 0 && commissioned === activeSites
  const unfinishedValue = Math.max(0, value - commissionedValue)
  const overdue = !allCommissioned && daysLeft < 0

  // Sec-4 cl. 8.1:
  // - ldAmount (live): strictly 1% of UNFINISHED lot value per started week past due
  // - ldAccrued (historical): includes late sites that finished later so refund eligibility can be tracked
  let ldAmount = 0
  let ldAccrued = 0
  let ldWeeks = 0
  list.forEach((b) => {
    if (stageOf(b) === 'Dropped') return
    const due = siteDueDate(b, lot, sla)
    const comm = isCommissioned(b, settings)
    const end = comm ? b.commissioning.commissionedDate : asOf
    const late = daysBetween(due, end)
    if (late <= 0) return
    const weeks = Math.ceil(late / 7)
    const v = getApprovedRateForKw(Number(b.sanctionedKw) || 0, settings, contract).rate
    const siteLd = (v * sla.ldPercentPerWeek * weeks) / 100
    ldAccrued += siteLd
    if (!comm) {
      ldWeeks = Math.max(ldWeeks, weeks)
      ldAmount += siteLd
    }
  })

  // Also ensure lot-level overdue week reflects unfinished value rule
  if (overdue && ldWeeks === 0) {
    ldWeeks = Math.ceil(-daysLeft / 7)
    ldAmount = (unfinishedValue * sla.ldPercentPerWeek * ldWeeks) / 100
  }

  const status: LotSummary['status'] = allCommissioned
    ? 'Commissioned'
    : overdue
      ? 'Overdue'
      : list.length && stageCounts.Survey < list.length
        ? 'In Execution'
        : 'Allotted'

  return {
    lot,
    sites: list.length,
    activeSites,
    kw,
    value,
    commissioned,
    commissionedValue,
    unfinishedValue,
    unsupportedSites,
    unsupportedKwList: Array.from(unsupportedKwSet).sort((a, b) => a - b),
    d5,
    dueDate,
    monthDueDate: monthDueDate(lot),
    daysLeft,
    surveyPending,
    stageCounts,
    overdue,
    ldWeeks,
    ldAmount,
    ldAccrued,
    allCommissioned,
    status,
  }
}

export const LOT_RISK_DAYS = 7

/** Single definition for Dashboard, Lots and Reports. Lots without beneficiaries count too: their clock runs from D0. */
export const isLotPastDue = (s: LotSummary) => s.overdue
/** Past due, or due within the next 7 days. */
export const isLotAtRisk = (s: LotSummary) => !s.allCommissioned && (s.overdue || s.daysLeft <= LOT_RISK_DAYS)

/** LD text for screens and reports. A late lot without an approved rate never shows as ₹0. */
export function ldLabel(s: Pick<LotSummary, 'ldWeeks' | 'ldAmount' | 'unsupportedSites' | 'unsupportedKwList'> & Partial<Pick<LotSummary, 'activeSites' | 'lot'>>, fmt: (n: number) => string): string {
  if (!s.ldWeeks) return '—'
  // A late lot without sites has no value to charge LD on: that is missing data, not zero LD
  if (s.activeSites === 0) return s.lot && !s.lot.contractId ? 'Contract and sites missing' : 'Sites missing'
  const missing = s.unsupportedSites ? `rate missing${s.unsupportedKwList.length ? ` for ${s.unsupportedKwList.join(', ')} kW` : ''}` : ''
  if (!s.ldAmount) return missing ? missing.charAt(0).toUpperCase() + missing.slice(1) : '—'
  return missing ? `${fmt(s.ldAmount)} + ${missing}` : fmt(s.ldAmount)
}

/** Distance in metres between two GPS points. */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(h)))
}

/** Total LD for a package, capped at ldCapPercent of contract value, separating accrued, refund-eligible, and net LD. */
export function packageLd(
  contract: Contract | undefined,
  lots: LotSummary[],
  sla: SlaConfig,
  refundRows: LdRefundRow[] = []
) {
  const raw = lots.reduce((s, l) => s + l.ldAmount, 0)
  const accrued = lots.reduce((s, l) => s + l.ldAccrued, 0)
  const cap = contract ? (contract.contractValue * sla.ldCapPercent) / 100 : Infinity
  const applied = Math.min(raw, cap)
  const accruedCapped = Math.min(accrued, cap)
  const lotIds = new Set(lots.map((l) => l.lot.id))
  const refundEligible = refundRows
    .filter((r) => lotIds.has(r.lot.lot.id) && r.status === 'Refund eligible')
    .reduce((s, r) => s + r.lot.ldAccrued, 0)
  const cappedRefund = Math.min(refundEligible, accruedCapped)
  const net = Math.max(0, accruedCapped - cappedRefund)
  return { raw, accrued, cap, applied, accruedCapped, refundEligible: cappedRefund, net }
}

/** Single source of truth for portfolio-wide LD across Dashboard, Lot Register, Reports, and Refund Tracker. */
export function portfolioLdSummary(
  contracts: Contract[],
  summaries: LotSummary[],
  all: Beneficiary[],
  settings: Settings
) {
  const refundRows = ldRefundTracker(summaries, all, settings)
  const byContract = new Map<string, LotSummary[]>()
  for (const s of summaries) {
    const key = s.lot.contractId || '__unlinked__'
    const arr = byContract.get(key) || []
    arr.push(s)
    byContract.set(key, arr)
  }
  let raw = 0
  let accrued = 0
  let applied = 0
  let refundEligible = 0
  let net = 0
  const contractBreakdown: { contract?: Contract; lots: LotSummary[]; ld: ReturnType<typeof packageLd> }[] = []
  for (const [cid, ls] of byContract.entries()) {
    const c = contracts.find((x) => x.id === cid)
    const ld = packageLd(c, ls, settings.sla, refundRows)
    raw += ld.raw
    accrued += ld.accrued
    applied += ld.applied
    refundEligible += ld.refundEligible
    net += ld.net
    contractBreakdown.push({ contract: c, lots: ls, ld })
  }
  return { raw, accrued, applied, refundEligible, net, refundRows, contractBreakdown }
}

/**
 * LD catch-up tracker (Sec-4 cl. 8.1): LD on a delayed lot is refundable if that lot is completed
 * and the next lot of the same package also finishes on time, up to 30.04.2027.
 * "Completed on" = latest commissioning date of the lot's active sites.
 */
export const LD_REFUND_DEADLINE = '2027-04-30'

export interface LdRefundRow {
  lot: LotSummary
  completedOn: string
  nextLot?: LotSummary
  nextCompletedOn: string
  status: 'Refund eligible' | 'Awaiting next lot' | 'Not eligible' | 'Lot still open'
  reason: string
}

export function lotCompletedOn(s: LotSummary, all: Beneficiary[], settings?: Settings) {
  if (!s.allCommissioned) return ''
  return all
    .filter((b) => b.lotId === s.lot.id && isCommissioned(b, settings))
    .map((b) => b.commissioning.commissionedDate)
    .sort()
    .pop() || ''
}

export function ldRefundTracker(summaries: LotSummary[], all: Beneficiary[], settings: Settings): LdRefundRow[] {
  const rows: LdRefundRow[] = []
  // a lot was "delayed" if it is still past due or it completed after its due date
  for (const s of summaries) {
    const completedOn = lotCompletedOn(s, all, settings)
    const delayed = s.overdue || (completedOn && completedOn > s.dueDate)
    if (!delayed) continue
    const next = summaries
      .filter((x) => x.lot.contractId === s.lot.contractId && x.lot.id !== s.lot.id && x.lot.allotmentDate > s.lot.allotmentDate)
      .sort((a, b) => a.lot.allotmentDate.localeCompare(b.lot.allotmentDate))[0]
    const nextCompletedOn = next ? lotCompletedOn(next, all, settings) : ''
    let status: LdRefundRow['status']
    let reason: string
    if (!completedOn) {
      status = 'Lot still open'
      reason = 'Delayed lot not yet fully commissioned'
    } else if (!next) {
      status = 'Awaiting next lot'
      reason = 'No later lot allotted in this package yet'
    } else if (!nextCompletedOn) {
      status = next.overdue ? 'Not eligible' : 'Awaiting next lot'
      reason = next.overdue ? `Next lot ${next.lot.lotNo} is past its due date` : `Next lot ${next.lot.lotNo} due ${fmtDate(next.dueDate)}`
    } else if (nextCompletedOn <= next.dueDate && nextCompletedOn <= LD_REFUND_DEADLINE) {
      status = 'Refund eligible'
      reason = `Next lot ${next.lot.lotNo} finished on time (${nextCompletedOn})`
    } else {
      status = 'Not eligible'
      reason = `Next lot ${next.lot.lotNo} finished late (${nextCompletedOn})`
    }
    rows.push({ lot: s, completedOn, nextLot: next, nextCompletedOn, status, reason })
  }
  return rows
}

// ---------------- Annex G timers (CSPDCL side) ----------------

export interface AnnexStep {
  step: string
  start: string
  end: string
  allowedWorkingDays: number
  usedWorkingDays: number
  overBy: number
  side: 'RBP' | 'CSPDCL'
}

export function annexGSteps(b: Beneficiary, sla: SlaConfig, asOf = today()): AnnexStep[] {
  const out: AnnexStep[] = []
  const inst = indiaDay(b.installation.installedAt)
  const upload = indiaDay(b.portal.uploadedAt)
  const insp = b.commissioning.inspectionDate
  const meter = b.commissioning.meterInstalledDate
  const comm = b.commissioning.commissionedDate
  const mk = (step: string, start: string | undefined, end: string | undefined, allowed: number, side: 'RBP' | 'CSPDCL') => {
    if (!start) return
    const used = workingDaysBetween(start, end || asOf)
    out.push({ step, start, end: end || '', allowedWorkingDays: allowed, usedWorkingDays: used, overBy: Math.max(0, used - allowed), side })
  }
  mk('Portal upload after installation', inst, upload, 3, 'RBP')
  mk('CSPDCL inspection after upload', upload, insp, sla.cspdclInspectDays, 'CSPDCL')
  mk('Net-meter installation after inspection', insp, meter, sla.cspdclMeterDays, 'CSPDCL')
  mk('Commissioning after metering', meter, comm, sla.cspdclCommissionDays, 'CSPDCL')
  return out
}

// ---------------- misc helpers ----------------

export function lotLabel(lot?: Lot) {
  return lot ? `${lot.lotNo}${lot.district ? ` · ${lot.district}` : ''}` : '—'
}

export function sum(nums: number[]) {
  return nums.reduce((a, b) => a + (Number(b) || 0), 0)
}

/** Parse CSV or tab-separated text (Excel copy-paste) into rows. Handles quoted fields. */
export function parseDelimited(text: string): string[][] {
  const clean = text.replace(/^﻿/, '')
  const firstLine = clean.split(/\r?\n/)[0] || ''
  const delim = firstLine.includes('\t') ? '\t' : ','
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQ = false
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (inQ) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"'
          i++
        } else inQ = false
      } else field += ch
    } else if (ch === '"') inQ = true
    else if (ch === delim) {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++
      row.push(field)
      field = ''
      if (row.some((c) => c.trim() !== '')) rows.push(row)
      row = []
    } else field += ch
  }
  row.push(field)
  if (row.some((c) => c.trim() !== '')) rows.push(row)
  return rows.map((r) => r.map((c) => c.trim()))
}
