import { NextResponse } from 'next/server'
import { dbDelete, dbInsert, dbSelect, dbUpdate, dbUpsert } from '@/lib/server/supabase'
import { writeLog } from '@/lib/server/activity'
import { canWriteSettings, getAuthenticatedUser } from '@/lib/server/auth'
import {
  buildDefaultCatalog,
  slugifyCategoryKey,
  type DropdownCatalog,
  type DropdownCategory,
  type DropdownOption,
} from '@/lib/dropdown-defaults'

const isMissingTable = (err: string | null) =>
  Boolean(err && /PGRST205|does not exist|Could not find the table|schema cache/i.test(err))

async function ensureRelationalSeeded(): Promise<{ catalog: DropdownCatalog | null; error: string | null }> {
  const defaults = buildDefaultCatalog()
  const now = new Date().toISOString()

  const catRows = defaults.categories.map((c) => ({
    id: c.id,
    key: c.key,
    label: c.label,
    description: c.description,
    module: c.module,
    is_system: c.isSystem,
    active: c.active,
    sort_order: c.sortOrder,
    created_at: now,
    updated_at: now,
  }))
  const catUp = await dbUpsert<any[]>('dropdown_categories', catRows, 'id')
  if (catUp.error) return { catalog: null, error: catUp.error }

  const optRows = defaults.options.map((o) => ({
    id: o.id,
    category_key: o.categoryKey,
    value: o.value,
    label: o.label,
    sort_order: o.sortOrder,
    active: o.active,
    created_at: now,
    updated_at: now,
  }))
  const optUp = await dbUpsert<any[]>('dropdown_options', optRows, 'id')
  if (optUp.error) return { catalog: null, error: optUp.error }

  return { catalog: { ...defaults, storageMode: 'relational' }, error: null }
}

async function loadFromRelational(): Promise<{ catalog: DropdownCatalog | null; missing: boolean; error: string | null }> {
  const [catRes, optRes] = await Promise.all([
    dbSelect<any[]>('dropdown_categories', { order: 'sort_order.asc,label.asc', limit: 500 }),
    dbSelect<any[]>('dropdown_options', { order: 'sort_order.asc,label.asc', limit: 5000 }),
  ])
  if (isMissingTable(catRes.error) || isMissingTable(optRes.error)) {
    return { catalog: null, missing: true, error: null }
  }
  if (catRes.error || optRes.error) {
    return { catalog: null, missing: false, error: catRes.error || optRes.error }
  }

  const categories: DropdownCategory[] = (catRes.data || []).map((r) => ({
    id: String(r.id),
    key: String(r.key),
    label: String(r.label),
    description: String(r.description || ''),
    module: String(r.module || 'General'),
    isSystem: Boolean(r.is_system),
    active: r.active !== false,
    sortOrder: Number(r.sort_order) || 0,
  }))
  const options: DropdownOption[] = (optRes.data || []).map((r) => ({
    id: String(r.id),
    categoryKey: String(r.category_key),
    value: String(r.value),
    label: String(r.label),
    sortOrder: Number(r.sort_order) || 0,
    active: r.active !== false,
  }))

  // If relational tables exist but are empty, seed built-in defaults directly into Supabase
  // so Edit/Delete/Toggle/Add operate on real database rows instead of fake in-memory defaults.
  if (categories.length === 0) {
    const seeded = await ensureRelationalSeeded()
    if (seeded.error) {
      return { catalog: null, missing: false, error: seeded.error }
    }
    return { catalog: seeded.catalog, missing: false, error: null }
  }
  return { catalog: { categories, options, storageMode: 'relational' }, missing: false, error: null }
}

async function loadFromSettingsFallback(): Promise<DropdownCatalog> {
  const res = await dbSelect<any[]>('app_settings', { query: 'id=eq.default', limit: 1 })
  const saved = !res.error && res.data?.[0]?.sla?.__dropdowns
  if (saved && Array.isArray(saved.categories) && Array.isArray(saved.options)) {
    return {
      categories: saved.categories,
      options: saved.options,
      storageMode: 'settings-fallback',
    }
  }
  return buildDefaultCatalog()
}

async function saveToSettingsFallback(catalog: DropdownCatalog): Promise<{ error: string | null; status: number }> {
  const res = await dbSelect<any[]>('app_settings', { query: 'id=eq.default', limit: 1 })
  if (res.error) return { error: res.error, status: res.status || 503 }
  const row = res.data?.[0] || { id: 'default', sla: {} }
  const nextSla = {
    ...(row.sla && typeof row.sla === 'object' ? row.sla : {}),
    __dropdowns: { categories: catalog.categories, options: catalog.options },
  }
  const up = await dbUpdate('app_settings', 'id=eq.default', {
    sla: nextSla,
    updated_at: new Date().toISOString(),
  })
  if (up.error) return { error: up.error, status: up.status || 500 }
  return { error: null, status: 200 }
}

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const rel = await loadFromRelational()
  if (rel.error) {
    return NextResponse.json({ error: rel.error }, { status: 503 })
  }
  if (!rel.missing && rel.catalog) {
    return NextResponse.json({ ...rel.catalog, syncedAt: new Date().toISOString() })
  }

  const fb = await loadFromSettingsFallback()
  return NextResponse.json({
    ...fb,
    migrationRecommended: true,
    syncedAt: new Date().toISOString(),
  })
}

export async function POST(req: Request) {
  const copy = req.clone()
  const res = await change(req)
  if (res.ok) {
    const [body, user] = await Promise.all([copy.json().catch(() => ({})), getAuthenticatedUser(copy)])
    const what = [body?.categoryKey || body?.key, body?.label || body?.value || body?.id].filter(Boolean).join(' / ')
    if (user) await writeLog(user, [{ entity: 'Settings', entityId: 'dropdowns', action: `Dropdown: ${String(body?.action).replace(/_/g, ' ')}${what ? ` (${what})` : ''}` }])
  }
  return res
}

async function change(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!canWriteSettings(user)) {
    return NextResponse.json({ error: 'Permission denied: only authorized admins can manage dropdowns.' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  const action = String(body?.action || '')
  const now = new Date().toISOString()

  const rel = await loadFromRelational()
  if (rel.error) {
    return NextResponse.json({ error: rel.error }, { status: 503 })
  }
  const useRelational = !rel.missing
  const catalog: DropdownCatalog = useRelational && rel.catalog ? rel.catalog : await loadFromSettingsFallback()

  // ---------------- CATEGORY CRUD ----------------
  if (action === 'create_category') {
    const label = String(body?.label || '').trim()
    const rawKey = String(body?.key || label).trim()
    const key = slugifyCategoryKey(rawKey)
    const module = String(body?.module || 'General').trim() || 'General'
    const description = String(body?.description || '').trim()

    if (!label || !key) return NextResponse.json({ error: 'Category label and unique key are required.' }, { status: 400 })
    if (catalog.categories.some((c) => c.key === key)) {
      return NextResponse.json({ error: `Category key "${key}" already exists.` }, { status: 409 })
    }

    const cat: DropdownCategory = {
      id: `DCAT-${key}`,
      key,
      label,
      description,
      module,
      isSystem: false,
      active: true,
      sortOrder: catalog.categories.length + 1,
    }

    if (useRelational) {
      const ins = await dbInsert('dropdown_categories', {
        id: cat.id,
        key: cat.key,
        label: cat.label,
        description: cat.description,
        module: cat.module,
        is_system: false,
        active: true,
        sort_order: cat.sortOrder,
        created_at: now,
        updated_at: now,
      })
      if (ins.error) return NextResponse.json({ error: ins.error }, { status: ins.status || 500 })
    } else {
      const sv = await saveToSettingsFallback({ ...catalog, categories: [...catalog.categories, cat] })
      if (sv.error) return NextResponse.json({ error: sv.error }, { status: sv.status })
    }
    return NextResponse.json({ success: true, category: cat }, { status: 201 })
  }

  if (action === 'update_category') {
    const key = String(body?.key || '').trim()
    const existing = catalog.categories.find((c) => c.key === key)
    if (!existing) return NextResponse.json({ error: 'Category not found.' }, { status: 404 })
    const label = String(body?.label ?? existing.label).trim()
    const module = String(body?.module ?? existing.module).trim() || 'General'
    const description = String(body?.description ?? existing.description).trim()
    const active = body?.active !== undefined ? Boolean(body.active) : existing.active
    if (!label) return NextResponse.json({ error: 'Category label cannot be empty.' }, { status: 400 })

    const updated: DropdownCategory = { ...existing, label, module, description, active }
    if (useRelational) {
      const up = await dbUpdate<any[]>('dropdown_categories', `key=eq.${encodeURIComponent(key)}`, {
        label,
        module,
        description,
        active,
        updated_at: now,
      })
      if (up.error) return NextResponse.json({ error: up.error }, { status: up.status || 500 })
      if (!Array.isArray(up.data) || up.data.length === 0) {
        return NextResponse.json({ error: 'Category could not be updated in database (0 rows matched).' }, { status: 404 })
      }
    } else {
      const nextCats = catalog.categories.map((c) => (c.key === key ? updated : c))
      const sv = await saveToSettingsFallback({ ...catalog, categories: nextCats })
      if (sv.error) return NextResponse.json({ error: sv.error }, { status: sv.status })
    }
    return NextResponse.json({ success: true, category: updated })
  }

  if (action === 'delete_category') {
    const key = String(body?.key || '').trim()
    const existing = catalog.categories.find((c) => c.key === key)
    if (!existing) return NextResponse.json({ error: 'Category not found.' }, { status: 404 })
    if (existing.isSystem) {
      return NextResponse.json({ error: 'System categories cannot be deleted. You can edit or deactivate their options instead.' }, { status: 400 })
    }
    if (useRelational) {
      const del = await dbDelete<any[]>('dropdown_categories', `key=eq.${encodeURIComponent(key)}`)
      if (del.error) return NextResponse.json({ error: del.error }, { status: del.status || 500 })
      if (!Array.isArray(del.data) || del.data.length === 0) {
        return NextResponse.json({ error: 'Category could not be deleted from database (0 rows matched).' }, { status: 404 })
      }
    } else {
      const sv = await saveToSettingsFallback({
        ...catalog,
        categories: catalog.categories.filter((c) => c.key !== key),
        options: catalog.options.filter((o) => o.categoryKey !== key),
      })
      if (sv.error) return NextResponse.json({ error: sv.error }, { status: sv.status })
    }
    return NextResponse.json({ success: true })
  }

  // ---------------- OPTION CRUD ----------------
  if (action === 'create_option') {
    const categoryKey = String(body?.categoryKey || '').trim()
    const value = String(body?.value || '').trim()
    const label = String(body?.label || value).trim()
    const active = body?.active !== false

    if (!categoryKey || !value) {
      return NextResponse.json({ error: 'Category and option value are required.' }, { status: 400 })
    }
    if (!catalog.categories.some((c) => c.key === categoryKey)) {
      return NextResponse.json({ error: 'Dropdown category does not exist.' }, { status: 404 })
    }
    const dup = catalog.options.find(
      (o) => o.categoryKey === categoryKey && o.value.trim().toLowerCase() === value.toLowerCase()
    )
    if (dup) {
      return NextResponse.json({ error: `Duplicate option: "${value}" already exists in this category.` }, { status: 409 })
    }

    const siblings = catalog.options.filter((o) => o.categoryKey === categoryKey)
    const maxOrder = siblings.reduce((m, o) => Math.max(m, o.sortOrder), 0)
    const opt: DropdownOption = {
      id: `DOPT-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      categoryKey,
      value,
      label,
      sortOrder: maxOrder + 1,
      active,
    }

    if (useRelational) {
      const ins = await dbInsert('dropdown_options', {
        id: opt.id,
        category_key: opt.categoryKey,
        value: opt.value,
        label: opt.label,
        sort_order: opt.sortOrder,
        active: opt.active,
        created_at: now,
        updated_at: now,
      })
      if (ins.error) return NextResponse.json({ error: ins.error }, { status: ins.status || 500 })
    } else {
      const sv = await saveToSettingsFallback({ ...catalog, options: [...catalog.options, opt] })
      if (sv.error) return NextResponse.json({ error: sv.error }, { status: sv.status })
    }
    return NextResponse.json({ success: true, option: opt }, { status: 201 })
  }

  if (action === 'update_option') {
    const id = String(body?.id || '').trim()
    const existing = catalog.options.find((o) => o.id === id)
    if (!existing) return NextResponse.json({ error: 'Option not found.' }, { status: 404 })

    const value = String(body?.value ?? existing.value).trim()
    const label = String(body?.label ?? existing.label).trim() || value
    const active = body?.active !== undefined ? Boolean(body.active) : existing.active
    if (!value) return NextResponse.json({ error: 'Option value cannot be empty.' }, { status: 400 })

    const dup = catalog.options.find(
      (o) => o.id !== id && o.categoryKey === existing.categoryKey && o.value.trim().toLowerCase() === value.toLowerCase()
    )
    if (dup) {
      return NextResponse.json({ error: `Duplicate option: "${value}" already exists in this category.` }, { status: 409 })
    }

    const updated: DropdownOption = { ...existing, value, label, active }
    if (useRelational) {
      const up = await dbUpdate<any[]>('dropdown_options', `id=eq.${encodeURIComponent(id)}`, {
        value,
        label,
        active,
        updated_at: now,
      })
      if (up.error) return NextResponse.json({ error: up.error }, { status: up.status || 500 })
      if (!Array.isArray(up.data) || up.data.length === 0) {
        return NextResponse.json({ error: 'Option could not be updated in database (0 rows matched).' }, { status: 404 })
      }
    } else {
      const nextOpts = catalog.options.map((o) => (o.id === id ? updated : o))
      const sv = await saveToSettingsFallback({ ...catalog, options: nextOpts })
      if (sv.error) return NextResponse.json({ error: sv.error }, { status: sv.status })
    }
    return NextResponse.json({ success: true, option: updated })
  }

  if (action === 'delete_option') {
    const id = String(body?.id || '').trim()
    const existing = catalog.options.find((o) => o.id === id)
    if (!existing) return NextResponse.json({ error: 'Option not found.' }, { status: 404 })

    if (useRelational) {
      const del = await dbDelete<any[]>('dropdown_options', `id=eq.${encodeURIComponent(id)}`)
      if (del.error) return NextResponse.json({ error: del.error }, { status: del.status || 500 })
      if (!Array.isArray(del.data) || del.data.length === 0) {
        return NextResponse.json({ error: 'Option could not be deleted from database (0 rows matched).' }, { status: 404 })
      }
    } else {
      const sv = await saveToSettingsFallback({
        ...catalog,
        options: catalog.options.filter((o) => o.id !== id),
      })
      if (sv.error) return NextResponse.json({ error: sv.error }, { status: sv.status })
    }
    return NextResponse.json({ success: true })
  }

  if (action === 'reorder_options') {
    const categoryKey = String(body?.categoryKey || '').trim()
    const orderedIds: string[] = Array.isArray(body?.orderedIds) ? body.orderedIds.map(String) : []
    if (!categoryKey || orderedIds.length === 0) {
      return NextResponse.json({ error: 'categoryKey and orderedIds are required.' }, { status: 400 })
    }

    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx + 1]))
    if (useRelational) {
      const rows = catalog.options
        .filter((o) => o.categoryKey === categoryKey && orderMap.has(o.id))
        .map((o) => ({
          id: o.id,
          category_key: o.categoryKey,
          value: o.value,
          label: o.label,
          active: o.active,
          sort_order: orderMap.get(o.id)!,
          updated_at: now,
        }))
      const up = await dbUpsert('dropdown_options', rows, 'id')
      if (up.error) return NextResponse.json({ error: up.error }, { status: up.status || 500 })
    } else {
      const nextOpts = catalog.options.map((o) =>
        o.categoryKey === categoryKey && orderMap.has(o.id) ? { ...o, sortOrder: orderMap.get(o.id)! } : o
      )
      const sv = await saveToSettingsFallback({ ...catalog, options: nextOpts })
      if (sv.error) return NextResponse.json({ error: sv.error }, { status: sv.status })
    }
    return NextResponse.json({ success: true })
  }

  return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 })
}
