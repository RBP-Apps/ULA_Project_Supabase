import { NextResponse } from 'next/server'
import { checkDbHealth } from '@/lib/server/supabase'

export async function GET() {
  try {
    const health = await checkDbHealth()
    return NextResponse.json(
      {
        ok: health.ok,
        database: health.ok ? 'connected' : 'unreachable',
        error: health.error,
        timestamp: new Date().toISOString(),
      },
      { status: health.ok ? 200 : 503 }
    )
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, database: 'error', error: err?.message || 'Health check failed' },
      { status: 503 }
    )
  }
}
