import { NextResponse } from 'next/server'
import { clearSessionCookie } from '@/lib/server/auth'

export async function POST(req: Request) {
  const res = NextResponse.json({ success: true })
  clearSessionCookie(req, res)
  return res
}
