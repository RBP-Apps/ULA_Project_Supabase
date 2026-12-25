// Run once, after SQL files 1 and 2 (test report point 4):
//   node --env-file=.env scripts/setup-accounts.mjs --ip "Partner name" --godown "Godown name" --out "D:/safe-folder/passwords.txt"
// Gives every existing login a new password and creates the five client test logins.
// Passwords are written only to the --out file. Needs SUPABASE_SERVICE_ROLE_KEY in .env.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const arg = (n) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : '')
const stop = (m) => {
  console.error(m)
  process.exit(1)
}
const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '')
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) stop('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed.')

async function db(method, pathAndQuery, body) {
  const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(json?.message || `HTTP ${res.status}`)
  return json
}

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
const newPassword = () => Array.from({ length: 16 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('')
const hash = (p) => {
  const salt = crypto.randomBytes(16).toString('hex')
  return `scrypt$${salt}$${crypto.scryptSync(p, salt, 64).toString('hex')}`
}

const ips = await db('GET', 'installation_partners?select=id,name')
const godowns = await db('GET', 'warehouses?select=id,name')
const ip = ips.find((x) => arg('ip').trim() && x.name.trim() === arg('ip').trim())
const godown = godowns.find((x) => arg('godown').trim() && x.name.trim() === arg('godown').trim())
const out = arg('out')
if (!ip) stop(`--ip must be one of: ${ips.map((x) => x.name.trim()).join(' | ')}`)
if (!godown) stop(`--godown must be one of: ${godowns.map((x) => x.name.trim()).join(' | ')}`)
if (!out) stop('--out is needed: the file for the new passwords, outside the project folder.')
if (!path.relative(process.cwd(), path.resolve(out)).startsWith('..') && path.parse(process.cwd()).root === path.parse(path.resolve(out)).root) stop('--out must be outside the project folder.')
if (fs.existsSync(out)) stop(`${out} already exists. Give a new file name.`)

const TESTS = [
  { email: 'test.ip@ula.test', name: 'Test IP', role: 'IP (Installation Partner)', ip_id: ip.id },
  { email: 'test.godown@ula.test', name: 'Test Godown Incharge', role: 'Godown Incharge', warehouse_id: godown.id },
  { email: 'test.purchase@ula.test', name: 'Test Purchase', role: 'Purchase / Stores' },
  { email: 'test.ho@ula.test', name: 'Test HO', role: 'HO (Head Office)' },
  { email: 'test.qc@ula.test', name: 'Test QC', role: 'QC team' },
]
const existing = await db('GET', 'app_users?select=id,email,name')
const isTest = (e) => TESTS.some((t) => t.email === e.toLowerCase())
const plan = [...existing.filter((u) => !isTest(u.email)).map((u) => ({ ...u, kind: 'existing' })), ...TESTS.map((t) => ({ ...t, kind: 'test' }))].map((u) => ({ ...u, password: newPassword() }))

// The file is written first, so a password can never be set without being recorded
fs.writeFileSync(out, plan.map((u) => `${u.email}\t${u.role || u.name}\t${u.password}`).join('\r\n') + '\r\n', { mode: 0o600 })

for (const u of plan) {
  if (u.kind === 'existing') {
    await db('PATCH', `app_users?id=eq.${encodeURIComponent(u.id)}`, { password_hash: hash(u.password) })
  } else {
    const found = existing.find((x) => x.email.toLowerCase() === u.email)
    const row = { name: u.name, role: 'Client test user', entity: 'Client testing', active: true, allowed_pages: ['*'], password_hash: hash(u.password) }
    if (found) await db('PATCH', `app_users?id=eq.${encodeURIComponent(found.id)}`, row)
    else await db('POST', 'app_users', { id: `USR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, email: u.email, mobile: '', avatar: 'TS', ...row })
    const roleRow = { name: u.name, role: u.role, ip_id: u.ip_id || null, warehouse_id: u.warehouse_id || null, active: true, allowed_pages: ['*'] }
    const has = await db('GET', `role_assignments?select=id&id=eq.${encodeURIComponent(u.email)}`)
    if (has.length) await db('PATCH', `role_assignments?id=eq.${encodeURIComponent(u.email)}`, roleRow)
    else await db('POST', 'role_assignments', { id: u.email, ...roleRow })
  }
  console.log(`done: ${u.email}`)
}
console.log(`\nPasswords are in ${out}. Send them separately from the user IDs, then delete the file.`)
