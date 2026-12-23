import { NextResponse } from 'next/server'
import { clearSessionCookie, getAuthenticatedUser } from '@/lib/server/auth'

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req)
    if (!user) {
      const res = NextResponse.json({ user: null }, { status: 401 })
      clearSessionCookie(req, res)
      return res
    }
    return NextResponse.json({ user })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Could not verify session.' },
      { status: 503 }
    )
  }
}
