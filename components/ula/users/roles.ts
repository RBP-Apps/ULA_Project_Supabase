'use client'

import { useAuth } from '@/lib/auth-context'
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
