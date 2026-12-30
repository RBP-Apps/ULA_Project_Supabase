'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  Save,
  Search,
  Users,
  UserPlus,
  Edit2,
  Trash2,
  CheckSquare,
  Square,
  ShieldCheck,
  Layers,
  ChevronDown,
  ChevronRight,
  Lock,
  Phone,
  Building,
  Mail,
  CheckCircle2,
  UserCheck,
} from 'lucide-react'
import {
  PageHeader,
  Modal,
  SelectField,
  CheckField,
  TextField,
  EmptyBlock,
  NoteBanner,
  Chip,
  MiniStat,
  usePaged,
  Pager,
  toast,
  confirmAction,
  FormSection,
} from '../ui'
import { fetchAppUsers, saveAppUser, deleteAppUser } from '@/lib/supabase/repository'
import { useIps, useIpMap, useWarehouses } from '@/lib/ula/data'
import { useCollection, subscribe, syncWithSupabase } from '@/lib/ula/storage'
import type { RoleAssignment, UlaRole } from '@/lib/ula/types'
import { ULA_ROLES } from './roles'
import { navItems, navGroups } from '@/lib/nav-config'
import { useAuth } from '@/lib/auth-context'
import {
  isAdminTitle,
  PAGE_TABS,
  ROLE_PAGES,
  effectivePages,
  countPermittedPages,
  getPagePermissionSummary,
  normalizeAllowedPages,
  tabKey,
} from '@/lib/permissions'

interface UserRow {
  id: string
  email: string
  name: string
  appRole: string
  entity: string
  mobile?: string
  active?: boolean
  allowedPages?: string[]
  source: 'Database'
}

interface UserModalState {
  isNew: boolean
  id: string
  name: string
  email: string
  password?: string
  mobile?: string
  entity: string
  appRole: string
  ulaRole: UlaRole | ''
  ipId?: string
  warehouseId?: string
  active: boolean
  allowedPages: string[]
}

const ALL_PAGES = navItems.map((n) => n.path)
const isAdminRole = (role: string) => role === 'Director / Management' || role === 'Project Head'
/** Everything the role may open; a user can be given less, never more. */
const roleCap = (role: string) => (isAdminRole(role) ? ALL_PAGES : ROLE_PAGES[role] || ['/dashboard'])
const MIN_PASSWORD = 10

export function UsersRolesView() {
  const roles = useCollection<RoleAssignment>('roles')
  const ips = useIps()
  const ipMap = useIpMap()
  const godowns = useWarehouses()
  /** Pages the user really gets: the saved list limited by the role. */
  const pagesOf = (u: UserRow) => {
    const r = roleMap.get(u.email)
    if (isAdminRole(r?.role || '') || isAdminTitle(u.appRole)) return ALL_PAGES
    return effectivePages(r?.role, r?.allowedPages?.length ? r.allowedPages : u.allowedPages)
  }
  const { user: currentUser } = useAuth()

  const [dbUsers, setDbUsers] = useState<UserRow[]>([])
  const [usersError, setUsersError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [modalUser, setModalUser] = useState<UserModalState | null>(null)
  const [expandedPages, setExpandedPages] = useState<Record<string, boolean>>({})
  const [isSaving, setIsSaving] = useState(false)

  const loadUsers = async () => {
    try {
      const list = await fetchAppUsers()
      setUsersError(null)
      if (list && list.length > 0) {
        setDbUsers(
          list.map((u) => ({
            id: u.id || u.email,
            email: u.email.toLowerCase(),
            name: u.name,
            appRole: u.role || 'User',
            entity: u.entity || 'CSPDCL ULA',
            mobile: u.mobile || '',
            active: u.active ?? true,
            allowedPages: u.allowedPages,
            source: 'Database' as const,
          }))
        )
      } else {
        setDbUsers([])
      }
    } catch (e: any) {
      setDbUsers([])
      setUsersError(e?.message || 'Unable to load users from server.')
    }
  }

  useEffect(() => {
    loadUsers()
    return subscribe(() => {
      loadUsers()
    })
  }, [])

  const users = useMemo(() => {
    const seen = new Set<string>()
    return dbUsers.filter((u) => (seen.has(u.email) ? false : (seen.add(u.email), true)))
  }, [dbUsers])

  const roleMap = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles])

  const filtered = users.filter((u) => {
    const t = q.toLowerCase()
    const r = roleMap.get(u.email)
    return (
      (!t || [u.name, u.email, u.entity, u.appRole].some((x) => x?.toLowerCase().includes(t))) &&
      (!roleFilter || (roleFilter === '__none' ? !r : r?.role === roleFilter))
    )
  })

  const paged = usePaged(filtered, 25)

  const assignedCount = users.filter((u) => roleMap.get(u.email)?.active).length
  const fullAccessCount = users.filter((u) => {
    const info = countPermittedPages(pagesOf(u), navItems.map((n) => n.path))
    return info.pages >= navItems.length && !info.hasPartial
  }).length

  // Open modal to add a brand new user
  const openNewUser = () => {
    const defaultRole: UlaRole = 'Survey team / IP surveyor'
    setModalUser({
      isNew: true,
      id: `USR-${Date.now().toString().slice(-4)}`,
      name: '',
      email: '',
      password: '',
      mobile: '',
      entity: 'CSPDCL ULA Project Cell',
      appRole: 'Project Engineer',
      ulaRole: defaultRole,
      ipId: '',
      active: true,
      allowedPages: roleCap(defaultRole),
    })
  }

  // Open modal to edit an existing user
  const openEditUser = (u: UserRow) => {
    const r = roleMap.get(u.email)
    const defaultPages = [...pagesOf(u)]

    setModalUser({
      isNew: false,
      id: u.id || u.email,
      name: u.name,
      email: u.email,
      password: '',
      mobile: u.mobile || '',
      entity: u.entity || '',
      appRole: u.appRole || '',
      ulaRole: (r?.role as UlaRole) || '',
      ipId: r?.ipId || '',
      warehouseId: r?.warehouseId || '',
      active: r ? r.active : (u.active ?? true),
      allowedPages: defaultPages,
    })
  }

  // Delete a user with confirmation
  const handleDeleteUser = async (u: UserRow) => {
    const isCurrent = currentUser?.email?.toLowerCase() === u.email.toLowerCase()
    const warning = isCurrent ? '\n\n⚠️ WARNING: This is your currently logged in account!' : ''

    if (
      !confirmAction(
        `Are you sure you want to delete user "${u.name}" (${u.email})?${warning}\n\nThis will permanently delete their database login and role assignment.`
      )
    ) {
      return
    }

    try {
      const res = await deleteAppUser(u.email)
      if (res.ok) {
        toast(`User ${u.name} deleted successfully`, 'info')
        await syncWithSupabase(true)
        await loadUsers()
      } else {
        toast(res.error || `Failed to delete user ${u.name} from database`, 'error')
      }
    } catch (err) {
      console.error('Error deleting user:', err)
      toast('Error occurred while deleting user', 'error')
    }
  }

  // Save changes (both Add New and Edit)
  const handleSaveUser = async () => {
    if (!modalUser || isSaving) return

    const name = modalUser.name.trim()
    const email = modalUser.email.trim().toLowerCase()

    if (!name) return toast('Full name is required', 'error')
    if (!email || !email.includes('@')) return toast('Valid email address is required', 'error')

    if ((modalUser.isNew || modalUser.password) && (modalUser.password || '').trim().length < MIN_PASSWORD) {
      return toast(`Password must be at least ${MIN_PASSWORD} characters long`, 'error')
    }

    if (!modalUser.ulaRole) {
      return toast('Please select a ULA execution role', 'error')
    }

    if (modalUser.ulaRole === 'IP (Installation Partner)' && !modalUser.ipId) {
      return toast('Select the installation partner this user belongs to', 'error')
    }

    if (modalUser.ulaRole === 'Godown Incharge' && !modalUser.warehouseId) {
      return toast('Select the godown this user belongs to', 'error')
    }

    // Normalize & ensure /dashboard is always permitted
    const finalAllowedPages =
      modalUser.allowedPages.length > 0
        ? normalizeAllowedPages(modalUser.allowedPages)
        : ['/dashboard']

    setIsSaving(true)
    try {
      // Save both app_users and role_assignments securely via backend /api/users
      const userDbRecord: Record<string, any> = {
        id: modalUser.id,
        name,
        email,
        role: modalUser.appRole.trim() || 'Project Engineer',
        entity: modalUser.entity.trim() || 'CSPDCL ULA',
        mobile: modalUser.mobile?.trim() || '',
        active: modalUser.active,
        ulaRole: modalUser.ulaRole as UlaRole,
        ipId: modalUser.ulaRole === 'IP (Installation Partner)' ? modalUser.ipId : undefined,
        warehouseId: modalUser.ulaRole === 'Godown Incharge' ? modalUser.warehouseId : undefined,
        allowedPages: finalAllowedPages,
      }
      if (modalUser.password?.trim()) {
        userDbRecord.password = modalUser.password.trim()
      }

      const saveRes = await saveAppUser(userDbRecord)
      if (!saveRes.ok) {
        toast(saveRes.error || 'Failed to save user account to database', 'error')
        setIsSaving(false)
        return
      }

      // Sync roles collection in memory from live database
      await syncWithSupabase(true)

      // Log activity
      

      toast(
        modalUser.isNew
          ? `User "${name}" created with page permissions!`
          : `User "${name}" updated successfully!`,
        'success'
      )

      setModalUser(null)
      await loadUsers()
    } catch (err) {
      console.error('Exception saving user:', err)
      toast('An unexpected error occurred while saving user.', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  // Page & Tab selection helpers (supports full page, individual tab, select-all tabs & tri-state parent)
  const toggleExpandPage = (path: string) => {
    setExpandedPages((prev) => ({ ...prev, [path]: !prev[path] }))
  }

  const handleTogglePage = (path: string) => {
    setModalUser((prev) => {
      if (!prev) return null
      const tabs = PAGE_TABS[path] || []
      const sum = getPagePermissionSummary(path, prev.allowedPages)
      // Remove page path and all individual tab keys for this page
      const cleaned = prev.allowedPages.filter((p) => p !== path && !p.startsWith(`${path}::`))
      // If currently 'all' -> turn completely off; otherwise ('none' or 'partial') -> grant full page
      const next = sum.state === 'all' ? cleaned : [...cleaned, path]
      // Auto-expand when granting a tabbed page so admin sees tabs clearly
      if (sum.state === 'none' && tabs.length > 0) {
        setExpandedPages((ep) => ({ ...ep, [path]: true }))
      }
      return { ...prev, allowedPages: next }
    })
  }

  const handleToggleTab = (path: string, tabLabel: string) => {
    setModalUser((prev) => {
      if (!prev) return null
      const tabs = PAGE_TABS[path] || []
      const hasFull = prev.allowedPages.includes(path)
      let next = prev.allowedPages.filter((p) => p !== path && !p.startsWith(`${path}::`))
      // Start from currently enabled tabs
      const currentTabs = new Set(
        hasFull ? tabs : tabs.filter((t) => prev.allowedPages.includes(tabKey(path, t)))
      )
      if (currentTabs.has(tabLabel)) currentTabs.delete(tabLabel)
      else currentTabs.add(tabLabel)

      if (currentTabs.size === tabs.length) {
        next.push(path)
      } else {
        currentTabs.forEach((t) => next.push(tabKey(path, t)))
      }
      return { ...prev, allowedPages: next }
    })
  }

  const handleSetAllTabs = (path: string, enable: boolean) => {
    setModalUser((prev) => {
      if (!prev) return null
      const cleaned = prev.allowedPages.filter((p) => p !== path && !p.startsWith(`${path}::`))
      return { ...prev, allowedPages: enable ? [...cleaned, path] : cleaned }
    })
  }

  const handleToggleGroup = (group: string, enable: boolean) => {
    setModalUser((prev) => {
      if (!prev) return null
      const groupPaths = navItems.filter((n) => n.group === group).map((n) => n.path)
      const cleaned = prev.allowedPages.filter(
        (p) => !groupPaths.some((gp) => p === gp || p.startsWith(`${gp}::`))
      )
      return { ...prev, allowedPages: enable ? [...cleaned, ...groupPaths] : cleaned }
    })
  }

  const handleSelectAllPages = () => {
    setModalUser((prev) => {
      if (!prev) return null
      return { ...prev, allowedPages: roleCap(prev.ulaRole) }
    })
  }

  const handleDeselectAllPages = () => {
    setModalUser((prev) => {
      if (!prev) return null
      return { ...prev, allowedPages: ['/dashboard'] }
    })
  }

  const handleApplyRolePreset = (role: string) => {
    const preset = roleCap(role)
    setModalUser((prev) => {
      if (!prev) return null
      return { ...prev, allowedPages: preset }
    })
  }

  const handleRoleChange = (role: UlaRole) => {
    setModalUser((prev) => {
      if (!prev) return null
      const next: UserModalState = {
        ...prev,
        ulaRole: role,
        ipId: role === 'IP (Installation Partner)' ? prev.ipId : undefined,
      }
      // Another role opens other pages, so the list starts again from what the role allows
      next.warehouseId = role === 'Godown Incharge' ? prev.warehouseId : undefined
      next.allowedPages = roleCap(role)
      return next
    })
  }

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="Administration"
        title="Users & Roles"
        description="Manage user credentials, map operational roles, and configure granular page access for every user."
        actions={
          <button type="button" className="primary-btn" onClick={openNewUser}>
            <UserPlus className="w-4 h-4" /> Add New User
          </button>
        }
      />

      <NoteBanner>
        All user accounts and role assignments are synchronized live with the Supabase PostgreSQL database. Permissions configured below dictate exactly which sidebar sections and pages each user can view.
      </NoteBanner>

      <div className="mini-stats" style={{ marginTop: 14 }}>
        <MiniStat label="Total Users" value={users.length} />
        <MiniStat label="Active Roles" value={assignedCount} tone="good" />
        <MiniStat label="Full Access Users" value={fullAccessCount} tone="good" />
        <MiniStat
          label="Without Role"
          value={users.length - users.filter((u) => roleMap.has(u.email)).length}
          tone={users.some((u) => !roleMap.has(u.email)) ? 'warn' : undefined}
          onClick={() => setRoleFilter('__none')}
          active={roleFilter === '__none'}
        />
      </div>

      <section className="card table-card">
        <div className="toolbar-row">
          <div className="search-box table-search grow">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              placeholder="Search name, email, department, designation…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select
            className="filter-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by Role"
          >
            <option value="">All roles</option>
            <option value="__none">No role assigned</option>
            {ULA_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {usersError ? (
          <EmptyBlock icon={Users} title="Unable to load users" text={usersError} />
        ) : users.length === 0 ? (
          <EmptyBlock icon={Users} title="No users found in database" />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Email</th>
                    <th>Mobile</th>
                    <th>Account Source</th>
                    <th>Designation</th>
                    <th>Entity</th>
                    <th>ULA Role</th>
                    <th>Partner / Godown</th>
                    <th>Page Access</th>
                    <th>Status</th>
                    <th className="text-right sticky-action-header">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.slice.map((u) => {
                    const r = roleMap.get(u.email)
                    const permInfo = countPermittedPages(pagesOf(u), navItems.map((n) => n.path))
                    const isFull = permInfo.pages >= navItems.length && !permInfo.hasPartial

                    return (
                      <tr key={u.email}>
                        <td data-label="Full Name"><strong>{u.name}</strong></td>
                        <td data-label="Email">{u.email}</td>
                        <td data-label="Mobile">{u.mobile || '—'}</td>
                        <td data-label="Account Source"><Chip tone="good">{u.source}</Chip></td>
                        <td data-label="Designation">{u.appRole || '—'}</td>
                        <td data-label="Entity">{u.entity || '—'}</td>
                        <td data-label="ULA Role">{r?.role ? <strong>{r.role}</strong> : <Chip tone="warn">Not assigned</Chip>}</td>
                        <td data-label="Partner / Godown">{r?.ipId ? ipMap.get(r.ipId)?.name || 'Unknown IP' : r?.warehouseId ? godowns.find((w) => w.id === r.warehouseId)?.name || 'Unknown godown' : '—'}</td>
                        <td data-label="Page Access">
                          {isFull ? (
                            <Chip tone="good">All {navItems.length} Pages</Chip>
                          ) : (
                            <Chip tone="info">
                              {permInfo.pages} of {navItems.length} Pages{permInfo.hasPartial ? ' (partial tabs)' : ''}
                            </Chip>
                          )}
                        </td>
                        <td data-label="Status">
                          {r ? (
                            r.active ? <Chip tone="good">Active</Chip> : <Chip>Inactive</Chip>
                          ) : u.active ? (
                            <Chip tone="good">Active</Chip>
                          ) : (
                            <Chip>Inactive</Chip>
                          )}
                        </td>
                        <td data-label="Actions" className="text-right sticky-action-cell">
                          <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                            <button
                              type="button"
                              className="outline-btn btn-sm"
                              title="Edit user & page permissions"
                              onClick={() => openEditUser(u)}
                            >
                              <Edit2 className="w-3.5 h-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              className="outline-btn btn-sm"
                              style={{ color: '#c2484d', borderColor: '#f8d2d4' }}
                              title="Delete user"
                              onClick={() => handleDeleteUser(u)}
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {filtered.length === 0 && <EmptyBlock title="No users match the search filter" />}
            </div>
            <Pager {...paged} />
          </>
        )}
      </section>

      {/* Add / Edit User Modal */}
      {modalUser && (
        <Modal
          size="wide"
          eyebrow={modalUser.isNew ? 'User Management' : modalUser.email}
          title={modalUser.isNew ? 'Add New User & Set Permissions' : `Edit User: ${modalUser.name}`}
          subtitle={
            modalUser.isNew
              ? 'Create database credentials, select ULA operational role, and grant access to specific pages.'
              : 'Modify profile, change role, or adjust which sidebar pages are visible to this user.'
          }
          onClose={() => setModalUser(null)}
          onSubmit={handleSaveUser}
          footer={
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
              <span className="muted" style={{ fontSize: 11 }}>
                {(() => {
                  const info = countPermittedPages(modalUser.allowedPages, navItems.map((n) => n.path))
                  return (
                    <>
                      <strong>{info.pages}</strong> of {navItems.length} pages permitted
                      {info.hasPartial ? ' (with tab-level rules)' : ''}
                    </>
                  )
                })()}
              </span>
              <div className="row">
                <button type="button" className="secondary-btn" onClick={() => setModalUser(null)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={isSaving}>
                  <Save className="w-4 h-4" /> {isSaving ? 'Saving…' : modalUser.isNew ? 'Create User' : 'Save Changes'}
                </button>
              </div>
            </div>
          }
        >
          {/* Section 1: User Account Details */}
          <FormSection title="User Profile & Login Credentials" icon={Users}>
            <div className="ula-grid-2">
              <TextField
                label="Full Name"
                required
                value={modalUser.name}
                onChange={(v) => setModalUser({ ...modalUser, name: v })}
                placeholder="e.g. Ramesh Kumar"
              />
              <TextField
                label="Email Address (Login ID)"
                required
                disabled={!modalUser.isNew}
                value={modalUser.email}
                onChange={(v) => setModalUser({ ...modalUser, email: v })}
                placeholder="e.g. ramesh@company.com"
                hint={!modalUser.isNew ? 'Email cannot be changed once created' : 'Unique login email address'}
              />
              <TextField
                label={modalUser.isNew ? 'Password' : 'Change Password (Optional)'}
                required={modalUser.isNew}
                type="password"
                value={modalUser.password || ''}
                onChange={(v) => setModalUser({ ...modalUser, password: v })}
                placeholder={modalUser.isNew ? `Minimum ${MIN_PASSWORD} characters` : 'Leave blank to keep existing password'}
              />
              <TextField
                label="Mobile Number"
                value={modalUser.mobile || ''}
                onChange={(v) => setModalUser({ ...modalUser, mobile: v })}
                placeholder="+91 98765 43210"
              />
              <TextField
                label="Organization / Entity"
                value={modalUser.entity}
                onChange={(v) => setModalUser({ ...modalUser, entity: v })}
                placeholder="e.g. CSPDCL Raipur Circle / RBP Consortium"
              />
              <TextField
                label="Designation / App Role"
                value={modalUser.appRole}
                onChange={(v) => setModalUser({ ...modalUser, appRole: v })}
                placeholder="e.g. Project Engineer, Site Supervisor"
              />
            </div>
          </FormSection>

          {/* Section 2: ULA Operational Role */}
          <FormSection title="ULA Operational Role & Workflow" icon={ShieldCheck}>
            <div className="ula-grid-2">
              <SelectField
                label="ULA Execution Role"
                required
                value={modalUser.ulaRole}
                onChange={(v) => handleRoleChange(v as UlaRole)}
                options={ULA_ROLES}
              />
              {modalUser.ulaRole === 'IP (Installation Partner)' ? (
                <SelectField
                  label="Installation Partner"
                  required
                  value={modalUser.ipId || ''}
                  onChange={(v) => setModalUser({ ...modalUser, ipId: v })}
                  options={ips.map((i) => ({ value: i.id, label: i.name }))}
                  hint={ips.length ? 'User sees only this partner’s work orders' : 'Onboard IPs in Settings first'}
                />
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', paddingTop: 20 }}>
                  <CheckField
                    label="Active Account (Enabled for login and dashboard queues)"
                    checked={modalUser.active}
                    onChange={(c) => setModalUser({ ...modalUser, active: c })}
                  />
                </div>
              )}
            </div>

            {modalUser.ulaRole === 'Godown Incharge' && (
              <SelectField
                label="Godown"
                required
                value={modalUser.warehouseId || ''}
                onChange={(v) => setModalUser({ ...modalUser, warehouseId: v })}
                options={godowns.map((w) => ({ value: w.id, label: w.name }))}
                hint="User sees and moves only this godown’s stock"
              />
            )}
            {modalUser.ulaRole === 'IP (Installation Partner)' && (
              <div style={{ marginTop: 8 }}>
                <CheckField
                  label="Active Account (Enabled for login and partner dashboard)"
                  checked={modalUser.active}
                  onChange={(c) => setModalUser({ ...modalUser, active: c })}
                />
              </div>
            )}
          </FormSection>

          {/* Section 3: Granular Page Access Control */}
          <FormSection
            title="Page Access Control (Sidebar Navigation Permissions)"
            icon={Layers}
            aside={
              <div className="row" style={{ gap: 6 }}>
                <button type="button" className="outline-btn btn-sm" onClick={handleSelectAllPages}>
                  <CheckSquare className="w-3.5 h-3.5 mr-1" /> Select all allowed
                </button>
                <button type="button" className="outline-btn btn-sm" onClick={handleDeselectAllPages}>
                  <Square className="w-3.5 h-3.5 mr-1" /> Clear All
                </button>
                {modalUser.ulaRole && (
                  <button
                    type="button"
                    className="outline-btn btn-sm"
                    onClick={() => handleApplyRolePreset(modalUser.ulaRole)}
                  >
                    Apply {modalUser.ulaRole.split(' ')[0]} Preset
                  </button>
                )}
              </div>
            }
          >
            <p className="muted" style={{ fontSize: 11, marginBottom: 12 }}>
              Check the pages you want to show to this user. Pages outside the selected role are not listed: the server refuses them for every user of that role.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {navGroups.map((group) => {
                const cap = roleCap(modalUser.ulaRole)
                const inRole = (path: string) => cap.some((c) => c === path || c.startsWith(`${path}::`))
                const groupItems = navItems.filter((n) => n.group === group && inRole(n.path))
                if (!groupItems.length) return null
                const allGroupChecked = groupItems.every(
                  (n) => getPagePermissionSummary(n.path, modalUser.allowedPages).state === 'all'
                )

                return (
                  <div
                    key={group}
                    style={{
                      border: '1px solid #e2ecee',
                      borderRadius: 8,
                      background: '#fbfcfd',
                      padding: '10px 14px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 8,
                        paddingBottom: 6,
                        borderBottom: '1px solid #edf3f5',
                      }}
                    >
                      <strong style={{ fontSize: 12, color: '#1f3c47' }}>{group}</strong>
                      <button
                        type="button"
                        className="outline-btn btn-sm"
                        style={{ fontSize: 10, padding: '2px 8px', height: 22 }}
                        onClick={() => handleToggleGroup(group, !allGroupChecked)}
                      >
                        {allGroupChecked ? 'Deselect Group' : 'Select Group'}
                      </button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {groupItems.map((item) => {
                        const sum = getPagePermissionSummary(item.path, modalUser.allowedPages)
                        const tabs = (PAGE_TABS[item.path] || []).filter((t) => cap.includes(item.path) || cap.includes(tabKey(item.path, t)))
                        const isExpanded = !!expandedPages[item.path]
                        const Icon = item.icon
                        const checked = sum.state === 'all'
                        const partial = sum.state === 'partial'

                        return (
                          <div
                            key={item.path}
                            style={{
                              borderRadius: 8,
                              border: checked
                                ? '1px solid #168e80'
                                : partial
                                ? '1px solid #f59e0b'
                                : '1px solid #e5eef1',
                              background: checked ? '#f0f9f8' : partial ? '#fffdf5' : '#ffffff',
                              overflow: 'hidden',
                            }}
                          >
                            {/* Parent Page Row */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                padding: '8px 10px',
                                flexWrap: 'wrap',
                              }}
                            >
                              {tabs.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => toggleExpandPage(item.path)}
                                  aria-label={isExpanded ? `Collapse ${item.label} tabs` : `Expand ${item.label} tabs`}
                                  style={{
                                    border: 0,
                                    background: 'transparent',
                                    color: '#4f6a74',
                                    padding: 2,
                                    display: 'grid',
                                    placeItems: 'center',
                                    cursor: 'pointer',
                                  }}
                                >
                                  {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                </button>
                              ) : (
                                <span style={{ width: 20, flexShrink: 0 }} />
                              )}

                              <label
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 8,
                                  cursor: 'pointer',
                                  flex: 1,
                                  minWidth: 160,
                                  userSelect: 'none',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  ref={(el) => {
                                    if (el) el.indeterminate = partial
                                  }}
                                  onChange={() => handleTogglePage(item.path)}
                                  style={{ accentColor: '#168e80', width: 15, height: 15 }}
                                />
                                <Icon className={`w-4 h-4 shrink-0 ${checked ? 'text-teal-700' : partial ? 'text-amber-600' : 'text-slate-400'}`} />
                                <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                                  <span
                                    style={{
                                      fontSize: 11.5,
                                      fontWeight: checked || partial ? 700 : 500,
                                      color: checked ? '#0f4841' : partial ? '#92400e' : '#334e58',
                                    }}
                                  >
                                    {item.label}
                                  </span>
                                  <small style={{ fontSize: 9.5, color: '#889da3' }}>{item.path}</small>
                                </div>
                              </label>

                              {tabs.length > 0 && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span
                                    style={{
                                      fontSize: 10,
                                      fontWeight: 700,
                                      borderRadius: 999,
                                      padding: '2px 8px',
                                      background: checked ? '#d7f3ec' : partial ? '#fef3c7' : '#edf2f4',
                                      color: checked ? '#0e6f63' : partial ? '#92400e' : '#64748b',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    {checked
                                      ? `All ${sum.totalTabs} tabs`
                                      : partial
                                      ? `${sum.selectedCount} / ${sum.totalTabs} tabs`
                                      : `0 / ${sum.totalTabs} tabs`}
                                  </span>
                                  <button
                                    type="button"
                                    className="outline-btn btn-sm"
                                    style={{ fontSize: 10, padding: '2px 7px', height: 22 }}
                                    onClick={() => toggleExpandPage(item.path)}
                                  >
                                    {isExpanded ? 'Hide Tabs' : 'Tabs'}
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Child Tabs Grid (Expandable / Collapsible) */}
                            {tabs.length > 0 && isExpanded && (
                              <div
                                style={{
                                  borderTop: '1px dashed #d7e4e8',
                                  background: 'rgba(255,255,255,0.78)',
                                  padding: '10px 14px 12px 34px',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                    marginBottom: 8,
                                    flexWrap: 'wrap',
                                  }}
                                >
                                  <small style={{ fontSize: 10, fontWeight: 700, color: '#557078', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    Internal Tabs ({sum.selectedCount}/{sum.totalTabs} allowed)
                                  </small>
                                  <div className="row" style={{ gap: 5 }}>
                                    <button
                                      type="button"
                                      className="outline-btn btn-sm"
                                      style={{ fontSize: 10, padding: '2px 7px', height: 22 }}
                                      onClick={() => handleSetAllTabs(item.path, true)}
                                    >
                                      Select All Tabs
                                    </button>
                                    <button
                                      type="button"
                                      className="outline-btn btn-sm"
                                      style={{ fontSize: 10, padding: '2px 7px', height: 22 }}
                                      onClick={() => handleSetAllTabs(item.path, false)}
                                    >
                                      Clear Tabs
                                    </button>
                                  </div>
                                </div>

                                <div
                                  style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                                    gap: 6,
                                  }}
                                >
                                  {tabs.map((tabLabel) => {
                                    const tabChecked =
                                      checked || modalUser.allowedPages.includes(tabKey(item.path, tabLabel))
                                    return (
                                      <label
                                        key={tabLabel}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: 7,
                                          padding: '5px 9px',
                                          borderRadius: 6,
                                          border: tabChecked ? '1px solid #168e80' : '1px solid #e2eaed',
                                          background: tabChecked ? '#eefaf7' : '#ffffff',
                                          cursor: 'pointer',
                                          fontSize: 11,
                                          fontWeight: tabChecked ? 600 : 500,
                                          color: tabChecked ? '#0f4841' : '#4a646e',
                                          userSelect: 'none',
                                        }}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={tabChecked}
                                          onChange={() => handleToggleTab(item.path, tabLabel)}
                                          style={{ accentColor: '#168e80', width: 14, height: 14 }}
                                        />
                                        <span>{tabLabel}</span>
                                      </label>
                                    )
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </FormSection>
        </Modal>
      )}
    </div>
  )
}
