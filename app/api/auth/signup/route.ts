import { NextResponse } from 'next/server'
import { dbInsert, dbSelect } from '@/lib/server/supabase'
import { attachSessionCookie, hashPassword, sanitizeUser, signSession } from '@/lib/server/auth'

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    const name = String(body?.name ?? '').trim()
    const email = String(body?.email ?? '').trim().toLowerCase()
    const password = String(body?.password ?? '')
    const entity = String(body?.entity ?? 'CSPDCL ULA Partner').trim()
    const role = String(body?.role ?? 'Field Site Engineer').trim()
    const mobile = String(body?.mobile ?? '').trim()

    if (!name || !email || !email.includes('@') || !password) {
      return NextResponse.json(
        { error: 'Please fill in all required fields with a valid email address.' },
        { status: 400 }
      )
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long.' },
        { status: 400 }
      )
    }

    // Check for duplicate email in database
    const existingRes = await dbSelect<any[]>('app_users', {
      select: 'id,email',
      query: `email=ilike.${encodeURIComponent(email)}`,
      limit: 1,
    })
    if (existingRes.error) {
      return NextResponse.json(
        { error: `Database error: ${existingRes.error}` },
        { status: 503 }
      )
    }
    if (existingRes.data && existingRes.data.length > 0) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in.' },
        { status: 409 }
      )
    }

    const parts = name.split(/\s+/).filter(Boolean)
    const avatar =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : name.slice(0, 2).toUpperCase()

    const newId = `USR-${Date.now().toString(36).toUpperCase()}`
    const passwordHash = hashPassword(password)

    // Prevent self-registration from granting admin/director privileges
    const safeRole = /admin|director/i.test(role) ? 'Field Site Engineer' : role

    const insertRes = await dbInsert<any[]>('app_users', {
      id: newId,
      name,
      email,
      role: safeRole,
      entity,
      mobile,
      avatar,
      password_hash: passwordHash,
      active: true,
    })

    if (insertRes.error || !insertRes.data?.length) {
      return NextResponse.json(
        { error: insertRes.error || 'Failed to create account in database.' },
        { status: 500 }
      )
    }

    const user = sanitizeUser(insertRes.data[0])
    const { token, maxAge } = signSession(user.id, user.email, true)
    const res = NextResponse.json({ user }, { status: 201 })
    attachSessionCookie(req, res, token, maxAge)
    return res
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Registration failed.' },
      { status: 500 }
    )
  }
}
