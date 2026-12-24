'use client'

import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import {
  Chip,
  EmptyBlock,
  Modal,
  NoteBanner,
  TextField,
  CheckField,
  toast,
} from '../ui'
import { dropdownAction, refreshDropdowns, useDropdownCatalog } from '@/lib/dropdowns'
import { slugifyCategoryKey, type DropdownCategory, type DropdownOption } from '@/lib/dropdown-defaults'

export function DropdownManagementTab() {
  const { catalog, loading, error, migrationRecommended } = useDropdownCatalog()
  const [catSearch, setCatSearch] = useState('')
  const [selectedKey, setSelectedKey] = useState<string>('executing_entity')
  const [optSearch, setOptSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')

  const [busy, setBusy] = useState(false)
  const [dragId, setDragId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)

  // Modals
  const [catModal, setCatModal] = useState<{ mode: 'new' | 'edit'; key: string; label: string; module: string; description: string } | null>(null)
  const [optModal, setOptModal] = useState<{ mode: 'new' | 'edit'; id?: string; value: string; label: string; active: boolean } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'option' | 'category'; id: string; label: string } | null>(null)

  const filteredCategories = useMemo(() => {
    const t = catSearch.trim().toLowerCase()
    return [...catalog.categories]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label))
      .filter((c) => !t || [c.label, c.key, c.module].some((x) => x.toLowerCase().includes(t)))
  }, [catalog.categories, catSearch])

  const activeCategory = useMemo(
    () => catalog.categories.find((c) => c.key === selectedKey) || filteredCategories[0] || null,
    [catalog.categories, selectedKey, filteredCategories]
  )

  const categoryOptions = useMemo(() => {
    if (!activeCategory) return []
    const t = optSearch.trim().toLowerCase()
    return catalog.options
      .filter((o) => o.categoryKey === activeCategory.key)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label))
      .filter((o) => {
        if (statusFilter === 'active' && !o.active) return false
        if (statusFilter === 'inactive' && o.active) return false
        if (t && !o.label.toLowerCase().includes(t) && !o.value.toLowerCase().includes(t)) return false
        return true
      })
  }, [catalog.options, activeCategory, optSearch, statusFilter])

  const allOptionsForActive = useMemo(
    () =>
      activeCategory
        ? catalog.options
            .filter((o) => o.categoryKey === activeCategory.key)
            .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label))
        : [],
    [catalog.options, activeCategory]
  )

  const handleSaveCategory = async () => {
    if (!catModal) return
    const label = catModal.label.trim()
    const key = catModal.mode === 'new' ? slugifyCategoryKey(catModal.key || label) : catModal.key
    if (!label || !key) return toast('Category label and key are required.', 'error')

    setBusy(true)
    const res = await dropdownAction({
      action: catModal.mode === 'new' ? 'create_category' : 'update_category',
      key,
      label,
      module: catModal.module.trim() || 'General',
      description: catModal.description.trim(),
    })
    setBusy(false)
    if (!res.ok) return toast(res.error || 'Failed to save category.', 'error')
    toast(catModal.mode === 'new' ? `Category "${label}" created!` : `Category "${label}" updated!`, 'success')
    setSelectedKey(key)
    setCatModal(null)
  }

  const handleSaveOption = async () => {
    if (!optModal || !activeCategory) return
    const value = optModal.value.trim()
    const label = optModal.label.trim() || value
    if (!value) return toast('Option value is required.', 'error')

    setBusy(true)
    const res = await dropdownAction(
      optModal.mode === 'new'
        ? { action: 'create_option', categoryKey: activeCategory.key, value, label, active: optModal.active }
        : { action: 'update_option', id: optModal.id, value, label, active: optModal.active }
    )
    setBusy(false)
    if (!res.ok) return toast(res.error || 'Failed to save option.', 'error')
    toast(optModal.mode === 'new' ? `Added "${label}"` : `Updated "${label}"`, 'success')
    setOptModal(null)
  }

  const handleToggleOption = async (opt: DropdownOption) => {
    setBusy(true)
    const res = await dropdownAction({ action: 'update_option', id: opt.id, active: !opt.active })
    setBusy(false)
    if (!res.ok) return toast(res.error || 'Failed to update status.', 'error')
    toast(`"${opt.label}" marked ${!opt.active ? 'Active' : 'Inactive'}`, 'success')
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setBusy(true)
    const res = await dropdownAction(
      deleteTarget.kind === 'option'
        ? { action: 'delete_option', id: deleteTarget.id }
        : { action: 'delete_category', key: deleteTarget.id }
    )
    setBusy(false)
    if (!res.ok) return toast(res.error || 'Delete failed.', 'error')
    toast(`Deleted "${deleteTarget.label}"`, 'info')
    if (deleteTarget.kind === 'category' && selectedKey === deleteTarget.id) {
      setSelectedKey(catalog.categories[0]?.key || '')
    }
    setDeleteTarget(null)
  }

  const handleDropReorder = async (targetId: string) => {
    if (!activeCategory || !dragId || dragId === targetId) {
      setDragId(null)
      setDragOverId(null)
      return
    }
    const list = [...allOptionsForActive]
    const fromIdx = list.findIndex((o) => o.id === dragId)
    const toIdx = list.findIndex((o) => o.id === targetId)
    if (fromIdx === -1 || toIdx === -1) return
    const [moved] = list.splice(fromIdx, 1)
    list.splice(toIdx, 0, moved)

    setDragId(null)
    setDragOverId(null)
    setBusy(true)
    const res = await dropdownAction({
      action: 'reorder_options',
      categoryKey: activeCategory.key,
      orderedIds: list.map((o) => o.id),
    })
    setBusy(false)
    if (!res.ok) return toast(res.error || 'Could not reorder options.', 'error')
    toast('Option sequence updated!', 'success')
  }

  return (
    <div className="stack">
      {migrationRecommended && (
        <NoteBanner>
          Using live <strong>app_settings</strong> storage fallback. Run{' '}
          <code>supabase/migrations/20261223_dropdown_management.sql</code> in Supabase SQL Editor anytime to switch to dedicated relational tables (<code>dropdown_categories</code> &amp; <code>dropdown_options</code>).
        </NoteBanner>
      )}

      {error && (
        <div className="gate-box bad" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span>
            <AlertTriangle className="w-4 h-4 inline mr-1" /> {error}
          </span>
          <button type="button" className="outline-btn btn-sm" onClick={() => void refreshDropdowns(true)}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      <div className="ddm-layout">
        {/* Left Pane: Categories */}
        <aside className="card ddm-sidebar">
          <div className="ddm-pane-head">
            <div>
              <strong>Categories ({catalog.categories.length})</strong>
              <small>Select a dropdown to manage</small>
            </div>
            <button
              type="button"
              className="primary-btn btn-sm"
              onClick={() => setCatModal({ mode: 'new', key: '', label: '', module: 'General', description: '' })}
            >
              <Plus className="w-3.5 h-3.5" /> New
            </button>
          </div>

          <div className="ddm-search">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Search category, key, module…"
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
            />
          </div>

          <div className="ddm-cat-list">
            {loading && catalog.categories.length === 0 ? (
              <div className="ddm-empty">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-teal-600" />
                Loading categories…
              </div>
            ) : filteredCategories.length === 0 ? (
              <div className="ddm-empty">No categories match.</div>
            ) : (
              filteredCategories.map((c) => {
                const count = catalog.options.filter((o) => o.categoryKey === c.key && o.active).length
                const total = catalog.options.filter((o) => o.categoryKey === c.key).length
                const active = activeCategory?.key === c.key
                return (
                  <button
                    key={c.key}
                    type="button"
                    className={`ddm-cat-item ${active ? 'active' : ''}`}
                    onClick={() => setSelectedKey(c.key)}
                  >
                    <div className="ddm-cat-top">
                      <strong>{c.label}</strong>
                      <span className="ddm-cat-count">{count}/{total}</span>
                    </div>
                    <div className="ddm-cat-meta">
                      <span>{c.module}</span>
                      <code>{c.key}</code>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Options for Selected Category */}
        <section className="card ddm-main">
          {!activeCategory ? (
            <EmptyBlock title="Select a dropdown category" text="Choose any category on the left to add, edit, reorder, or toggle options." />
          ) : (
            <>
              <div className="ddm-main-head">
                <div>
                  <div className="row" style={{ gap: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 15, color: '#13323c' }}>{activeCategory.label}</h3>
                    <Chip tone={activeCategory.isSystem ? 'info' : 'good'}>
                      {activeCategory.isSystem ? 'System' : 'Custom'}
                    </Chip>
                    <code className="ddm-key-pill">{activeCategory.key}</code>
                  </div>
                  <p className="muted" style={{ fontSize: 11, margin: '4px 0 0' }}>
                    {activeCategory.description || `Module: ${activeCategory.module}`} · Drag rows using the handle to reorder dropdown sequence.
                  </p>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="outline-btn btn-sm"
                    onClick={() =>
                      setCatModal({
                        mode: 'edit',
                        key: activeCategory.key,
                        label: activeCategory.label,
                        module: activeCategory.module,
                        description: activeCategory.description,
                      })
                    }
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit Category
                  </button>
                  {!activeCategory.isSystem && (
                    <button
                      type="button"
                      className="danger-btn btn-sm"
                      onClick={() =>
                        setDeleteTarget({ kind: 'category', id: activeCategory.key, label: activeCategory.label })
                      }
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  )}
                  <button
                    type="button"
                    className="primary-btn btn-sm"
                    onClick={() => setOptModal({ mode: 'new', value: '', label: '', active: true })}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Option
                  </button>
                </div>
              </div>

              <div className="toolbar-row">
                <div className="search-box table-search grow">
                  <Search className="w-4 h-4 text-slate-400" />
                  <input
                    placeholder="Search options by label or value…"
                    value={optSearch}
                    onChange={(e) => setOptSearch(e.target.value)}
                  />
                </div>
                <div className="row">
                  <select
                    className="filter-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                    aria-label="Filter options by status"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active Only</option>
                    <option value="inactive">Inactive Only</option>
                  </select>
                  <button
                    type="button"
                    className="outline-btn btn-sm"
                    onClick={() => void refreshDropdowns(true)}
                    disabled={loading || busy}
                    title="Reload from database"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {categoryOptions.length === 0 ? (
                <EmptyBlock
                  title="No options found"
                  text={optSearch || statusFilter !== 'all' ? 'Try clearing search or status filters.' : 'Click "Add Option" to add your first dropdown value.'}
                />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th style={{ width: 38 }}>Order</th>
                        <th>Display Label</th>
                        <th>Stored Value</th>
                        <th>Status</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categoryOptions.map((opt, idx) => (
                        <tr
                          key={opt.id}
                          draggable={!optSearch && statusFilter === 'all'}
                          onDragStart={() => setDragId(opt.id)}
                          onDragOver={(e) => {
                            e.preventDefault()
                            setDragOverId(opt.id)
                          }}
                          onDragLeave={() => setDragOverId(null)}
                          onDrop={(e) => {
                            e.preventDefault()
                            void handleDropReorder(opt.id)
                          }}
                          onDragEnd={() => {
                            setDragId(null)
                            setDragOverId(null)
                          }}
                          className={`ddm-opt-row ${dragOverId === opt.id ? 'drag-over' : ''}`}
                        >
                          <td>
                            <span
                              className="ddm-drag-handle"
                              title={!optSearch && statusFilter === 'all' ? 'Drag to reorder' : 'Clear filters to reorder'}
                            >
                              <GripVertical className="w-4 h-4" />
                              <small>{idx + 1}</small>
                            </span>
                          </td>
                          <td>
                            <strong style={{ color: '#13323c', fontSize: 12 }}>{opt.label}</strong>
                          </td>
                          <td>
                            <code className="ddm-key-pill">{opt.value}</code>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="ddm-status-toggle"
                              disabled={busy}
                              onClick={() => void handleToggleOption(opt)}
                              title="Click to toggle Active / Inactive"
                            >
                              <Chip tone={opt.active ? 'good' : undefined}>
                                {opt.active ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3" /> Active
                                  </>
                                ) : (
                                  'Inactive'
                                )}
                              </Chip>
                            </button>
                          </td>
                          <td className="text-right">
                            <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="action-icon-btn"
                                title="Edit option"
                                onClick={() =>
                                  setOptModal({
                                    mode: 'edit',
                                    id: opt.id,
                                    value: opt.value,
                                    label: opt.label,
                                    active: opt.active,
                                  })
                                }
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                className="action-icon-btn danger"
                                title="Delete option"
                                onClick={() => setDeleteTarget({ kind: 'option', id: opt.id, label: opt.label })}
                              >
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
            </>
          )}
        </section>
      </div>

      {/* Category Modal */}
      {catModal && (
        <Modal
          size="narrow"
          title={catModal.mode === 'new' ? 'Create Dropdown Category' : `Edit Category: ${catModal.label}`}
          onClose={() => setCatModal(null)}
          onSubmit={() => void handleSaveCategory()}
          footer={
            <>
              <button type="button" className="secondary-btn" onClick={() => setCatModal(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={busy}>
                {busy ? 'Saving…' : 'Save Category'}
              </button>
            </>
          }
        >
          <div className="form-grid">
            <TextField
              label="Category Name"
              required
              span2
              value={catModal.label}
              onChange={(v) =>
                setCatModal((m) =>
                  m ? { ...m, label: v, key: m.mode === 'new' ? slugifyCategoryKey(v) : m.key } : null
                )
              }
              placeholder="e.g. Department, Designation, Priority"
            />
            <TextField
              label="Unique Key"
              required
              span2
              disabled={catModal.mode === 'edit'}
              value={catModal.key}
              onChange={(v) => setCatModal((m) => (m ? { ...m, key: slugifyCategoryKey(v) } : null))}
              hint={catModal.mode === 'edit' ? 'Key cannot be changed after creation' : 'Used in forms via <DynamicSelect category="key" />'}
            />
            <TextField
              label="Module"
              value={catModal.module}
              onChange={(v) => setCatModal((m) => (m ? { ...m, module: v } : null))}
              placeholder="e.g. Contracts, Survey, HR"
            />
            <TextField
              label="Description"
              value={catModal.description}
              onChange={(v) => setCatModal((m) => (m ? { ...m, description: v } : null))}
              placeholder="Short description"
            />
          </div>
        </Modal>
      )}

      {/* Option Modal */}
      {optModal && activeCategory && (
        <Modal
          size="narrow"
          eyebrow={activeCategory.label}
          title={optModal.mode === 'new' ? 'Add Dropdown Option' : `Edit Option: ${optModal.label}`}
          onClose={() => setOptModal(null)}
          onSubmit={() => void handleSaveOption()}
          footer={
            <>
              <button type="button" className="secondary-btn" onClick={() => setOptModal(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={busy}>
                {busy ? 'Saving…' : 'Save Option'}
              </button>
            </>
          }
        >
          <div className="form-grid">
            <TextField
              label="Display Label"
              required
              span2
              value={optModal.label}
              onChange={(v) =>
                setOptModal((m) =>
                  m ? { ...m, label: v, value: m.mode === 'new' && !m.value ? v : m.value } : null
                )
              }
              placeholder="e.g. Rooftop Elevated GI"
            />
            <TextField
              label="Stored Value"
              required
              span2
              value={optModal.value}
              onChange={(v) => setOptModal((m) => (m ? { ...m, value: v } : null))}
              hint="Must be unique inside this category. Saved into database records."
            />
            <CheckField
              label="Active (visible inside forms)"
              checked={optModal.active}
              onChange={(c) => setOptModal((m) => (m ? { ...m, active: c } : null))}
            />
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <Modal
          size="narrow"
          title={`Delete ${deleteTarget.kind === 'category' ? 'Category' : 'Option'}?`}
          onClose={() => setDeleteTarget(null)}
          footer={
            <>
              <button type="button" className="secondary-btn" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="danger-btn"
                disabled={busy}
                onClick={() => void handleConfirmDelete()}
              >
                <Trash2 className="w-3.5 h-3.5" /> {busy ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: 13, color: '#334155', margin: 0 }}>
            Are you sure you want to permanently delete <strong>“{deleteTarget.label}”</strong>?
            {deleteTarget.kind === 'category'
              ? ' All options inside this category will also be deleted.'
              : ' Existing records that already store this value will keep it unchanged.'}
          </p>
        </Modal>
      )}
    </div>
  )
}
