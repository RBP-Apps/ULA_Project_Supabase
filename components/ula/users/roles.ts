'use client'

import { useMemo } from 'react'
import { useAuth } from '@/lib/auth-context'
import { STOCK_ACTION_ROLES, STOCK_ENTRY_ROLES, effectivePages } from '@/lib/permissions'
import { getById, useCollection } from '@/lib/ula/storage'
import type { RoleAssignment, UlaRole } from '@/lib/ula/types'

export const ULA_ROLES: UlaRole[] = [
  'Director / Management',
  'Project Head',
  'Project Coordinator',
  'Survey team / IP surveyor',
  'Engineering',
  'Purchase / Stores',
  'Dispatch team',
  'IP (Installation Partner)',
  'QC team',
  'Portal / Sync team',
  'Liaison team (district)',
  'Billing / Accounts',
  'O&M team',
  'Godown Incharge',
  'HO (Head Office)',
]

/** Role assignment for an email (stored in the 'roles' collection keyed by lowercase email). */
export function getRoleFor(email: string | undefined | null): RoleAssignment | undefined {
  if (!email) return undefined
  return getById<RoleAssignment>('roles', email.trim().toLowerCase())
}

/** Role assignment of the signed-in user, reactive to changes. Inactive assignments are returned as-is (check .active). */
export function useMyRole(): RoleAssignment | undefined {
  const { user } = useAuth()
  const roles = useCollection<RoleAssignment>('roles')
  const key = user?.email?.trim().toLowerCase()
  return key ? roles.find((r) => r.id === key) : undefined
}

/** Stock actions of the signed-in user. A godown login acts only on its own godown. */
export function useStockRights() {
  const { user } = useAuth()
  const role = useMyRole()
  const admin = Boolean(user?.isAdmin)
  const warehouseId = !admin && role?.role === 'Godown Incharge' ? role.warehouseId || '' : ''
  return {
    warehouseId,
    admin,
    /** Purchase and administrators enter opening stock; everyone else corrects stock through a count. */
    canOpen: admin || role?.role === 'Purchase / Stores',
    /** May this person edit or delete this stock entry? The server applies the same rule. */
    canChange: (m: { refType: string; warehouseId: string }) =>
      admin || ((STOCK_ENTRY_ROLES[role?.role || ''] || []).includes(m.refType) && (role?.role !== 'Godown Incharge' || m.warehouseId === warehouseId)),
    can: (action: string, warehouse?: string) =>
      admin || ((STOCK_ACTION_ROLES[action] || []).includes(role?.role || '') && (!warehouseId || !warehouse || warehouse === warehouseId)),
  }
}

/** Pages the signed-in user may open: the saved list limited by the role, exactly as the server enforces it. */
export function useAllowedPages(): string[] {
  const { user } = useAuth()
  const myRole = useMyRole()
  return useMemo(() => {
    if (user?.isAdmin) return ['*']
    return myRole ? effectivePages(myRole.role, myRole.allowedPages) : user?.allowedPages || []
  }, [user, myRole])
}
