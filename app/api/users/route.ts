import { NextResponse } from 'next/server'
import { dbDelete, dbInsert, dbSelect, dbUpdate, dbUpsert } from '@/lib/server/supabase'
import { ESCALATES_TO } from '@/lib/ula/alerts-core'
import { isDirector } from '@/lib/server/access'
import { differences, writeLog } from '@/lib/server/activity'
import { isAdminTitle } from '@/lib/permissions'
import {
  canManageUsers,
  computeIsAdmin,
  getAuthenticatedUser,
  hashPassword,
  sanitizeUser,
  type AuthenticatedUser,
} from '@/lib/server/auth'

const MIN_PASSWORD = 10

type Target = { role: string; ulaRole?: string }
const directorLevel = (t: Target) => isAdminTitle(t.role) || t.ulaRole === 'Director / Management'

/** Nobody can create, change or remove an account that has more rights than their own. */
function rankError(actor: AuthenticatedUser, target: Target): string | null {
  if (directorLevel(target) && !isDirector(actor)) return 'Permission denied: only the Director can manage Director and administrator accounts.'
  if (computeIsAdmin(target.role, target.ulaRole) && !actor.isAdmin) return 'Permission denied: only the Director or Project Head can manage this account.'
  return null
}

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!canManageUsers(user)) {
    return NextResponse.json({ error: 'Permission denied.' }, { status: 403 })
  }

  const [usersRes, rolesRes] = await Promise.all([
    dbSelect<any[]>('app_users', { order: 'created_at.desc' }),
    dbSelect<any[]>('role_assignments'),
  ])

  if (usersRes.error) {
    return NextResponse.json({ error: usersRes.error }, { status: usersRes.status || 503 })
  }

  const roleMap = new Map<string, any>()
  ;(rolesRes.data || []).forEach((r) => roleMap.set(String(r.id).toLowerCase(), r))

  const users = (usersRes.data || []).map((u) =>
    sanitizeUser(u, roleMap.get(String(u.email).toLowerCase()))
  )

  return NextResponse.json({ data: users, syncedAt: new Date().toISOString() })
}

export async function POST(req: Request) {
  const actor = await getAuthenticatedUser(req)
  if (!actor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!canManageUsers(actor)) {
    return NextResponse.json({ error: 'Permission denied.' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  const name = String(body?.name ?? '').trim()
  const email = String(body?.email ?? '').trim().toLowerCase()
  const password = String(body?.password ?? body?.passwordHash ?? '').trim()
  const role = String(body?.role ?? 'Project Engineer').trim()
  const entity = String(body?.entity ?? 'CSPDCL ULA').trim()
  const mobile = String(body?.mobile ?? '').trim()
  const active = body?.active !== false
  const allowedPages = Array.isArray(body?.allowedPages) ? body.allowedPages : ['/dashboard']
  const ulaRole = String(body?.ulaRole ?? '').trim()
  const ipId = body?.ipId ? String(body.ipId) : null
  const warehouseId = body?.warehouseId ? String(body.warehouseId) : null

  if (!name || !email || !email.includes('@')) {
    return NextResponse.json({ error: 'Valid name and email are required.' }, { status: 400 })
  }
  if (ulaRole && !Object.prototype.hasOwnProperty.call(ESCALATES_TO, ulaRole)) {
    return NextResponse.json({ error: `Unknown role: ${ulaRole}.` }, { status: 400 })
  }
  if (ulaRole === 'IP (Installation Partner)' && !ipId) {
    return NextResponse.json({ error: 'Select the Installation Partner this login belongs to.' }, { status: 400 })
  }
  if (ulaRole === 'Godown Incharge' && !warehouseId) {
    return NextResponse.json({ error: 'Select the godown this login belongs to.' }, { status: 400 })
  }
  const wanted = rankError(actor, { role, ulaRole })
  if (wanted) return NextResponse.json({ error: wanted }, { status: 403 })

  // Check if user already exists
  const existingRes = await dbSelect<any[]>('app_users', {
    select: 'id,name,email,role,entity,mobile,active,allowed_pages',
    query: `email=ilike.${encodeURIComponent(email)}`,
    limit: 1,
  })
  if (existingRes.error) {
    return NextResponse.json({ error: existingRes.error }, { status: 503 })
  }
  const exists = Boolean(existingRes.data && existingRes.data.length > 0)

  let roleBefore: Record<string, any> | undefined
  if (exists) {
    const curRole = await dbSelect<any[]>('role_assignments', { query: `id=eq.${encodeURIComponent(email)}`, limit: 1 })
    if (curRole.error) return NextResponse.json({ error: curRole.error }, { status: 503 })
    const existing = rankError(actor, { role: String(existingRes.data![0].role || ''), ulaRole: curRole.data?.[0]?.role })
    if (existing) return NextResponse.json({ error: existing }, { status: 403 })
    roleBefore = curRole.data?.[0]
  }
  if (!exists && !ulaRole) return NextResponse.json({ error: 'Select a role for the new user.' }, { status: 400 })

  if ((!exists || password) && password.length < MIN_PASSWORD) {
    return NextResponse.json(
      { error: `Password must be at least ${MIN_PASSWORD} characters long.` },
      { status: 400 }
    )
  }

  const avatar = name.slice(0, 2).toUpperCase()

  if (exists) {
    const updatePayload: Record<string, any> = {
      name,
      role,
      entity,
      mobile,
      active,
      allowed_pages: allowedPages,
      updated_at: new Date().toISOString(),
    }
    if (password) {
      updatePayload.password_hash = hashPassword(password)
    }

    let upRes = await dbUpdate<any[]>('app_users', `email=eq.${encodeURIComponent(email)}`, updatePayload)
    if (upRes.error && upRes.error.includes('allowed_pages')) {
      delete updatePayload.allowed_pages
      upRes = await dbUpdate<any[]>('app_users', `email=eq.${encodeURIComponent(email)}`, updatePayload)
    }
    if (upRes.error) {
      return NextResponse.json({ error: upRes.error }, { status: upRes.status || 500 })
    }
  } else {
    const insertPayload: Record<string, any> = {
      id: body?.id ? String(body.id) : `USR-${Date.now().toString(36).toUpperCase()}`,
      name,
      email,
      role,
      entity,
      mobile,
      avatar,
      password_hash: hashPassword(password),
      active,
      allowed_pages: allowedPages,
    }
    let insRes = await dbInsert<any[]>('app_users', insertPayload)
    if (insRes.error && insRes.error.includes('allowed_pages')) {
      delete insertPayload.allowed_pages
      insRes = await dbInsert<any[]>('app_users', insertPayload)
    }
    if (insRes.error) {
      return NextResponse.json({ error: insRes.error }, { status: insRes.status || 500 })
    }
  }

  // Persist role assignment when provided
  if (ulaRole) {
    const rolePayload: Record<string, any> = {
      id: email,
      name,
      role: ulaRole,
      ip_id: ulaRole === 'IP (Installation Partner)' ? ipId : null,
      ...(warehouseId || ulaRole === 'Godown Incharge' ? { warehouse_id: ulaRole === 'Godown Incharge' ? warehouseId : null } : {}),
      active,
      allowed_pages: allowedPages,
    }
    let roleRes = await dbUpsert<any[]>('role_assignments', rolePayload, 'id')
    if (roleRes.error && roleRes.error.includes('allowed_pages')) {
      delete rolePayload.allowed_pages
      roleRes = await dbUpsert<any[]>('role_assignments', rolePayload, 'id')
    }
    if (roleRes.error) {
      return NextResponse.json({ error: roleRes.error }, { status: roleRes.status || 500 })
    }
  }

  const before = { ...existingRes.data?.[0], access: roleBefore?.role }
  const after = { name, role, entity, mobile, active, allowed_pages: allowedPages, access: ulaRole || roleBefore?.role }
  const changes = [...differences(after, before), ...(password && exists ? ['password changed'] : [])]
  if (!exists) await writeLog(actor, [{ entity: 'User', entityId: email, action: `User "${name}" added as ${ulaRole}` }])
  else if (changes.length) await writeLog(actor, [{ entity: 'User', entityId: email, action: `User "${name}": ${changes.join('; ')}` }])
  return NextResponse.json({ success: true, email, updated: exists })
}

export async function DELETE(req: Request) {
  const actor = await getAuthenticatedUser(req)
  if (!actor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!canManageUsers(actor)) {
    return NextResponse.json({ error: 'Permission denied.' }, { status: 403 })
  }

  const url = new URL(req.url)
  const email = (url.searchParams.get('email') || '').trim().toLowerCase()
  if (!email) {
    return NextResponse.json({ error: 'Missing email parameter.' }, { status: 400 })
  }
  if (email === actor.email) return NextResponse.json({ error: 'You cannot delete your own account.' }, { status: 400 })
  const [uRes, rRes] = await Promise.all([
    dbSelect<any[]>('app_users', { select: 'id,role', query: `email=eq.${encodeURIComponent(email)}`, limit: 1 }),
    dbSelect<any[]>('role_assignments', { query: `id=eq.${encodeURIComponent(email)}`, limit: 1 }),
  ])
  if (uRes.error || rRes.error) return NextResponse.json({ error: uRes.error || rRes.error }, { status: 503 })
  const blocked = rankError(actor, { role: String(uRes.data?.[0]?.role || ''), ulaRole: rRes.data?.[0]?.role })
  if (blocked) return NextResponse.json({ error: blocked }, { status: 403 })

  const delUserRes = await dbDelete('app_users', `email=eq.${encodeURIComponent(email)}`)
  if (delUserRes.error) {
    return NextResponse.json({ error: delUserRes.error }, { status: delUserRes.status || 500 })
  }
  const delRole = await dbDelete('role_assignments', `id=eq.${encodeURIComponent(email)}`)
  if (delRole.error) return NextResponse.json({ error: `The login was deleted, but not its role: ${delRole.error}` }, { status: 500 })
  await writeLog(actor, [{ entity: 'User', entityId: email, action: 'User account deleted' }])
  return NextResponse.json({ success: true })
}
