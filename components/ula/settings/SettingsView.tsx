'use client'

import React, { useEffect, useState } from 'react'
import { Save, Plus, Pencil, Trash2, Download, Upload, AlertTriangle, Database, Wand2, Loader2, RefreshCw, HelpCircle } from 'lucide-react'
import {
  PageHeader,
  Tabs,
  Modal,
  TextField,
  NumberField,
  SelectField,
  CheckField,
  FormSection,
  EmptyBlock,
  NoteBanner,
  Chip,
  confirmAction,
  toast,
  DateField,
  FileField,
} from '../ui'
import { useIps, useWarehouses, useItems, useBomTemplates, useBeneficiaries, useWorkOrders, useDispatches, useStockMoves, usePurchaseOrders } from '@/lib/ula/data'
import { upsertAsync, upsertManyAsync, removeAsync, newId, syncWithSupabase, useDbStatus } from '@/lib/ula/storage'
import { useSettings, saveSettingsAsync, DEFAULT_SETTINGS, fmtInr, nowIso } from '@/lib/ula/workflow'
import { bomError, challanCodeError, ITEM_UNITS, itemSerialWarning, itemUnitError, nameTaken, partnerErrors, partnerRateError, settingsError, type FieldErrors } from '@/lib/ula/rules'
import type { Settings, SlaConfig, InstallationPartner, Warehouse, ItemMaster, BomTemplate } from '@/lib/ula/types'
import { DynamicSelect } from '../DynamicSelect'
import { DropdownManagementTab } from './DropdownManagementTab'
import { SettingsTabHelpModal, type SettingsTabName } from './SettingsTabHelpModal'

const TABS = ['General & SLA', 'Areas', 'Dropdown Management', 'Installation Partners', 'Warehouses', 'Items & BOM', 'Data & Backup'] as const
type Tab = SettingsTabName

// Session-only in-memory tracker (no localStorage/sessionStorage used).
const seenSettingsHelpTabs = new Set<Tab>()

export function SettingsView() {
  const [tab, setTab] = useState<Tab>('General & SLA')
  const [helpTab, setHelpTab] = useState<Tab | null>(null)

  useEffect(() => {
    if (!seenSettingsHelpTabs.has(tab)) {
      seenSettingsHelpTabs.add(tab)
      setHelpTab(tab)
    }
  }, [tab])

  const handleTabChange = (next: Tab) => {
    setTab(next)
  }

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="Administration"
        title="Settings"
        description="Masters used across every module: rate card, SLA days per stage, districts, installation partners, warehouses and BOM templates."
        actions={
          <button
            type="button"
            className="outline-btn"
            title={`Show help guide for "${tab}"`}
            onClick={() => setHelpTab(tab)}
          >
            <HelpCircle className="w-4 h-4 text-teal-700" />
            <span>Help (?)</span>
          </button>
        }
      />
      <Tabs tabs={TABS} value={tab} onChange={handleTabChange} />
      {tab === 'General & SLA' && <GeneralTab />}
      {tab === 'Areas' && <AreasTab />}
      {tab === 'Dropdown Management' && <DropdownManagementTab />}
      {tab === 'Installation Partners' && <IpTab />}
      {tab === 'Warehouses' && <WarehouseTab />}
      {tab === 'Items & BOM' && <ItemsTab />}
      {tab === 'Data & Backup' && <DataTab />}
      {helpTab && <SettingsTabHelpModal tab={helpTab} onClose={() => setHelpTab(null)} />}
    </div>
  )
}

// ---------------- General ----------------

const SLA_FIELDS: { key: keyof SlaConfig; label: string; hint: string }[] = [
  { key: 'surveyDays', label: 'Feasibility report (days from D0)', hint: 'Tender: 5 (Corr-1 cl. 1.5)' },
  { key: 'commissionDaysAfterReport', label: 'Commissioning (days after report)', hint: 'Tender: 25' },
  { key: 'designTargetDay', label: 'Design approved by day', hint: 'Internal: D6' },
  { key: 'materialReadyTargetDay', label: 'Material Ready by day', hint: 'Internal: D7' },
  { key: 'installEndTargetDay', label: 'Installation complete by day', hint: 'Internal: D20' },
  { key: 'qcHours', label: 'QC review (hours after install)', hint: 'Internal: 24' },
  { key: 'portalUploadWorkingDays', label: 'Portal upload (working days after QC)', hint: 'Internal: 2' },
  { key: 'docketDays', label: 'Docket submission (days after lot commissioned)', hint: 'Internal: 3' },
  { key: 'cspdclInspectDays', label: 'CSPDCL inspection (working days)', hint: 'Annex G: 5' },
  { key: 'cspdclMeterDays', label: 'CSPDCL metering (working days)', hint: 'Annex G: 7' },
  { key: 'cspdclCommissionDays', label: 'CSPDCL commissioning (working days)', hint: 'Annex G: 2' },
  { key: 'ldPercentPerWeek', label: 'LD % of unfinished value per week', hint: 'Sec-4 cl. 8.1: 1' },
  { key: 'ldCapPercent', label: 'LD cap % of contract value', hint: 'Sec-4 cl. 8.1: 10' },
  { key: 'workOrderAcceptHours', label: 'Work order acceptance (hours)', hint: '24' },
  { key: 'vehicleReceiveHours', label: 'Vehicle receipt (hours)', hint: '48' },
  { key: 'paymentIdleDays', label: 'Payment file idle alert (days)', hint: '7' },
  { key: 'ticketCloseHours', label: 'Complaint closure (hours)', hint: '72' },
  { key: 'photoMaxDistanceM', label: 'Photo distance limit (metres from the survey location)', hint: 'Needed before a site can go to QC. 0 = not set' },
]

function GeneralTab() {
  const settings = useSettings()
  const [s, setS] = useState<Settings>(settings)
  const [saving, setSaving] = useState(false)
  useEffect(() => setS(settings), [settings])

  const save = async () => {
    const bad = settingsError(s)
    if (bad) return toast(bad, 'error')
    if (new Set(s.rateCard.map((r) => r.kw)).size !== s.rateCard.length) {
      toast('Rate card has duplicate kW rows.', 'error')
      return
    }

    setSaving(true)
    try {
      const ok = await saveSettingsAsync(s)
      if (ok) {
        toast('Settings saved successfully to database!', 'success')
      } else {
        toast('Failed to save settings to database.', 'error')
      }
    } catch (e: any) {
      toast(`Save error: ${e?.message || 'Unknown error'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="stack">
      <FormSection title="L1 rate card (per site, excl. GST)" aside={<button type="button" className="outline-btn btn-sm" onClick={() => setS({ ...s, rateCard: [...s.rateCard, { kw: 0, rate: 0 }] })}><Plus className="w-3 h-3" /> Add slab</button>}>
        <div className="stack" style={{ gap: 8 }}>
          {s.rateCard.map((r, i) => (
            <div className="form-grid" key={i} style={{ gridTemplateColumns: '1fr 1fr auto', alignItems: 'end' }}>
              <NumberField label="System size (kW)" value={r.kw} onChange={(v) => setS({ ...s, rateCard: s.rateCard.map((x, j) => (j === i ? { ...x, kw: v } : x)) })} />
              <NumberField label="Rate (₹)" value={r.rate} hint={fmtInr(r.rate)} onChange={(v) => setS({ ...s, rateCard: s.rateCard.map((x, j) => (j === i ? { ...x, rate: v } : x)) })} />
              <button type="button" className="action-icon-btn danger" title="Remove" disabled={s.rateCard.length <= 1} onClick={() => setS({ ...s, rateCard: s.rateCard.filter((_, j) => j !== i) })}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <small className="muted">A size that is not in the card has no rate, so its sites are left out of the value until a rate is added. Tender L1: 1 kW ₹50,370; 2 kW ₹88,670.</small>
        </div>
      </FormSection>

      <FormSection title="Stage SLAs and penalties">
        <div className="form-grid">
          {SLA_FIELDS.map((f) => (
            <NumberField key={f.key} label={f.label} hint={f.hint} min={0} value={s.sla[f.key]} onChange={(v) => setS({ ...s, sla: { ...s.sla, [f.key]: v } })} />
          ))}
        </div>
      </FormSection>

      <FormSection title="Performance thresholds and field rules">
        <div className="form-grid">
          <NumberField label="Minimum PR at commissioning (%)" hint="Sec-5 cl. 12.8: 75" value={s.minPrCommissioning} onChange={(v) => setS({ ...s, minPrCommissioning: v })} />
          <NumberField label="Minimum CUF during CMC (%)" hint="Sec-6 cl. 1.2: 19" value={s.minCufCmc} onChange={(v) => setS({ ...s, minCufCmc: v })} />
          <NumberField label="CMC share of contract (%)" hint="Sec-4 cl. 7.3: 20, paid over 20 quarters" value={s.cmcSharePercent} onChange={(v) => setS({ ...s, cmcSharePercent: v })} />
        </div>
      </FormSection>

      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="secondary-btn" onClick={() => confirmAction('Reset rate card, SLAs and thresholds to tender defaults?') && setS({ ...DEFAULT_SETTINGS, sla: { ...DEFAULT_SETTINGS.sla, photoMaxDistanceM: s.sla.photoMaxDistanceM }, districts: s.districts, circles: s.circles, divisions: s.divisions, subDivisions: s.subDivisions, blocks: s.blocks })}>
          Reset to tender defaults
        </button>
        <button type="button" className="primary-btn" disabled={saving} onClick={save}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving to Database...' : 'Save settings'}
        </button>
      </div>
    </div>
  )
}

// ---------------- Areas ----------------

function ListEditor({ title, values, onChange }: { title: string; values: string[]; onChange: (v: string[]) => void }) {
  const [v, setV] = useState('')
  const add = () => {
    const t = v.trim()
    if (!t) return
    if (values.some((x) => x.toLowerCase() === t.toLowerCase())) {
      toast(`${t} already exists`, 'error')
      return
    }
    onChange([...values, t].sort())
    setV('')
  }
  // A list copied from Excel is added in one go
  const paste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData.getData('text').split(/[\r\n\t,;]+/).map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean)
    if (items.length < 2) return
    e.preventDefault()
    const have = new Set(values.map((x) => x.toLowerCase()))
    const fresh = items.filter((x) => !have.has(x.toLowerCase()) && have.add(x.toLowerCase()))
    if (!fresh.length) return toast('All these values are already in the list', 'info')
    if (confirmAction(`Add ${fresh.length} ${title.toLowerCase()}? ${fresh.slice(0, 5).join(', ')}${fresh.length > 5 ? ' …' : ''}`)) onChange([...values, ...fresh].sort())
  }
  return (
    <FormSection title={`${title} (${values.length})`}>
      <div className="row" style={{ marginBottom: 10 }}>
        <input className="text-input" style={{ maxWidth: 260 }} value={v} title="Several values can be pasted, one on each line or separated by commas" placeholder={`Add ${title.toLowerCase().replace(/s$/, '')}`} onPaste={paste} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <button type="button" className="outline-btn btn-sm" onClick={add}>
          <Plus className="w-3 h-3" /> Add
        </button>
      </div>
      <div className="row">
        {values.length === 0 && <span className="muted" style={{ fontSize: 11 }}>None yet.</span>}
        {values.map((x) => (
          <span key={x} className="file-chip">
            {x}
            <button type="button" title="Remove" onClick={() => confirmAction(`Remove ${x}?`) && onChange(values.filter((y) => y !== x))}>
              <Trash2 className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>
    </FormSection>
  )
}

function AreasTab() {
  const settings = useSettings()
  const [saving, setSaving] = useState(false)

  const update = async (patchS: Partial<Settings>) => {
    const next = { ...settings, ...patchS }
    setSaving(true)
    try {
      const ok = await saveSettingsAsync(next)
      if (ok) {
        toast('Area masters saved to database!', 'success')
      } else {
        toast('Failed to save to database.', 'error')
      }
    } catch (e: any) {
      toast(`Save error: ${e?.message || 'Unknown error'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="stack">
      {saving && <span className="muted" style={{ fontSize: 11 }}>Saving areas to database...</span>}
      <ListEditor title="Districts" values={settings.districts} onChange={(v) => update({ districts: v })} />
      <ListEditor title="Circles" values={settings.circles} onChange={(v) => update({ circles: v })} />
      <ListEditor title="Divisions" values={settings.divisions} onChange={(v) => update({ divisions: v })} />
      <ListEditor title="Sub-divisions" values={settings.subDivisions} onChange={(v) => update({ subDivisions: v })} />
      <ListEditor title="Blocks" values={settings.blocks} onChange={(v) => update({ blocks: v })} />
    </div>
  )
}

// ---------------- Installation partners ----------------

function IpTab() {
  const ips = useIps()
  const bens = useBeneficiaries()
  const wos = useWorkOrders()
  const settings = useSettings()
  const [edit, setEdit] = useState<InstallationPartner | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const change = (p: Partial<InstallationPartner>) => {
    setEdit((x) => (x ? { ...x, ...p } : x))
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in p))))
  }
  const [saving, setSaving] = useState(false)

  const blank = (): InstallationPartner => ({ id: '', name: '', contactPerson: '', mobile: '', email: '', districts: [], ratePerKw: NaN, active: true, createdAt: '' })

  const save = async (ip: InstallationPartner) => {
    const e: FieldErrors = partnerErrors(ip)
    const badRate = partnerRateError(ip)
    if (badRate) e.ratePerKw = badRate
    if (!ip.name.trim()) e.name = 'IP name is required'
    else if (nameTaken(ip.name, ip.id, ips)) e.name = 'An IP with this name already exists'
    if (!/^\d{10}$/.test(ip.mobile.replace(/\D/g, '').slice(-10))) e.mobile = 'Enter a 10-digit mobile number'
    setErrors(e)
    if (Object.keys(e).length) return toast(Object.values(e).join('\n'), 'error')
    const saved = { ...ip, id: ip.id || newId('IP'), createdAt: ip.createdAt || nowIso() }

    setSaving(true)
    try {
      const ok = await upsertAsync('ips', saved)
      if (ok) {
        toast(`${saved.name} saved to database!`, 'success')
        setEdit(null)
      }
    } catch (e: any) {
      toast(`Save error: ${e?.message || 'Unknown error'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  const del = async (ip: InstallationPartner) => {
    const used = bens.some((b) => b.ipId === ip.id) || wos.some((w) => w.ipId === ip.id)
    if (used) return toast(`${ip.name} has work orders — mark it inactive instead of deleting.`, 'error')
    if (!confirmAction(`Delete ${ip.name}?`)) return

    try {
      const ok = await removeAsync('ips', ip.id)
      if (ok) {
        toast(`${ip.name} deleted from database!`, 'success')
      } else {
        toast(`${ip.name} was not deleted. Please try again.`, 'error')
      }
    } catch (e: any) {
      toast(`Delete failed: ${e?.message || 'Unknown error'}`, 'error')
    }
  }

  return (
    <section className="card table-card">
      <div className="toolbar-row">
        <strong style={{ fontSize: 13 }}>Installation partners ({ips.length})</strong>
        <button type="button" className="primary-btn" onClick={() => { setErrors({}); setEdit(blank()) }}>
          <Plus className="w-4 h-4" /> Onboard IP
        </button>
      </div>
      {ips.length === 0 ? (
        <EmptyBlock title="No installation partners" text="Work orders are issued to IPs. Add at least one before splitting a lot." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>IP</th>
                <th>Contact Person</th>
                <th>Mobile</th>
                <th>Email</th>
                <th>Districts</th>
                <th>Rate / kW</th>
                <th>Sites Assigned</th>
                <th>Status</th>
                <th className="text-right sticky-action-header">Actions</th>
              </tr>
            </thead>
            <tbody>
              {ips.map((ip) => (
                <tr key={ip.id}>
                  <td data-label="IP" className="strong-cell">{ip.name}</td>
                  <td data-label="Contact Person">{ip.contactPerson || '—'}</td>
                  <td data-label="Mobile">{ip.mobile || '—'}</td>
                  <td data-label="Email">{ip.email || '—'}</td>
                  <td data-label="Districts">{ip.districts.join(', ') || '—'}</td>
                  <td data-label="Rate / kW">{ip.ratePerKw ? fmtInr(ip.ratePerKw) : <Chip tone="warn">Not set</Chip>}</td>
                  <td data-label="Sites Assigned" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{bens.filter((b) => b.ipId === ip.id).length}</td>
                  <td data-label="Status">{ip.active ? <Chip tone="good">Active</Chip> : <Chip>Inactive</Chip>}</td>
                  <td data-label="Actions" className="text-right sticky-action-cell">
                    <div className="row-actions">
                      <button type="button" className="action-icon-btn" onClick={() => { setErrors({}); setEdit(ip) }} title="Edit">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" className="action-icon-btn danger" onClick={() => del(ip)} title="Delete">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && (
        <Modal
          title={edit.id ? `Edit ${edit.name}` : 'Onboard installation partner'}
          onClose={() => setEdit(null)}
          onSubmit={() => save(edit)}
          footer={
            <>
              <button type="button" className="secondary-btn" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? 'Saving...' : 'Save'}
              </button>
            </>
          }
        >
          <div className="form-grid">
            <TextField label="IP / firm name" required span2 error={errors.name} value={edit.name} onChange={(v) => change({ name: v })} />
            <TextField label="Contact person" value={edit.contactPerson} onChange={(v) => setEdit({ ...edit, contactPerson: v })} />
            <TextField label="Mobile" required error={errors.mobile} value={edit.mobile} onChange={(v) => change({ mobile: v })} />
            <TextField label="Email" type="email" value={edit.email} onChange={(v) => setEdit({ ...edit, email: v })} />
            <NumberField label="IP rate per kW (₹)" required min={0} error={errors.ratePerKw} value={edit.ratePerKw} onChange={(v) => change({ ratePerKw: v })} hint="Used for a size without its own system rate" />
          </div>
          <FormSection title="Rate per system">
            <div className="form-grid">
              <NumberField label="1 kW system (₹)" min={0} error={errors.rate1kw} value={edit.rate1kw || NaN} onChange={(v) => change({ rate1kw: v })} hint="Leave blank to use the rate per kW" />
              <NumberField label="2 kW system (₹)" min={0} error={errors.rate2kw} value={edit.rate2kw || NaN} onChange={(v) => change({ rate2kw: v })} hint="Leave blank to use the rate per kW" />
            </div>
          </FormSection>
          <FormSection title="Agreement and material security">
            <div className="form-grid">
              <TextField label="Agreement no." value={edit.agreementNo || ''} onChange={(v) => change({ agreementNo: v })} />
              <DateField label="Agreement date" value={edit.agreementDate || ''} onChange={(v) => change({ agreementDate: v, agreementExpiry: edit.agreementExpiry })} />
              <DateField label="Valid until" min={edit.agreementDate || undefined} error={errors.agreementExpiry} value={edit.agreementExpiry || ''} onChange={(v) => change({ agreementExpiry: v })} />
              <FileField label="Signed agreement" value={edit.agreementFile} onChange={(f) => change({ agreementFile: f })} />
              <TextField label="PDC details" span2 value={edit.pdcDetails || ''} onChange={(v) => change({ pdcDetails: v })} placeholder="Cheque no., bank, amount" />
              <NumberField label="Material limit (₹)" min={0} error={errors.materialLimit} value={edit.materialLimit || NaN} onChange={(v) => change({ materialLimit: v })} hint="Dispatch stops above this value of material not yet fitted and passed by QC. Blank = no limit" />
              <NumberField label="Daily target (sites)" min={0} error={errors.dailyTarget} value={edit.dailyTarget || NaN} onChange={(v) => change({ dailyTarget: v })} />
            </div>
          </FormSection>
          <FormSection title="GST and bank">
            <div className="form-grid">
              <TextField label="GST no." maxLength={15} error={errors.gstNo} value={edit.gstNo || ''} onChange={(v) => change({ gstNo: v.toUpperCase() })} placeholder="22ABCDE1234F1Z5" />
              <TextField label="Bank and branch" value={edit.bankName || ''} onChange={(v) => change({ bankName: v })} />
              <TextField label="Account no." error={errors.bankAccount} value={edit.bankAccount || ''} onChange={(v) => change({ bankAccount: v })} />
              <TextField label="IFSC" maxLength={11} error={errors.ifsc} value={edit.ifsc || ''} onChange={(v) => change({ ifsc: v.toUpperCase() })} placeholder="SBIN0001234" />
            </div>
          </FormSection>
          <FormSection title="Districts served">
            {settings.districts.length === 0 ? (
              <span className="muted" style={{ fontSize: 11 }}>Add districts in the Areas tab first.</span>
            ) : (
              <div className="check-grid">
                {settings.districts.map((d) => (
                  <CheckField key={d} label={d} checked={edit.districts.includes(d)} onChange={(c) => setEdit({ ...edit, districts: c ? [...edit.districts, d] : edit.districts.filter((x) => x !== d) })} />
                ))}
              </div>
            )}
          </FormSection>
          <CheckField label="Active" checked={edit.active} onChange={(c) => setEdit({ ...edit, active: c })} />
        </Modal>
      )}
    </section>
  )
}

// ---------------- Warehouses ----------------

function WarehouseTab() {
  const whs = useWarehouses()
  const moves = useStockMoves()
  const dispatches = useDispatches()
  const settings = useSettings()
  const [edit, setEdit] = useState<Warehouse | null>(null)
  const [saving, setSaving] = useState(false)

  const save = async (w: Warehouse) => {
    if (!w.name.trim()) return toast('Warehouse name is required', 'error')
    if (nameTaken(w.name, w.id, whs) && !(w.id && whs.find((x) => x.id === w.id)?.name === w.name)) return toast(`A godown named "${w.name.trim()}" already exists`, 'error')
    if (w.kind === 'District' && !w.district.trim()) return toast('District store needs a district', 'error')
    const badCode = w.challanCode ? challanCodeError(w.challanCode) : null
    if (badCode) return toast(badCode, 'error')
    const saved = { ...w, id: w.id || newId('WH') }

    setSaving(true)
    try {
      const ok = await upsertAsync('warehouses', saved)
      if (ok) {
        toast(`${saved.name} saved to database!`, 'success')
        setEdit(null)
      }
    } catch (e: any) {
      toast(`Save error: ${e?.message || 'Unknown error'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  const del = async (w: Warehouse) => {
    if (moves.some((m) => m.warehouseId === w.id) || dispatches.some((d) => d.warehouseId === w.id)) return toast('This warehouse has stock movements and cannot be deleted.', 'error')
    if (!confirmAction(`Delete ${w.name}?`)) return

    try {
      const ok = await removeAsync('warehouses', w.id)
      if (ok) {
        toast('Warehouse deleted from database!', 'success')
      } else {
        toast('The warehouse was not deleted. Please try again.', 'error')
      }
    } catch (e: any) {
      toast(`Delete error: ${e?.message || 'Unknown error'}`, 'error')
    }
  }

  return (
    <section className="card table-card">
      <div className="toolbar-row">
        <div>
          <strong style={{ fontSize: 13 }}>Warehouses and district stores ({whs.length})</strong>
          <p className="muted" style={{ fontSize: 10, margin: '3px 0 0' }}>Sec-4 cl. 11(III): material is delivered to the district HQ store. Open point: central Raipur warehouse only, or district stores too.</p>
        </div>
        <button type="button" className="primary-btn" onClick={() => setEdit({ id: '', name: '', kind: 'Central', district: '', address: '' })}>
          <Plus className="w-4 h-4" /> Add warehouse
        </button>
      </div>
      {whs.length === 0 ? (
        <EmptyBlock title="No warehouses" text="Stock, GRN and dispatch need at least one warehouse." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>District</th>
                <th>Challan Code</th>
                <th>Address</th>
                <th className="text-right sticky-action-header">Actions</th>
              </tr>
            </thead>
            <tbody>
              {whs.map((w) => (
                <tr key={w.id}>
                  <td data-label="Name" className="strong-cell">{w.name}</td>
                  <td data-label="Type">
                    <Chip tone={w.kind === 'Central' ? 'info' : undefined}>{w.kind}</Chip>
                  </td>
                  <td data-label="District">{w.district || '—'}</td>
                  <td data-label="Challan Code">{w.challanCode || <Chip tone="warn">Not set</Chip>}</td>
                  <td data-label="Address">{w.address || '—'}</td>
                  <td data-label="Actions" className="text-right sticky-action-cell">
                    <div className="row-actions">
                      <button type="button" className="action-icon-btn" onClick={() => setEdit(w)} title="Edit">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" className="action-icon-btn danger" onClick={() => del(w)} title="Delete">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && (
        <Modal
          size="narrow"
          title={edit.id ? `Edit ${edit.name}` : 'Add warehouse'}
          onClose={() => setEdit(null)}
          onSubmit={() => save(edit)}
          footer={
            <>
              <button type="button" className="secondary-btn" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? 'Saving...' : 'Save'}
              </button>
            </>
          }
        >
          <div className="form-grid">
            <TextField label="Name" required span2 value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} />
            <DynamicSelect category="warehouse_type" label="Type" value={edit.kind} onChange={(v) => setEdit({ ...edit, kind: (v || 'Central') as Warehouse['kind'] })} />
            <SelectField label="District" required={edit.kind === 'District'} value={edit.district} onChange={(v) => setEdit({ ...edit, district: v })} options={settings.districts} hint={settings.districts.length ? undefined : 'Add districts in the Areas tab first'} />
            <TextField label="Challan code" value={edit.challanCode || ''} maxLength={3} placeholder="e.g. RPR" hint="2 or 3 letters or digits. Challans become DC/RPR/2627/0001. Needed before dispatch." error={edit.challanCode ? challanCodeError(edit.challanCode) || undefined : undefined} onChange={(v) => setEdit({ ...edit, challanCode: v.toUpperCase() })} />
            <TextField label="Address" span2 value={edit.address} onChange={(v) => setEdit({ ...edit, address: v })} />
          </div>
        </Modal>
      )}
    </section>
  )
}

// ---------------- Items & BOM ----------------

type ItemRow = ItemMaster & { id: string }

// Standard rooftop kit item codes. Loaded only on request; quantities in templates must be confirmed by Engineering.
const SUGGESTED_ITEMS: ItemMaster[] = [
  { code: 'MOD-DCR', name: 'DCR solar PV module (ALMM List-I)', unit: 'Nos', category: 'Module', serialised: true },
  { code: 'INV-1KW', name: 'Grid-tie inverter 1 kW', unit: 'Nos', category: 'Inverter', serialised: true },
  { code: 'INV-2KW', name: 'Grid-tie inverter 2 kW', unit: 'Nos', category: 'Inverter', serialised: true },
  { code: 'STR-SET', name: 'Module mounting structure set', unit: 'Set', category: 'Structure', serialised: false },
  { code: 'ACDB', name: 'ACDB', unit: 'Nos', category: 'BOS', serialised: false },
  { code: 'DCDB', name: 'DCDB', unit: 'Nos', category: 'BOS', serialised: false },
  { code: 'EARTH-KIT', name: 'Earthing kit (3 pits)', unit: 'Set', category: 'BOS', serialised: false },
  { code: 'LA', name: 'Lightning arrester', unit: 'Nos', category: 'BOS', serialised: false },
  { code: 'DC-CABLE', name: 'DC cable', unit: 'm', category: 'BOS', serialised: false },
  { code: 'AC-CABLE', name: 'AC cable', unit: 'm', category: 'BOS', serialised: false },
  { code: 'LOGGER', name: 'Data logger with M2M SIM', unit: 'Nos', category: 'Logger', serialised: true },
]

function ItemsTab() {
  const items = useItems()
  const boms = useBomTemplates()
  const moves = useStockMoves()
  const pos = usePurchaseOrders()
  const settings = useSettings()
  const [editItem, setEditItem] = useState<ItemRow | null>(null)
  const [editBom, setEditBom] = useState<BomTemplate | null>(null)
  const [saving, setSaving] = useState(false)

  const loadSuggested = async () => {
    const existing = new Set(items.map((i) => i.code))
    const add = SUGGESTED_ITEMS.filter((i) => !existing.has(i.code))
    if (!add.length) return toast('All standard items already exist', 'info')

    setSaving(true)
    try {
      const newItems = add.map((i) => ({ ...i, id: i.code }))
      const ok = await upsertManyAsync('items', newItems)
      if (ok) {
        toast(`${add.length} standard items added and saved to database!`, 'success')
      } else {
        toast('Failed to save standard items to database.', 'error')
      }
    } catch (e: any) {
      toast(`Error loading standard items: ${e?.message || 'Unknown error'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  const saveItem = async (i: ItemRow) => {
    const code = i.code.trim().toUpperCase()
    if (!code || !i.name.trim() || !i.unit.trim()) return toast('Code, name and unit are required', 'error')
    if (!i.id && items.some((x) => x.code === code)) return toast('Item code already exists', 'error')
    const badUnit = itemUnitError(i.unit)
    if (badUnit) return toast(badUnit, 'error')
    const serialWarning = itemSerialWarning(i)
    if (serialWarning && !confirmAction(`${serialWarning}\n\nSave ${code} as not serialised?`)) return

    setSaving(true)
    try {
      const itemRecord = { ...i, code, unit: i.unit.trim(), id: code }
      const ok = await upsertAsync('items', itemRecord)
      if (ok) {
        toast(`${code} saved to database!`, 'success')
        setEditItem(null)
      }
    } catch (e: any) {
      toast(`Save error: ${e?.message || 'Unknown error'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  const delItem = async (i: ItemRow) => {
    const usedInMoves = moves.some((m) => m.itemCode === i.code)
    const usedInBoms = boms.filter((b) => b.lines.some((l) => l.itemCode === i.code)).map((b) => `${b.kw} kW`)
    const usedInPos = pos.filter((p) => p.lines.some((l) => l.itemCode === i.code)).map((p) => p.poNo || p.id)

    if (usedInMoves || usedInBoms.length || usedInPos.length) {
      const reasons: string[] = []
      if (usedInMoves) reasons.push('Stock transactions')
      if (usedInBoms.length) reasons.push(`BOM template(s): ${usedInBoms.join(', ')}`)
      if (usedInPos.length) reasons.push(`Purchase Order(s): ${usedInPos.join(', ')}`)
      return toast(
        `Item "${i.code}" cannot be deleted because it is used in ${reasons.join(' · ')}.`,
        'error'
      )
    }
    if (!confirmAction(`Delete ${i.code}?`)) return

    try {
      const ok = await removeAsync('items', i.code || i.id)
      if (ok) {
        toast(`${i.code} deleted from database!`, 'success')
      }
    } catch (e: any) {
      toast(`Delete error: ${e?.message || 'Unknown error'}`, 'error')
    }
  }

  const saveBom = async (b: BomTemplate) => {
    const saved = { ...b, lines: b.lines.filter((l) => l.itemCode), id: b.id || newId('BOM') }
    const bad = bomError(saved, boms.find((x) => x.id === saved.id), boms, items)
    if (bad) return toast(bad, 'error')

    setSaving(true)
    try {
      const ok = await upsertAsync('bomTemplates', saved)
      if (ok) {
        toast(`BOM template for ${b.kw} kW saved to database!`, 'success')
        setEditBom(null)
      }
    } catch (e: any) {
      toast(`Save error: ${e?.message || 'Unknown error'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  const delBom = async (b: BomTemplate) => {
    if (!confirmAction(`Delete ${b.kw} kW template?`)) return
    try {
      const ok = await removeAsync('bomTemplates', b.id)
      if (ok) {
        toast('BOM template deleted from database!', 'success')
      } else {
        toast('The BOM template was not deleted. Please try again.', 'error')
      }
    } catch (e: any) {
      toast(`Delete error: ${e?.message || 'Unknown error'}`, 'error')
    }
  }

  const missingKw = settings.rateCard.map((r) => r.kw).filter((kw) => !boms.some((b) => b.kw === kw))

  return (
    <div className="stack">
      <section className="card table-card">
        <div className="toolbar-row">
          <strong style={{ fontSize: 13 }}>Item master ({items.length})</strong>
          <div className="row">
            <button type="button" className="outline-btn" onClick={loadSuggested}>
              <Wand2 className="w-4 h-4" /> Load standard rooftop items
            </button>
            <button type="button" className="primary-btn" onClick={() => setEditItem({ id: '', code: '', name: '', unit: 'Nos', category: 'BOS', serialised: false })}>
              <Plus className="w-4 h-4" /> Add item
            </button>
          </div>
        </div>
        {items.length === 0 ? (
          <EmptyBlock title="No items" text="Items are needed for BOM templates, POs and stock." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Unit</th>
                  <th>Serialised</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="strong-cell">{i.code}</td>
                    <td>{i.name}</td>
                    <td>{i.category}</td>
                    <td>{i.unit}</td>
                    <td>{i.serialised ? <Chip tone="info">Yes</Chip> : 'No'}</td>
                    <td className="text-right">
                      <div className="row-actions">
                        <button type="button" className="action-icon-btn" onClick={() => setEditItem(i)} title="Edit">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" className="action-icon-btn danger" onClick={() => delItem(i)} title="Delete">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card table-card">
        <div className="toolbar-row">
          <div>
            <strong style={{ fontSize: 13 }}>BOM templates per system size</strong>
            <p className="muted" style={{ fontSize: 10, margin: '3px 0 0' }}>The lot BOM is built from the 1 kW / 2 kW site counts × these templates.</p>
          </div>
          <button type="button" className="primary-btn" disabled={!items.length} onClick={() => setEditBom({ id: '', kw: missingKw[0] || 0, lines: [] })}>
            <Plus className="w-4 h-4" /> Add template
          </button>
        </div>
        {missingKw.length > 0 && (
          <div style={{ padding: '12px 18px 0' }}>
            <div className="gate-box">
              <strong>
                <AlertTriangle className="w-4 h-4" /> No BOM template for {missingKw.join(', ')} kW — material planning cannot compute those sites.
              </strong>
            </div>
          </div>
        )}
        {boms.length === 0 ? (
          <EmptyBlock title="No BOM templates" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>System size</th>
                  <th>Lines</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {[...boms]
                  .sort((a, b) => a.kw - b.kw)
                  .map((b) => (
                    <tr key={b.id}>
                      <td className="strong-cell">{b.kw} kW</td>
                      <td>{b.lines.map((l) => `${l.itemCode} × ${l.qty}`).join(' · ')}</td>
                      <td className="text-right">
                        <div className="row-actions">
                          <button type="button" className="action-icon-btn" onClick={() => setEditBom(b)} title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" className="action-icon-btn danger" onClick={() => delBom(b)} title="Delete">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editItem && (
        <Modal
          size="narrow"
          title={editItem.id ? `Edit ${editItem.code}` : 'Add item'}
          onClose={() => setEditItem(null)}
          onSubmit={() => saveItem(editItem)}
          footer={
            <>
              <button type="button" className="secondary-btn" onClick={() => setEditItem(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? 'Saving...' : 'Save'}
              </button>
            </>
          }
        >
          <div className="form-grid">
            <TextField label="Item code" required value={editItem.code} disabled={!!editItem.id} onChange={(v) => setEditItem({ ...editItem, code: v })} />
            <DynamicSelect category="item_category" label="Category" value={editItem.category} onChange={(v) => setEditItem({ ...editItem, category: (v || 'Other') as ItemMaster['category'] })} />
            <TextField label="Name" required span2 value={editItem.name} onChange={(v) => setEditItem({ ...editItem, name: v })} />
            <SelectField label="Unit" required value={editItem.unit.trim()} options={ITEM_UNITS} onChange={(v) => setEditItem({ ...editItem, unit: v })} error={itemUnitError(editItem.unit) || undefined} />
            <CheckField label="Serial-numbered (scanned at dispatch)" checked={editItem.serialised} onChange={(c) => setEditItem({ ...editItem, serialised: c })} />
            <NumberField label="Value per unit (₹, excl. GST)" min={0} value={editItem.unitValue || NaN} onChange={(v) => setEditItem({ ...editItem, unitValue: v })} hint="Used for the partner material limit. Blank = latest purchase order rate" />
          </div>
          {itemSerialWarning(editItem) && <NoteBanner>{itemSerialWarning(editItem)}</NoteBanner>}
        </Modal>
      )}

      {editBom && (
        <Modal
          title={editBom.id ? `Edit ${editBom.kw} kW template` : 'New BOM template'}
          onClose={() => setEditBom(null)}
          onSubmit={() => saveBom(editBom)}
          footer={
            <>
              <button type="button" className="secondary-btn" onClick={() => setEditBom(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={saving}>
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save template'}
              </button>
            </>
          }
        >
          <NumberField label="System size (kW)" required value={editBom.kw} onChange={(v) => setEditBom({ ...editBom, kw: v })} />
          <FormSection title="Items per site" aside={<button type="button" className="outline-btn btn-sm" onClick={() => setEditBom({ ...editBom, lines: [...editBom.lines, { itemCode: '', qty: 1 }] })}><Plus className="w-3 h-3" /> Add line</button>}>
            {editBom.lines.length === 0 && <span className="muted" style={{ fontSize: 11 }}>No lines yet.</span>}
            <div className="stack" style={{ gap: 8 }}>
              {editBom.lines.map((l, i) => (
                <div key={i} className="form-grid" style={{ gridTemplateColumns: '2fr 1fr auto', alignItems: 'end' }}>
                  <SelectField label="Item" value={l.itemCode} onChange={(v) => setEditBom({ ...editBom, lines: editBom.lines.map((x, j) => (j === i ? { ...x, itemCode: v } : x)) })} options={items.map((it) => ({ value: it.code, label: `${it.code} — ${it.name}` }))} />
                  <NumberField label="Qty per site" value={l.qty} min={0} onChange={(v) => setEditBom({ ...editBom, lines: editBom.lines.map((x, j) => (j === i ? { ...x, qty: v } : x)) })} />
                  <button type="button" className="action-icon-btn danger" onClick={() => setEditBom({ ...editBom, lines: editBom.lines.filter((_, j) => j !== i) })} title="Remove line">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </FormSection>
        </Modal>
      )}
    </div>
  )
}

// ---------------- Data & backup ----------------

function DataTab() {
  const dbStatus = useDbStatus()
  const [pulling, setPulling] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [restoring, setRestoring] = useState(false)

  const pullFromSupabase = async () => {
    setPulling(true)
    try {
      const ok = await syncWithSupabase(true)
      if (ok) {
        toast('Latest data refreshed from database successfully!', 'success')
      } else {
        toast('Could not refresh data from database.', 'error')
      }
    } catch (e: any) {
      toast(`Refresh failed: ${e?.message || 'Unknown error'}`, 'error')
    } finally {
      setPulling(false)
    }
  }

  const exportBackup = async () => {
    setExporting(true)
    try {
      const res = await fetch('/api/backup', { credentials: 'include', cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data) {
        toast(data?.error || 'Failed to export database backup.', 'error')
        return
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `suryasetu-ula-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      toast('Database backup exported successfully.', 'success')
    } catch (e: any) {
      toast(`Export failed: ${e?.message || 'Unknown error'}`, 'error')
    } finally {
      setExporting(false)
    }
  }

  const importBackup = async (f?: File) => {
    if (!f) return
    setRestoring(true)
    try {
      const data = JSON.parse(await f.text())
      if (!data || typeof data !== 'object' || (!data.collections && !data.settings)) {
        throw new Error('Not a valid SuryaSetu server backup file')
      }
      if (!confirmAction('Restoring will upsert records from this backup file into the live database. Continue?')) {
        return
      }
      const res = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast(json.error || 'Backup restore failed.', 'error')
        return
      }
      await syncWithSupabase(true)
      toast(`Backup restored to database (${json.restored || 0} records).`, json.success ? 'success' : 'info')
    } catch (e) {
      toast(`Restore failed: ${(e as Error).message}`, 'error')
    } finally {
      setRestoring(false)
    }
  }

  return (
    <div className="stack">
      <NoteBanner>
        This application is fully database-driven. Every record is read from and written directly to the Supabase PostgreSQL database through authenticated backend APIs with zero browser localStorage persistence.
      </NoteBanner>
      <FormSection title="Live Database Status & Synchronization" icon={Database}>
        <p style={{ fontSize: 12 }}>
          Status:{' '}
          <Chip tone={dbStatus.connected && !dbStatus.error ? 'good' : 'bad'}>
            {dbStatus.connected && !dbStatus.error ? 'Connected' : 'Issue Detected'}
          </Chip>{' '}
          {dbStatus.lastSyncedAt && (
            <span className="muted" style={{ marginLeft: 8 }}>
              Last synced: {new Date(dbStatus.lastSyncedAt).toLocaleString('en-IN')}
            </span>
          )}
        </p>
        <p className="muted" style={{ fontSize: 11, marginTop: 6 }}>
          Data automatically refreshes in the background across tabs and authorized users. Use the button below to force an immediate refresh.
        </p>
        <div className="row" style={{ marginTop: 10 }}>
          <button
            type="button"
            className="primary-btn"
            disabled={pulling}
            onClick={pullFromSupabase}
          >
            {pulling ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {pulling ? 'Refreshing...' : 'Refresh Live Data from Database'}
          </button>
        </div>
      </FormSection>
      <FormSection title="Database Backup and Restore (Admin Only)">
        <div className="row">
          <button type="button" className="outline-btn" disabled={exporting} onClick={exportBackup}>
            <Download className="w-4 h-4" /> {exporting ? 'Exporting...' : 'Export Database Backup (JSON)'}
          </button>
          <label className="outline-btn" style={{ position: 'relative' }}>
            <Upload className="w-4 h-4" /> {restoring ? 'Restoring...' : 'Restore Backup to Database'}
            <input
              type="file"
              accept=".json,application/json"
              disabled={restoring}
              style={{ position: 'absolute', inset: 0, opacity: 0 }}
              onChange={(e) => {
                void importBackup(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </FormSection>
    </div>
  )
}
