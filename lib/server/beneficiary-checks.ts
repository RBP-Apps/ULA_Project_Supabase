// Server-only: checks of beneficiary rows against all other sites. Used by a direct save and by an
// approved correction request, so both follow the same rules.

import { dbSelect, dbSelectAll } from './supabase'
import { fromDatabaseRecord } from './transforms'
import { ALLOWED_KW, bpNumberError, sameDistrict, stageOrderError, surveyGate } from '@/lib/ula/workflow-core'
import type { Beneficiary } from '@/lib/ula/types'

/** Application number, data logger and SIM belong to one site only. `rawRecords` are camelCase records. */
export async function uniqueIdError(rawRecords: Record<string, any>[], hideOwner: boolean): Promise<{ error: string; status: number } | null> {
  const existingRes = await dbSelectAll('beneficiaries')
  if (existingRes.error) return { error: existingRes.error, status: 503 }

  const appNoOwners = new Map<string, { id: string; label: string }>()
  const ownLogger = new Map<string, string>()
  const ownSim = new Map<string, string>()
  const loggerOwners = new Map<string, { id: string; label: string }>()
  const simOwners = new Map<string, { id: string; label: string }>()

  for (const row of existingRes.data || []) {
    const rid = String(row.id)
    const label = `${row.name || 'Beneficiary'} (${row.app_no || row.id})`
    const appNorm = String(row.app_no || '').trim().toLowerCase()
    if (appNorm) appNoOwners.set(appNorm, { id: rid, label })
    const lid = String(row.installation?.loggerId || '').trim().toUpperCase()
    const sno = String(row.installation?.simNo || '').trim().toUpperCase()
    if (lid) {
      ownLogger.set(rid, lid)
      loggerOwners.set(lid, { id: rid, label })
    }
    if (sno) {
      ownSim.set(rid, sno)
      simOwners.set(sno, { id: rid, label })
    }
  }

  const batchAppNos = new Map<string, string>()
  const batchLoggers = new Map<string, string>()
  const batchSims = new Map<string, string>()

  for (const rec of rawRecords) {
    const recId = String(rec.id || '')
    // Case-insensitive PM Surya Ghar Application Number uniqueness across ALL lots
    const rawAppNo = String(rec.appNo || '').trim()
    const normAppNo = rawAppNo.toLowerCase()
    if (normAppNo) {
      const owner = appNoOwners.get(normAppNo)
      if (owner && owner.id !== recId) {
        return { error: `Duplicate PM Surya Ghar Application Number "${rawAppNo}" already exists on ${hideOwner ? 'another site' : owner.label}. Application numbers must be unique across all lots.`, status: 409 }
      }
      if (batchAppNos.has(normAppNo) && batchAppNos.get(normAppNo) !== recId) {
        return { error: `Duplicate PM Surya Ghar Application Number "${rawAppNo}" found in this import batch.`, status: 409 }
      }
      batchAppNos.set(normAppNo, recId)
    }

    // Data Logger ID & M2M SIM uniqueness (only when newly entered or changed)
    const lidRaw = String(rec.installation?.loggerId || '').trim()
    const snoRaw = String(rec.installation?.simNo || '').trim()
    const lid = lidRaw.toUpperCase()
    const sno = snoRaw.toUpperCase()

    const loggerChanged = lid && ownLogger.get(recId) !== lid
    if (loggerChanged) {
      const owner = loggerOwners.get(lid)
      if (owner && owner.id !== recId) {
        return { error: `Duplicate Data Logger ID "${lidRaw}" is already registered on ${hideOwner ? 'another site' : owner.label}. Each site must have a unique Data Logger ID.`, status: 409 }
      }
      if (batchLoggers.has(lid) && batchLoggers.get(lid) !== recId) {
        return { error: `Duplicate Data Logger ID "${lidRaw}" found in this batch. Each site must have a unique Data Logger ID.`, status: 409 }
      }
      batchLoggers.set(lid, recId)
    }

    const simChanged = sno && ownSim.get(recId) !== sno
    if (simChanged) {
      const owner = simOwners.get(sno)
      if (owner && owner.id !== recId) {
        return { error: `Duplicate M2M SIM number "${snoRaw}" is already registered on ${hideOwner ? 'another site' : owner.label}. Each site must have a unique M2M SIM number.`, status: 409 }
      }
      if (batchSims.has(sno) && batchSims.get(sno) !== recId) {
        return { error: `Duplicate M2M SIM number "${snoRaw}" found in this batch. Each site must have a unique M2M SIM number.`, status: 409 }
      }
      batchSims.set(sno, recId)
    }
  }
  return null
}

/** Rules every save must pass, whichever screen or tool sent it. Returns the reason, or null. */
export async function validateBeneficiaries(rows: Record<string, any>[], stored: Map<string, any>, hideOwner: boolean): Promise<string | null> {
  const lots = await dbSelect<any[]>('lots', { select: 'id,lot_no,district,allotment_date' })
  if (lots.error) return lots.error
  const lotById = new Map((lots.data || []).map((l) => [String(l.id), l]))
  for (const r of rows) {
    const status = r.survey?.status
    const before = stored.get(String(r.id))
    if ((status === 'Submitted' || status === 'Accepted') && before?.survey?.status !== status) {
      const missing = surveyGate(fromDatabaseRecord<Beneficiary>(r), { allotmentDate: lotById.get(String(r.lot_id))?.allotment_date || '' })
      if (missing.length) return `The survey of ${r.name || r.app_no} is incomplete: ${missing.join(', ')}.`
    }
    const early = stageOrderError(before ? fromDatabaseRecord<Beneficiary>(before) : undefined, fromDatabaseRecord<Beneficiary>(r))
    if (early) return `${r.name || r.app_no}: ${early}`
  }

  const others = await dbSelectAll('beneficiaries')
  if (others.error) return others.error
  const incomingIds = new Set(rows.map((r) => String(r.id)))
  const bpOwner = new Map<string, string>()
  const serialOwner = new Map<string, string>()
  const shown = (owner?: string) => (hideOwner ? 'another site' : owner)
  const label = (r: any) => `${r.name || 'site'} (${r.app_no || r.id})`
  const serials = (r: any): string[] => [...(r.module_serials || []), r.inverter_serial].map((x) => String(x || '').trim().toUpperCase()).filter(Boolean)
  for (const o of others.data || []) {
    if (incomingIds.has(String(o.id))) continue
    if (o.consumer_no) bpOwner.set(String(o.consumer_no).trim().toUpperCase(), label(o))
    for (const x of serials(o)) serialOwner.set(x, label(o))
  }

  for (const r of rows) {
    const before = stored.get(String(r.id))
    const bp = String(r.consumer_no || '').trim()
    // Old records with wrong values stay editable; a new or changed value must be right
    if (!before || bp !== String(before.consumer_no || '').trim()) {
      const bad = bpNumberError(bp)
      if (bad) return `${label(r)}: ${bad}`
      const owner = bpOwner.get(bp.toUpperCase())
      if (owner) return `Duplicate consumer (BP) number "${bp}" already exists on ${shown(owner)}.`
    }
    if (bp) bpOwner.set(bp.toUpperCase(), label(r))
    // The portal list has no kW: a new site may start without it, the survey fills it (point 13)
    const kwPending = !before && !Number(r.sanctioned_kw)
    if (!kwPending && (!before || Number(r.sanctioned_kw) !== Number(before.sanctioned_kw)) && !ALLOWED_KW.includes(Number(r.sanctioned_kw))) {
      return `${label(r)}: only ${ALLOWED_KW.join(' kW and ')} kW systems are allowed in this project.`
    }
    const lot = lotById.get(String(r.lot_id))
    if (lot && (!before || r.district !== before.district || r.lot_id !== before.lot_id) && !sameDistrict(r.district, lot.district)) {
      return `${label(r)}: district "${r.district}" is not the district of lot ${lot.lot_no} (${lot.district}).`
    }
    const old = new Set(before ? serials(before) : [])
    const own = serials(r)
    for (const x of own) {
      if (!old.has(x) && serialOwner.has(x)) return `Duplicate serial "${x}" is already registered on ${shown(serialOwner.get(x))}. Module and inverter serials cannot repeat.`
      serialOwner.set(x, label(r))
    }
    if (new Set(own).size !== own.length && own.some((x) => !old.has(x))) return `${label(r)}: the same serial is entered twice.`
  }
  return null
}
