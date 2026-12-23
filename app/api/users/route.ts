import { NextResponse } from 'next/server'
import { dbDelete, dbInsert, dbSelect, dbUpdate, dbUpsert } from '@/lib/server/supabase'
import {
  canManageUsers,
  getAuthenticatedUser,
  hashPassword,
  sanitizeUser,
} from '@/lib/server/auth'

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

  if (!name || !email || !email.includes('@')) {
    return NextResponse.json({ error: 'Valid name and email are required.' }, { status: 400 })
  }

  // Check if user already exists
  const existingRes = await dbSelect<any[]>('app_users', {
    select: 'id,email',
    query: `email=ilike.${encodeURIComponent(email)}`,
    limit: 1,
  })
  if (existingRes.error) {
    return NextResponse.json({ error: existingRes.error }, { status: 503 })
  }
  const exists = Boolean(existingRes.data && existingRes.data.length > 0)

  if (!exists && password.length < 6) {
    return NextResponse.json(
      { error: 'Password must be at least 6 characters long for a new user.' },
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

  const delUserRes = await dbDelete('app_users', `email=eq.${encodeURIComponent(email)}`)
  if (delUserRes.error) {
    return NextResponse.json({ error: delUserRes.error }, { status: delUserRes.status || 500 })
  }
  await dbDelete('role_assignments', `id=eq.${encodeURIComponent(email)}`)
  return NextResponse.json({ success: true })
}
