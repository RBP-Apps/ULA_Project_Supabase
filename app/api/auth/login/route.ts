import { NextResponse } from 'next/server'
import { dbSelect } from '@/lib/server/supabase'
import {
  attachSessionCookie,
  matchLoginScore,
  sanitizeUser,
  signSession,
  verifyPassword,
} from '@/lib/server/auth'

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    const identifier = String(body?.identifier ?? body?.email ?? '').trim()
    const password = String(body?.password ?? '')
    const rememberMe = body?.rememberMe !== false

    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Please provide both email/username and password.' },
        { status: 400 }
      )
    }

    const userRes = await dbSelect<any[]>('app_users')
    if (userRes.error) {
      return NextResponse.json(
        { error: `Database connection error: ${userRes.error}` },
        { status: 503 }
      )
    }

    const users = userRes.data || []
    const matches = users
      .map((u) => ({ u, score: matchLoginScore(u, identifier) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)

    if (matches.length === 0) {
      return NextResponse.json(
        { error: 'Invalid credentials. User not found with this username or email.' },
        { status: 401 }
      )
    }

    let matchedDbUser: any = null
    let matchedInactive = false

    for (const { u } of matches) {
      if (verifyPassword(password, u.password_hash)) {
        if (u.active === false) {
          matchedInactive = true
          continue
        }
        matchedDbUser = u
        break
      }
    }

    if (!matchedDbUser) {
      if (matchedInactive) {
        return NextResponse.json(
          { error: 'Your account is inactive. Please contact the administrator.' },
          { status: 403 }
        )
      }
      return NextResponse.json(
        { error: 'Incorrect password for this user.' },
        { status: 401 }
      )
    }

    const email = String(matchedDbUser.email).toLowerCase()
    const roleRes = await dbSelect<any[]>('role_assignments', {
      query: `id=eq.${encodeURIComponent(email)}`,
      limit: 1,
    })
    const roleRow = !roleRes.error && roleRes.data?.length ? roleRes.data[0] : undefined
    const user = sanitizeUser(matchedDbUser, roleRow)

    if (!user.active) {
      return NextResponse.json(
        { error: 'Your role assignment is inactive. Please contact the administrator.' },
        { status: 403 }
      )
    }

    const { token, maxAge } = signSession(user.id, user.email, rememberMe)
    const res = NextResponse.json({ user })
    attachSessionCookie(req, res, token, maxAge)
    return res
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Authentication failed.' },
      { status: 500 }
    )
  }
}
