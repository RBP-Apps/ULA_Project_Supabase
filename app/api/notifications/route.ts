import { indiaToday } from '@/lib/ula/workflow-core'
import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/server/auth'
import { writableColumns } from '@/lib/server/access'
import { dbSelect, dbUpsert } from '@/lib/server/supabase'

interface ChannelStatus {
  in_app: 'sent'
  email: 'sent' | 'not_configured' | 'failed'
  whatsapp: 'sent' | 'not_configured' | 'failed'
  sms: 'sent' | 'not_configured' | 'failed'
  detail?: string
}

const TEAM_HEAD_ROLES = [
  'Director / Management',
  'Project Head',
  'Project Coordinator',
  'Survey team / IP surveyor',
  'Purchase / Stores',
]

async function sendEmailIfConfigured(to: string, subject: string, text: string): Promise<'sent' | 'not_configured' | 'failed'> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.NOTIFICATION_FROM_EMAIL
  if (!apiKey || !from || !to) return 'not_configured'
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, text }),
    })
    return res.ok ? 'sent' : 'failed'
  } catch {
    return 'failed'
  }
}

async function sendTwilioIfConfigured(
  kind: 'whatsapp' | 'sms',
  mobile: string,
  body: string
): Promise<'sent' | 'not_configured' | 'failed'> {
  const sid = process.env.TWILIO_ACCOUNT_SID
  const token = process.env.TWILIO_AUTH_TOKEN
  const from = kind === 'whatsapp' ? process.env.TWILIO_WHATSAPP_FROM : process.env.TWILIO_SMS_FROM
  const cleanDigits = mobile.replace(/\D/g, '')
  if (!sid || !token || !from || cleanDigits.length < 10) return 'not_configured'
  const toNum = cleanDigits.length === 10 ? `+91${cleanDigits}` : `+${cleanDigits}`
  const params = new URLSearchParams({
    From: kind === 'whatsapp' && !from.startsWith('whatsapp:') ? `whatsapp:${from}` : from,
    To: kind === 'whatsapp' ? `whatsapp:${toNum}` : toNum,
    Body: body,
  })
  try {
    const auth = Buffer.from(`${sid}:${token}`).toString('base64')
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    })
    return res.ok ? 'sent' : 'failed'
  } catch {
    return 'failed'
  }
}

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const res = await dbSelect<any[]>('notifications', {
    order: 'created_at.desc',
    limit: 100,
  })
  if (res.error) {
    if (/notifications|does not exist|42P01/i.test(res.error)) {
      return NextResponse.json({
        data: [],
        warning:
          'Notifications table not created yet. Run supabase/migrations/20261224_lots_beneficiaries_pdf.sql in Supabase SQL Editor.',
      })
    }
    return NextResponse.json({ error: res.error }, { status: res.status || 500 })
  }

  const all = res.data || []
  const scoped = user.isAdmin
    ? all
    : all.filter(
        (n) =>
          !n.recipient_email ||
          String(n.recipient_email).toLowerCase() === user.email.toLowerCase() ||
          (user.ulaRole && String(n.recipient_role || '') === user.ulaRole)
      )
  return NextResponse.json({ data: scoped })
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (writableColumns(user, 'lots') !== '*') {
    return NextResponse.json({ error: 'Permission denied: only the project team can send notifications.' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  if (!body || !body.eventType) {
    return NextResponse.json({ error: 'eventType is required.' }, { status: 400 })
  }

  const eventType = String(body.eventType)
  const lotId = String(body.lotId || '')
  const lotNo = String(body.lotNo || lotId || 'Lot')
  const district = String(body.district || '')
  const allotmentDate = String(body.allotmentDate || '')
  const title =
    body.title ||
    (eventType === 'lot_registered'
      ? `New lot registered: ${lotNo}`
      : eventType === 'deadline_reminder'
      ? `Deadline reminder: ${lotNo}`
      : `Overdue escalation: ${lotNo}`)
  const message =
    body.message ||
    (eventType === 'lot_registered'
      ? `Lot ${lotNo}${district ? ` (${district})` : ''} allotted on ${allotmentDate}. D5 feasibility report and D0 material planning timers have started.`
      : String(body.detail || title))
  const href = String(body.href || (lotId ? `/lots/${lotId}` : '/lots'))

  const targetRoles: string[] = Array.isArray(body.targetRoles) && body.targetRoles.length
    ? body.targetRoles.map(String)
    : eventType === 'lot_registered'
    ? TEAM_HEAD_ROLES
    : ['Project Head', 'Director / Management']

  // Resolve real recipient emails/mobiles from role_assignments + app_users
  const rolesRes = await dbSelect<any[]>('role_assignments')
  const usersRes = await dbSelect<any[]>('app_users', { select: 'email,name,mobile,active' })
  const userMap = new Map<string, any>()
  for (const u of usersRes.data || []) {
    if (u.email) userMap.set(String(u.email).toLowerCase(), u)
  }

  const recipients = (rolesRes.data || [])
    .filter((r) => r.active !== false && targetRoles.includes(String(r.role || '')))
    .map((r) => {
      const email = String(r.id || '').toLowerCase()
      const u = userMap.get(email)
      return { email, role: String(r.role || ''), mobile: String(u?.mobile || '') }
    })

  // Fallback broadcast entry if no matching role assignments exist yet
  if (recipients.length === 0) {
    recipients.push({ email: '', role: 'Project Head', mobile: '' })
  }

  const todayKey = indiaToday()
  const created: any[] = []
  let skippedDuplicates = 0
  let schemaMissing = false

  for (const rec of recipients) {
    const dedupeKey =
      body.dedupeKey || `${eventType}:${lotId || 'general'}:${rec.email || rec.role}:${todayKey}`

    // Check deduplication first
    const existing = await dbSelect<any[]>('notifications', {
      query: `dedupe_key=eq.${encodeURIComponent(dedupeKey)}`,
      limit: 1,
    })
    if (existing.error && /notifications|does not exist|42P01/i.test(existing.error)) {
      schemaMissing = true
      break
    }
    if ((existing.data || []).length > 0) {
      skippedDuplicates++
      continue
    }

    const emailStatus = await sendEmailIfConfigured(rec.email, title, message)
    const whatsappStatus = await sendTwilioIfConfigured('whatsapp', rec.mobile, `${title}\n${message}`)
    const smsStatus = await sendTwilioIfConfigured('sms', rec.mobile, `${title}: ${message}`)

    const channels: ChannelStatus = {
      in_app: 'sent',
      email: emailStatus,
      whatsapp: whatsappStatus,
      sms: smsStatus,
      detail:
        emailStatus === 'not_configured' && whatsappStatus === 'not_configured'
          ? 'External Email/WhatsApp/SMS API keys not configured in .env; logged in-app only.'
          : undefined,
    }

    const row = {
      id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      dedupe_key: dedupeKey,
      event_type: eventType,
      lot_id: lotId || null,
      recipient_email: rec.email || null,
      recipient_role: rec.role || null,
      title,
      message,
      href,
      channels,
    }
    const ins = await dbUpsert<any[]>('notifications', row)
    if (!ins.error) {
      created.push(row)
    } else if (/notifications|does not exist|42P01/i.test(ins.error)) {
      schemaMissing = true
      break
    }
  }

  if (schemaMissing) {
    return NextResponse.json({
      success: false,
      warning:
        'Notifications table not created yet. Run supabase/migrations/20261224_lots_beneficiaries_pdf.sql in Supabase SQL Editor.',
    })
  }

  return NextResponse.json({
    success: true,
    sentCount: created.length,
    skippedDuplicates,
    notifications: created,
  })
}
