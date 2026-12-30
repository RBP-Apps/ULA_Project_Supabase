'use client'

import React, { useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import { Upload, Download, CheckCircle2, AlertTriangle, ClipboardPaste, Loader2 } from 'lucide-react'
import { Modal, NoteBanner, Chip, toast } from '../ui'
import { useBeneficiaries, useContracts } from '@/lib/ula/data'
import { upsertManyAsync, newId } from '@/lib/ula/storage'
import { ALLOWED_KW, blankBeneficiary, bpNumberError, sameDistrict, parseDelimited, downloadCsv, getApprovedRateForKw, useSettings } from '@/lib/ula/workflow'
import { PORTAL_BLANKS, areaError, mobileError, pendingDetails } from '@/lib/ula/rules'
import type { Beneficiary, Lot } from '@/lib/ula/types'

// Column aliases so the CSPDCL Excel/CSV sheet can be uploaded or pasted directly.
type ColumnKey = keyof Beneficiary | 'consent'
const COLUMNS: { key: ColumnKey; label: string; required: boolean; aliases: string[] }[] = [
  { key: 'appNo', label: 'Application No', required: true, aliases: ['application no', 'application number', 'app no', 'pm surya ghar application', 'registration no', 'application id', 'app id'] },
  { key: 'name', label: 'Beneficiary Name', required: false, aliases: ['name', 'beneficiary name', 'consumer name', 'applicant name'] },
  { key: 'address', label: 'Address', required: false, aliases: ['address', 'site address', 'installation address'] },
  { key: 'mobile', label: 'Mobile', required: true, aliases: ['mobile', 'mobile no', 'phone', 'contact no'] },
  { key: 'consumerNo', label: 'Consumer (BP) No', required: true, aliases: ['consumer no', 'bp no', 'bp number', 'consumer number', 'service no'] },
  { key: 'sanctionedKw', label: 'Sanctioned kW', required: false, aliases: ['sanctioned kw', 'kw', 'capacity', 'capacity kw', 'kwp', 'sanctioned capacity'] },
  { key: 'district', label: 'District', required: false, aliases: ['district'] },
  { key: 'division', label: 'Division', required: false, aliases: ['division'] },
  { key: 'subDivision', label: 'Sub-division', required: false, aliases: ['sub-division', 'sub division', 'subdivision'] },
  { key: 'block', label: 'Block', required: false, aliases: ['block', 'block name'] },
  { key: 'consent', label: 'Consumer Consent', required: false, aliases: ['consent', 'consumer consent', 'consent status'] },
  { key: 'aeName', label: 'AE Name', required: false, aliases: ['ae', 'ae name', 'assistant engineer'] },
]

/** Blank = Pending; undefined = a word that is not a consent status. */
const consentOf = (v?: string): 'Pending' | 'Accepted' | 'Refused' | undefined => {
  const t = (v || '').trim().toLowerCase()
  if (!t || t === 'pending') return 'Pending'
  return ['accepted', 'yes', 'y'].includes(t) ? 'Accepted' : ['refused', 'rejected', 'no', 'n'].includes(t) ? 'Refused' : undefined
}

/** "PM Surya Ghar Application Number", "Application No." and "application no" are the same column. */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\b(number|num|nos)\b/g, 'no').replace(/^pm surya ghar /, '')

interface ParsedRow {
  line: number
  values: Partial<Record<ColumnKey, string>>
  errors: string[]
  warnings: string[]
  /** An existing site of this lot whose blank name, address or kW this row completes */
  fills?: Beneficiary
}

export function BeneficiaryImport({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  const all = useBeneficiaries()
  const contracts = useContracts()
  const settings = useSettings()
  const [text, setText] = useState('')
  const [sheetRows, setSheetRows] = useState<string[][] | null>(null)
  const [sourceFileName, setSourceFileName] = useState('')
  const [importing, setImporting] = useState(false)

  const contract = useMemo(() => contracts.find((c) => c.id === lot.contractId), [contracts, lot.contractId])
  const existingAppNos = useMemo(
    () => new Map(all.map((b) => [(b.appNo || '').trim().toLowerCase(), b])),
    [all]
  )

  const parsed = useMemo(() => {
    const rows = sheetRows || (text.trim() ? parseDelimited(text) : null)
    if (!rows) return null
    if (rows.length < 2) {
      return {
        error: 'Need a header row and at least one data row.',
        rows: [] as ParsedRow[],
        mapping: [] as (ColumnKey | null)[],
      }
    }
    const header = rows[0].map(norm)
    const mapping = header.map((h) => {
      const col = COLUMNS.find((c) => c.aliases.some((a) => norm(a) === h) || norm(c.label) === h)
      return col ? col.key : null
    })
    const missing = COLUMNS.filter((c) => c.required && !mapping.includes(c.key))
    if (missing.length) {
      return {
        error: `Missing required column(s): ${missing.map((m) => m.label).join(', ')}`,
        rows: [] as ParsedRow[],
        mapping,
      }
    }
    const seen = new Set<string>()
    const seenBp = new Set<string>()
    const bpOwner = new Map(all.filter((b) => b.consumerNo).map((b) => [b.consumerNo.trim().toUpperCase(), b]))
    const out: ParsedRow[] = []
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i]
      if (!r || !r.some((cell) => String(cell ?? '').trim() !== '')) continue
      const values: ParsedRow['values'] = {}
      mapping.forEach((k, ci) => {
        if (k) values[k] = String(r[ci] ?? '').trim()
      })
      const errors: string[] = []
      const warnings: string[] = []
      COLUMNS.filter((c) => c.required).forEach((c) => {
        if (!values[c.key]) errors.push(`${c.label} missing`)
      })
      const app = (values.appNo || '').trim().toLowerCase()
      const known = existingAppNos.get(app)
      const fills =
        app && known?.lotId === lot.id && known.consumerNo.trim().toUpperCase() === (values.consumerNo || '').toUpperCase() && PORTAL_BLANKS.some((k) => !String(known[k] || '').trim() && values[k])
          ? known
          : undefined
      if (app) {
        if (seen.has(app)) errors.push('Duplicate application no. in this file')
        if (known && !fills) errors.push(known.lotId === lot.id ? 'Already in this lot' : 'Already allotted in another lot')
        seen.add(app)
      }
      const kw = Number(values.sanctionedKw)
      if (values.sanctionedKw) {
        if (!ALLOWED_KW.includes(kw)) {
          errors.push(`${values.sanctionedKw} kW is not allowed (only ${ALLOWED_KW.join(' or ')} kW)`)
        } else {
          const rateInfo = getApprovedRateForKw(kw, settings, contract)
          if (!rateInfo.supported) {
            warnings.push(`Unsupported capacity (${kw} kW) — not in approved rate card (add the rate before billing)`)
          }
        }
      }
      const bp = (values.consumerNo || '').toUpperCase()
      if (bp) {
        const bad = bpNumberError(bp)
        if (bad) errors.push(bad)
        if (seenBp.has(bp)) errors.push('Duplicate BP number in this file')
        const owner = bpOwner.get(bp)
        if (owner && owner.id !== fills?.id) errors.push(`BP number already exists on ${owner.name} (${owner.appNo})`)
        seenBp.add(bp)
      }
      if (values.district && !sameDistrict(values.district, lot.district)) errors.push(`District "${values.district}" is not the lot district (${lot.district})`)
      const badDivision = sameDistrict(values.division, lot.division) ? null : areaError('Division', values.division, settings.divisions)
      for (const bad of [badDivision, areaError('Sub-division', values.subDivision, settings.subDivisions), areaError('Block', values.block, settings.blocks)]) if (bad) errors.push(bad)
      const badMobile = values.mobile ? mobileError(values.mobile) : null
      if (badMobile) errors.push(badMobile)
      if (!consentOf(values.consent)) errors.push(`Consumer consent "${values.consent}" must be Accepted, Refused or Pending`)
      if (!values.district) warnings.push(`District blank — lot district (${lot.district}) will be used`)
      if (fills) warnings.push('Completes the blank details of a site already in this lot')
      const left = pendingDetails({ name: values.name || fills?.name || '', address: values.address || fills?.address || '', sanctionedKw: Number(values.sanctionedKw) || fills?.sanctionedKw || 0 })
      if (left.length) warnings.push(`Pending until the survey: ${left.join(', ')}`)
      out.push({ line: i + 1, values, errors, warnings, fills })
    }
    return { error: '', rows: out, mapping }
  }, [sheetRows, text, all, existingAppNos, lot.id, lot.district, lot.division, settings, contract])

  const valid = parsed?.rows.filter((r) => !r.errors.length) || []
  const invalid = parsed?.rows.filter((r) => r.errors.length) || []

  const downloadExcelTemplate = () => {
    const headers = COLUMNS.map((c) => c.label)
    const sample = [
      'NP-CGSPD26-000001',
      'Sample Beneficiary Name',
      'Ward 12, Main Road, Raipur',
      '9876543210',
      '1001234567',
      2,
      lot.district || 'Raipur',
      lot.division || '',
      '',
      '',
      'Pending',
      '',
    ]
    const ws = XLSX.utils.aoa_to_sheet([headers, sample])
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(16, h.length + 4) }))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Beneficiaries')
    XLSX.writeFile(wb, `beneficiary-import-template-${lot.lotNo || 'CSPDCL'}.xlsx`)
  }

  const loadFile = async (f?: File) => {
    if (!f) return
    try {
      setSourceFileName(f.name)
      if (/\.xlsx?$/i.test(f.name)) {
        const buf = await f.arrayBuffer()
        const wb = XLSX.read(buf, { type: 'array' })
        const firstSheet = wb.SheetNames[0]
        if (!firstSheet) {
          toast('Selected Excel file has no sheets.', 'error')
          return
        }
        const ws = wb.Sheets[firstSheet]
        const aoa = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '' })
        const normalized = aoa.map((row) => row.map((cell) => String(cell ?? '').trim()))
        setSheetRows(normalized)
        setText('')
        toast(`Loaded ${Math.max(0, normalized.length - 1)} row(s) from "${f.name}".`, 'info')
      } else {
        const content = await f.text()
        setSheetRows(null)
        setText(content)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to parse file'
      toast(`Failed to read "${f.name}": ${msg}`, 'error')
    }
  }

  const commit = async () => {
    if (!valid.length || importing) return
    const records: Beneficiary[] = valid.map((r) => {
      // Only the blanks are filled; everything already recorded stays
      if (r.fills) return { ...r.fills, name: r.fills.name || r.values.name || '', address: r.fills.address || r.values.address || '', sanctionedKw: r.fills.sanctionedKw || Number(r.values.sanctionedKw) || 0 }
      const b = blankBeneficiary({
        id: newId('BEN'),
        lotId: lot.id,
        appNo: r.values.appNo || '',
        name: r.values.name || '',
        address: r.values.address || '',
        mobile: r.values.mobile || '',
        consumerNo: r.values.consumerNo || '',
        sanctionedKw: Number(r.values.sanctionedKw) || 0,
        district: r.values.district || lot.district,
        division: r.values.division || lot.division,
        subDivision: r.values.subDivision || '',
        ...(r.values.block ? { block: r.values.block } : {}),
        aeName: r.values.aeName || '',
      })
      return { ...b, survey: { ...b.survey, consent: consentOf(r.values.consent) || 'Pending' } }
    })
    setImporting(true)
    try {
      const ok = await upsertManyAsync('beneficiaries', records)
      if (ok) {
        toast(`${records.length} beneficiaries imported into ${lot.lotNo}`, 'success')
        onClose()
      }
    } finally {
      setImporting(false)
    }
  }

  return (
    <Modal
      size="wide"
      eyebrow={`Lot ${lot.lotNo}`}
      title="Import CSPDCL beneficiary list"
      subtitle="Upload an Excel (.xlsx / .xls) or CSV file, or paste rows copied from Excel (header row included)."
      onClose={onClose}
      footer={
        <>
          <span className="muted" style={{ fontSize: 11, marginRight: 'auto' }}>
            {parsed && !parsed.error ? `${valid.length} valid · ${invalid.length} with errors (skipped)` : ''}
          </span>
          <button type="button" className="secondary-btn" onClick={onClose} disabled={importing}>
            Cancel
          </button>
          <button type="button" className="primary-btn" disabled={!valid.length || importing} onClick={() => void commit()}>
            {importing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Importing…
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" /> Import {valid.length || ''} rows
              </>
            )}
          </button>
        </>
      }
    >
      <NoteBanner>
        Required columns: {COLUMNS.filter((c) => c.required).map((c) => c.label).join(', ')}. Optional: {COLUMNS.filter((c) => !c.required).map((c) => c.label).join(', ')}. PM Surya Ghar Application Numbers must be unique (case-insensitive) across all lots.
      </NoteBanner>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <label className="outline-btn" style={{ position: 'relative', cursor: 'pointer' }}>
          <Upload className="w-4 h-4" /> Choose Excel / CSV file
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.tsv,.txt"
            style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              void loadFile(f)
            }}
          />
        </label>
        <button type="button" className="outline-btn" onClick={downloadExcelTemplate}>
          <Download className="w-4 h-4" /> Download Excel (.xlsx) template
        </button>
        <button
          type="button"
          className="outline-btn"
          onClick={() => downloadCsv('beneficiary-import-template.csv', [COLUMNS.map((c) => c.label)])}
        >
          <Download className="w-4 h-4" /> CSV template
        </button>
        {(text || sheetRows) && (
          <button
            type="button"
            className="outline-btn"
            onClick={() => {
              setText('')
              setSheetRows(null)
              setSourceFileName('')
            }}
          >
            Clear
          </button>
        )}
      </div>

      {sourceFileName && sheetRows && (
        <div className="text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded px-3 py-1.5">
          Loaded Excel file: <strong>{sourceFileName}</strong> ({Math.max(0, sheetRows.length - 1)} row(s))
        </div>
      )}

      {!sheetRows && (
        <label className="field">
          <span>
            <ClipboardPaste className="w-3.5 h-3.5 inline" /> Or paste Excel/TSV/CSV data
          </span>
          <textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={COLUMNS.map((c) => c.label).join('\t')}
            style={{ fontFamily: 'monospace', fontSize: 11 }}
          />
        </label>
      )}

      {parsed?.error && (
        <div className="gate-box bad">
          <strong>
            <AlertTriangle className="w-4 h-4" /> {parsed.error}
          </strong>
        </div>
      )}

      {parsed && !parsed.error && (
        <div className="table-wrap card">
          <table>
            <thead>
              <tr>
                <th>Row</th>
                <th>Application</th>
                <th>Name</th>
                <th>Consumer no.</th>
                <th>kW</th>
                <th>District</th>
                <th>Validation</th>
              </tr>
            </thead>
            <tbody>
              {parsed.rows.slice(0, 300).map((r) => (
                <tr key={r.line}>
                  <td data-label="Row">{r.line}</td>
                  <td data-label="Application">{r.values.appNo}</td>
                  <td data-label="Name">{r.values.name}</td>
                  <td data-label="Consumer no.">{r.values.consumerNo}</td>
                  <td data-label="kW">{r.values.sanctionedKw}</td>
                  <td data-label="District">{r.values.district || lot.district}</td>
                  <td data-label="Validation">
                    {r.errors.length ? (
                      <Chip tone="bad">{r.errors.join('; ')}</Chip>
                    ) : r.warnings.length ? (
                      <Chip tone="warn">{r.warnings.join('; ')}</Chip>
                    ) : (
                      <Chip tone="good">OK</Chip>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {parsed.rows.length > 300 && (
            <div className="pager">Showing first 300 of {parsed.rows.length} rows (all valid rows will be imported)</div>
          )}
        </div>
      )}
    </Modal>
  )
}
