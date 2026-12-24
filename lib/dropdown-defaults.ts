// Centralized Dropdown Management types & default seed registry.
// Pure TypeScript — shared safely by Client Components and Server API routes.

export interface DropdownCategory {
  id: string
  key: string
  label: string
  description: string
  module: string
  isSystem: boolean
  active: boolean
  sortOrder: number
}

export interface DropdownOption {
  id: string
  categoryKey: string
  value: string
  label: string
  sortOrder: number
  active: boolean
}

export interface DropdownCatalog {
  categories: DropdownCategory[]
  options: DropdownOption[]
  storageMode: 'relational' | 'settings-fallback'
}

interface SeedCategory {
  key: string
  label: string
  module: string
  description: string
  options: Array<string | { value: string; label: string }>
}

export const DEFAULT_DROPDOWN_SEEDS: SeedCategory[] = [
  {
    key: 'executing_entity',
    label: 'Executing Entity',
    module: 'Contracts',
    description: 'Consortium or entity executing the contract package.',
    options: [
      { value: 'RBP Energy Ltd', label: 'RBP Energy Ltd' },
      { value: 'RBP + Rotomag', label: 'RBP + Rotomag Consortium' },
      { value: 'Rotomag Partner', label: 'Rotomag Partner' },
      { value: 'CSPDCL In-House', label: 'CSPDCL In-House' },
    ],
  },
  {
    key: 'loa_status',
    label: 'LOA Acceptance Status',
    module: 'Contracts',
    description: 'Letter of Award acceptance statuses in Contract form.',
    options: ['Pending', 'Accepted', 'Overdue'],
  },
  {
    key: 'pbg_status',
    label: 'PBG Status',
    module: 'Contracts',
    description: 'Performance Bank Guarantee statuses.',
    options: ['Pending', 'Submitted', 'Approved'],
  },
  {
    key: 'agreement_status',
    label: 'Agreement Status',
    module: 'Contracts',
    description: 'Contract agreement execution statuses.',
    options: ['Pending', 'Signed'],
  },
  {
    key: 'gtp_status',
    label: 'GTP Status',
    module: 'Contracts',
    description: 'Guaranteed Technical Particulars approval statuses.',
    options: ['Not Submitted', 'Submitted', 'Under Review', 'Approved', 'Revision Required'],
  },
  {
    key: 'drawing_status',
    label: 'Drawings Status',
    module: 'Contracts',
    description: 'Engineering drawings approval statuses.',
    options: ['Not Submitted', 'Submitted', 'Under Review', 'Approved', 'Revision Required'],
  },
  {
    key: 'insurance_status',
    label: 'Insurance Status',
    module: 'Contracts',
    description: 'Comprehensive insurance policy statuses.',
    options: ['Pending', 'Active', 'Expired'],
  },
  {
    key: 'inspection_status',
    label: 'Inspection Call Status',
    module: 'Contracts',
    description: 'Pre-dispatch inspection call statuses.',
    options: ['Pending', 'Submitted', 'Scheduled', 'Completed', 'Overdue'],
  },
  {
    key: 'roof_type',
    label: 'Roof Type',
    module: 'Survey',
    description: 'Roof categories captured during site survey.',
    options: ['RCC flat', 'Sloped RCC', 'Tin / metal sheet', 'Asbestos', 'Tiled', 'Other'],
  },
  {
    key: 'structure_type',
    label: 'Structure Type',
    module: 'Survey & Design',
    description: 'Solar mounting structure types used in Survey & Design.',
    options: ['Standard elevated (GI)', 'Low-rise (RCC)', 'Sloped-roof mount', 'Custom'],
  },
  {
    key: 'orientation',
    label: 'Orientation',
    module: 'Survey',
    description: 'Solar array orientation options.',
    options: ['South', 'South-East', 'South-West', 'East', 'West', 'Flat / tilt frame'],
  },
  {
    key: 'shade_level',
    label: 'Shade Level',
    module: 'Survey',
    description: 'Site shading assessment options.',
    options: ['No shade', 'Minor (< 10%)', 'Moderate (10–25%)', 'Heavy (> 25%)'],
  },
  {
    key: 'simulation_tool',
    label: 'Simulation Tool',
    module: 'Design',
    description: 'Solar yield simulation software used in Design.',
    options: ['PVsyst', 'Helioscope', 'Other'],
  },
  {
    key: 'item_category',
    label: 'Item Category',
    module: 'Settings / Inventory',
    description: 'Categories for Item Master & BOM lines.',
    options: ['Module', 'Inverter', 'Structure', 'BOS', 'Logger', 'Other'],
  },
  {
    key: 'warehouse_type',
    label: 'Warehouse Type',
    module: 'Settings / Inventory',
    description: 'Types of warehouses and district stores.',
    options: ['Central', 'District'],
  },
  {
    key: 'inspection_result',
    label: 'PO Inspection Result',
    module: 'Material & Purchase',
    description: 'Pre-dispatch inspection result options on POs.',
    options: ['Cleared', 'Failed'],
  },
  {
    key: 'stock_move_type',
    label: 'Stock Move Type',
    module: 'Material & Purchase',
    description: 'Manual stock entry types.',
    options: ['Opening', 'Adjustment'],
  },
  {
    key: 'payment_desk',
    label: 'Payment File Desk',
    module: 'Payments',
    description: 'Offices/desks where lot payment files move.',
    options: ['District office', 'Circle office', 'HO (RA&PM)', 'Accounts', 'Paid'],
  },
  {
    key: 'payment_source',
    label: 'Payment Source',
    module: 'Payments',
    description: 'Funding sources for lot receivables.',
    options: ['CFA (MNRE)', 'SFA + District share (CSPDCL)'],
  },
  {
    key: 'deduction_reason',
    label: 'IP Deduction Reason',
    module: 'IP Payment',
    description: 'Deduction reason codes on Installation Partner bills.',
    options: ['Rework', 'Shortage', 'Damage', 'Other'],
  },
  {
    key: 'complaint_source',
    label: 'Complaint Source',
    module: 'CMC & Service',
    description: 'Channels where O&M complaints originate.',
    options: ['Consumer', 'CSPDCL', 'Monitoring'],
  },
]

export function buildDefaultCatalog(): DropdownCatalog {
  const categories: DropdownCategory[] = []
  const options: DropdownOption[] = []
  DEFAULT_DROPDOWN_SEEDS.forEach((seed, ci) => {
    categories.push({
      id: `DCAT-${seed.key}`,
      key: seed.key,
      label: seed.label,
      description: seed.description,
      module: seed.module,
      isSystem: true,
      active: true,
      sortOrder: ci + 1,
    })
    seed.options.forEach((opt, oi) => {
      const value = typeof opt === 'string' ? opt : opt.value
      const label = typeof opt === 'string' ? opt : opt.label
      options.push({
        id: `DOPT-${seed.key}-${oi + 1}`,
        categoryKey: seed.key,
        value,
        label,
        sortOrder: oi + 1,
        active: true,
      })
    })
  })
  return { categories, options, storageMode: 'settings-fallback' }
}

export function slugifyCategoryKey(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60)
}
