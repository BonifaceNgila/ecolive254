// Ecolive Kenya – website server (Express + MySQL)
// Serves the JSON CMS API under /api, uploaded images from MySQL under /api/uploads,
// and the built React site for everything else.
import express from 'express'
import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import { config } from './config.js'
import { pool, q, one, run } from './db.js'
import { migrate } from './migrate.js'
import { detectFile, detectImage, kindOf, mimeFor, newUploadPath, saveFile, serveFile } from './files.js'
import { verifyPassword, hashPassword, newToken, hashToken, tempPassword } from './auth.js'
import { audit, diff, snapshot, safeBody, verifyChain, purgeOlderThan } from './audit.js'
import crypto from 'node:crypto'

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(express.json({ limit: '2mb' }))

// Basic security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  next()
})

// ---------- Database readiness ----------
// Migrations run on start-up. If MySQL isn't reachable yet, the API answers 503 and retries,
// so the site recovers by itself instead of crashing (important under cPanel/Passenger).
let dbReady = false
let dbError = null
async function initDb() {
  try {
    const applied = await migrate({ log: (m) => console.log(m) })
    if (applied.length) console.log(`[ecolive] applied migrations: ${applied.join(', ')}`)
    dbReady = true
    if (applied.length) {
      audit(null, { action: 'system.migrate', category: 'system', summary: `Database updated (${applied.length} migration${applied.length === 1 ? '' : 's'})`, meta: { migrations: applied } })
    }
    dbError = null
    console.log('[ecolive] database ready')
    startAuditRetention()
  } catch (e) {
    dbError = e
    console.error(`[ecolive] database not ready: ${e.message}. Retrying in 30s.`)
    setTimeout(initDb, 30_000)
  }
}

// AUDIT_RETENTION_DAYS: delete older audit entries once a day (default 0 = keep everything)
let retentionTimer = null
function startAuditRetention() {
  if (retentionTimer || !config.auditRetentionDays) return
  const purge = async () => {
    try {
      const removed = await purgeOlderThan(config.auditRetentionDays)
      if (removed) await audit(null, { action: 'system.audit_purge', category: 'system', summary: `Removed ${removed} audit entries older than ${config.auditRetentionDays} days`, meta: { removed, retention_days: config.auditRetentionDays } })
    } catch (e) { console.error('[audit] purge failed:', e.message) }
  }
  purge()
  retentionTimer = setInterval(purge, 24 * 3600 * 1000)
  retentionTimer.unref()
}

// ---------- helpers ----------
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
const fail = (status, message) => { throw new HttpError(status, message) }
const wrap = (fn) => (req, res, next) => { try { const r = fn(req, res, next); if (r?.catch) r.catch(next) } catch (e) { next(e) } }
const BOM = String.fromCharCode(0xfeff) // lets Excel open UTF-8 CSV files correctly
const str = (v, max = 100000) => String(v ?? '').trim().slice(0, max)
// CMS colour tags ([brown]…[/brown], [color=#1a2b3c]…[/color]) are formatting only: strip them for slugs and meta tags
const noColorTags = (s) => String(s ?? '').replace(/\[\/?(?:green|brown|white|color)(?:=#[0-9a-fA-F]{6})?\]/g, '')
const slugify = (s) => noColorTags(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 180).replace(/-+$/, '') || 'item'

// Maximum lengths of VARCHAR columns (strict-mode MySQL rejects longer values instead of trimming)
const MAXLEN = { title: 255, icon: 50, image: 500, photo: 500, logo: 500, url: 500, media_url: 500, category: 30, author: 160, name: 160, role: 160, album: 120 }
const TEXT_DEFAULTS = ['summary', 'body', 'excerpt', 'bio'] // TEXT columns can't have DEFAULT '' on older MySQL

/** Accepts 'YYYY-MM-DD', 'YYYY-MM-DDTHH:MM[:SS]' or 'YYYY-MM-DD HH:MM:SS' and returns MySQL DATETIME text. */
function toDateTime(v) {
  const m = String(v).trim().match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(:\d{2})?)?/)
  if (!m) fail(400, 'Please enter a valid date.')
  return `${m[1]} ${m[2] || '00:00'}${m[3] || ':00'}`
}

// ---------- user helpers ----------
function cleanEmail(v) {
  const email = str(v, 191).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Please enter a valid email address.')
  return email
}
function checkPasswordStrength(pw) {
  if (pw.length < 8) fail(400, 'Password must be at least 8 characters.')
  if (pw.length > 200) fail(400, 'Password is too long.')
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) fail(400, 'Password must include both letters and numbers.')
}
const ROLES = ['admin', 'editor']
/** Number of admins who can still sign in, optionally not counting one user. */
async function activeAdmins(exceptId = 0) {
  return (await one("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND is_active = 1 AND id <> ?", [exceptId])).n
}
/** Keep a linked Team card's name in step when the person's name changes (only if it still matched). */
async function syncTeamName(userId, newName) {
  const u = await one('SELECT name FROM users WHERE id = ?', [userId])
  if (u && u.name !== newName) {
    await run('UPDATE team SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND name = ?', [str(newName, MAXLEN.name), userId, u.name])
  }
}

async function uniqueSlug(table, base, ignoreId = null) {
  const slug = slugify(base)
  let attempt = slug
  for (let n = 2; ; n++) {
    const row = ignoreId
      ? await one(`SELECT id FROM ${table} WHERE slug = ? AND id <> ?`, [attempt, ignoreId])
      : await one(`SELECT id FROM ${table} WHERE slug = ?`, [attempt])
    if (!row) return attempt
    attempt = `${slug}-${n}`
  }
}

async function getSettings() {
  const out = {}
  for (const r of await q('SELECT `key`, value FROM settings')) {
    if (r.key === 'content_version') continue
    out[r.key] = JSON.parse(r.value)
  }
  return out
}

// The login token travels three ways: the X-Auth-Token header, "Authorization: Bearer ...", and an
// HttpOnly cookie. Some hosts' proxies (Apache/Passenger, CDNs) strip custom or Authorization headers;
// cookies always get through, so the CMS keeps working there.
const SESSION_COOKIE = 'wfs_session'
function cookieToken(req) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === SESSION_COOKIE) return decodeURIComponent(part.slice(i + 1).trim())
  }
  return ''
}
function tokenFrom(req) {
  const authz = req.get('Authorization') || ''
  return req.get('X-Auth-Token') || (authz.startsWith('Bearer ') ? authz.slice(7) : '') || cookieToken(req)
}
const sessionCookieOptions = (req) => ({ httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/api' })
async function currentUser(req) {
  const token = tokenFrom(req)
  if (!token) return null
  // Disabled accounts (is_active = 0) are signed out immediately: their tokens stop working here.
  return one(`SELECT u.id, u.name, u.email, u.role, u.must_change_password, tm.id AS team_id
    FROM tokens t JOIN users u ON u.id = t.user_id LEFT JOIN team tm ON tm.user_id = u.id
    WHERE t.token_hash = ? AND t.expires_at > ? AND u.is_active = 1`, [hashToken(token), Math.floor(Date.now() / 1000)])
}
async function requireUser(req, res, next) {
  try {
    // Cookies are sent automatically, so refuse cookie-only requests that another website started (CSRF).
    if (!req.get('X-Auth-Token') && !req.get('Authorization') && req.get('Sec-Fetch-Site') === 'cross-site') {
      req.audited = true
      audit(req, { action: 'security.cross_site', category: 'security', outcome: 'denied', summary: 'Refused a request started by another website', meta: { origin: req.get('Origin') || null, referer: req.get('Referer') || null } })
      return next(new HttpError(403, 'Cross-site request refused.'))
    }
    req.user = await currentUser(req)
    if (!req.user) return next(new HttpError(401, 'Please log in.'))
    req.sessionRef = hashToken(tokenFrom(req)).slice(0, 12) // ties entries to one sign-in without revealing it
    // "Last seen" for Users & Access; written at most once a minute per user, never blocks the request
    run('UPDATE users SET last_seen_at = NOW() WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < NOW() - INTERVAL 1 MINUTE)', [req.user.id])
      .catch(() => {})
    next()
  } catch (e) { next(e) }
}
function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    req.audited = true
    audit(req, { action: 'security.admin_only', category: 'security', outcome: 'denied', summary: `Tried to open an admin-only area (${req.method} ${req.originalUrl.split('?')[0]})` })
    return next(new HttpError(403, 'Only administrators can do this.'))
  }
  next()
}

// How content types are named in the audit log
const NOUN = { posts: 'story', programs: 'program', team: 'team card', gallery: 'gallery photo', partners: 'partner', testimonials: 'testimonial' }
const labelOf = (row) => (row ? String(row.title || row.name || (row.quote ? `${String(row.quote).slice(0, 60)}…` : '') || `#${row.id}`) : '')
const ROLE_NAME = { admin: 'Admin', editor: 'Editor' }

// Content types the CMS can manage, with their editable fields.
const RESOURCES = {
  programs: { fields: ['title', 'icon', 'summary', 'body', 'image', 'sort_order', 'published'], slug: 'title', order: 'sort_order ASC, id ASC', required: 'title' },
  posts: { fields: ['title', 'category', 'excerpt', 'body', 'image', 'media_url', 'author', 'published', 'published_at'], slug: 'title', order: 'published_at DESC, id DESC', required: 'title' },
  // user_id optionally links a team card to a CMS account (see "Team ↔ users" below)
  team: {
    fields: ['name', 'role', 'bio', 'photo', 'sort_order', 'published', 'user_id'], order: 'sort_order ASC, id ASC', required: 'name',
    adminList: `SELECT t.*, u.name AS user_name, u.email AS user_email FROM team t LEFT JOIN users u ON u.id = t.user_id ORDER BY t.sort_order ASC, t.id ASC`,
  },
  gallery: { fields: ['title', 'image', 'album', 'sort_order', 'published'], order: 'sort_order ASC, id DESC', required: 'image' },
  partners: { fields: ['name', 'logo', 'url', 'sort_order', 'published'], order: 'sort_order ASC, id ASC', required: 'name' },
  testimonials: { fields: ['name', 'role', 'quote', 'photo', 'sort_order', 'published'], order: 'sort_order ASC, id ASC', required: 'quote' },
}
const SETTING_KEYS = ['site', 'hero', 'stats', 'about', 'involve', 'campaign', 'support', 'policies']
const api = express.Router()

// Every API request gets an id (also sent back as X-Request-Id) so audit entries can be matched to logs
api.use((req, res, next) => {
  req.requestId = crypto.randomBytes(6).toString('hex')
  res.setHeader('X-Request-Id', req.requestId)
  next()
})

api.get('/health', (req, res) => res.status(dbReady ? 200 : 503).json({ ok: dbReady, database: dbReady ? 'ready' : 'unavailable' }))

// Login and CMS answers are per-user: never let a browser, proxy or CDN cache them.
api.use(['/auth', '/admin'], (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, private')
  res.setHeader('Vary', 'Cookie, X-Auth-Token, Authorization')
  next()
})

// Everything below needs the database
api.use((req, res, next) => {
  if (dbReady) return next()
  res.status(503).json({ error: 'The website is starting up or temporarily unavailable. Please try again shortly.' })
})

// ---------- Public ----------
api.get('/settings', async (req, res) => res.json(await getSettings()))

api.get('/home', async (req, res) => {
  const [settings, programs, posts, testimonials, partners, gallery] = await Promise.all([
    getSettings(),
    q('SELECT id,title,slug,icon,summary,image FROM programs WHERE published=1 ORDER BY sort_order, id'),
    q('SELECT id,title,slug,category,excerpt,image,media_url,author,published_at FROM posts WHERE published=1 ORDER BY published_at DESC, id DESC LIMIT 5'),
    q('SELECT * FROM testimonials WHERE published=1 ORDER BY sort_order, id'),
    q('SELECT * FROM partners WHERE published=1 ORDER BY sort_order, id'),
    q('SELECT * FROM gallery WHERE published=1 ORDER BY sort_order, id DESC LIMIT 8'),
  ])
  res.json({ settings, programs, posts, testimonials, partners, gallery })
})

api.get('/posts', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1)
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 9))
  const args = []
  let where = 'published = 1'
  if (req.query.category) { where += ' AND category = ?'; args.push(String(req.query.category)) }
  const { n: total } = await one(`SELECT COUNT(*) AS n FROM posts WHERE ${where}`, args)
  const items = await q(`SELECT id,title,slug,category,excerpt,image,media_url,author,published_at FROM posts WHERE ${where}
    ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?`, [...args, limit, (page - 1) * limit])
  res.json({ items, total, page, pages: Math.ceil(total / limit) })
})

api.get('/:type(programs|posts)/:slug', async (req, res) => {
  const { type, slug } = req.params
  const row = (await one(`SELECT * FROM ${type} WHERE slug = ? AND published = 1`, [slug])) || fail(404, 'Not found')
  if (type === 'posts') {
    row.related = await q(`SELECT id,title,slug,category,excerpt,image,media_url,published_at FROM posts WHERE published=1 AND id <> ?
      ORDER BY (category = ?) DESC, published_at DESC LIMIT 3`, [row.id, row.category])
  }
  res.json(row)
})

for (const [name, def] of Object.entries(RESOURCES)) {
  api.get(`/${name}`, async (req, res) => {
    const rows = await q(`SELECT * FROM ${name} WHERE published = 1 ORDER BY ${def.order}`)
    res.json(rows.map(({ user_id, ...r }) => r)) // account links are internal
  })
}

// Uploaded images, served from MySQL
api.get('/uploads/*', serveFile)

// Website visitors' blocked submissions are recorded too (who tried, from where, why)
// One entry per address, form and reason every 10 minutes, so a bot can't flood the log.
const blockedSeen = new Map()
function auditBlocked(req, form, reason, extra = {}) {
  const key = `${req.ip}|${form}|${reason}`
  const now = Date.now()
  if (blockedSeen.get(key) > now - 600_000) return
  blockedSeen.set(key, now)
  if (blockedSeen.size > 5000) for (const [k, t] of blockedSeen) if (t < now - 600_000) blockedSeen.delete(k)
  audit(req, {
    action: 'security.spam_blocked', category: 'security', outcome: 'denied',
    actor: { name: 'Website visitor', email: str(req.body?.email, 160) || null },
    summary: `Blocked ${form} submission: ${reason}`, meta: { form, reason, ...extra },
  })
}

// Contact / volunteer / partner forms
const rate = new Map()
api.post('/messages', async (req, res) => {
  const b = req.body || {}
  if (b.website) { auditBlocked(req, 'contact form', 'spam bot (hidden field filled in)'); return res.json({ ok: true }) } // honeypot for spam bots
  const name = str(b.name, 120)
  const email = str(b.email, 160)
  const phone = str(b.phone, 40)
  const type = ['contact', 'volunteer', 'partner', 'donate'].includes(b.type) ? b.type : 'contact'
  if (!name) fail(400, 'Please enter your name.')
  if (!email && !phone) fail(400, 'Please enter an email or phone number so we can reach you.')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Please enter a valid email address.')

  // 5 messages per 10 minutes per IP
  const now = Date.now()
  const hits = (rate.get(req.ip) || []).filter((t) => t > now - 600_000)
  if (hits.length >= 5) { auditBlocked(req, 'contact form', 'too many messages from one address (5 per 10 minutes)'); fail(429, 'Too many messages. Please try again in a few minutes.') }
  rate.set(req.ip, [...hits, now])

  const r = await run('INSERT INTO messages (type, name, email, phone, subject, message) VALUES (?,?,?,?,?,?)',
    [type, name, email, phone, str(b.subject, 200), str(b.message, 5000)])
  audit(req, {
    action: 'messages.received', category: 'messages', actor: { name: `${name} (website visitor)`, email: email || null },
    entity: { type: 'messages', id: r.insertId, label: str(b.subject, 200) || `${type} form` },
    summary: `New ${type} message from ${name}`, meta: { type, has_email: !!email, has_phone: !!phone, length: str(b.message, 5000).length },
  })
  res.json({ ok: true })
})

// Newsletter sign-up (footer form). Signing up twice is not an error and says nothing about
// whether the address was already on the list.
const subRate = new Map()
api.post('/subscribe', async (req, res) => {
  const b = req.body || {}
  if (b.website) { auditBlocked(req, 'newsletter', 'spam bot (hidden field filled in)'); return res.json({ ok: true }) } // honeypot
  const email = str(b.email, 191).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Please enter a valid email address.')
  const now = Date.now()
  const hits = (subRate.get(req.ip) || []).filter((t) => t > now - 600_000)
  if (hits.length >= 5) { auditBlocked(req, 'newsletter', 'too many sign-ups from one address (5 per 10 minutes)'); fail(429, 'Too many attempts. Please try again in a few minutes.') }
  subRate.set(req.ip, [...hits, now])
  const r = await run('INSERT IGNORE INTO subscribers (email, name, source) VALUES (?,?,?)', [email, str(b.name, 120), str(b.source, 40) || 'website'])
  if (r.affectedRows) {
    audit(req, { action: 'subscribers.added', category: 'subscribers', actor: { name: 'Website visitor', email }, entity: { type: 'subscribers', id: r.insertId, label: email }, summary: `New newsletter sign-up: ${email}` })
  }
  res.json({ ok: true })
})

// ---------- Auth ----------
// Failed logins are counted per IP address and per email: 10 within 15 minutes locks that key out.
const LOGIN_WINDOW_MS = 900_000
const LOGIN_MAX_FAILS = 10
const loginAttempts = new Map()
const recentFails = (key, now) => (loginAttempts.get(key) || []).filter((t) => t > now - LOGIN_WINDOW_MS)
setInterval(() => {
  const now = Date.now()
  for (const key of loginAttempts.keys()) {
    const left = recentFails(key, now)
    left.length ? loginAttempts.set(key, left) : loginAttempts.delete(key)
  }
}, 60_000).unref()
// Checked against when the email is unknown, so both cases take the same time (no email probing).
const DUMMY_HASH = hashPassword(tempPassword(24))

api.post('/auth/login', async (req, res) => {
  const now = Date.now()
  const email = str(req.body?.email, 191).toLowerCase()
  const keys = [`ip:${req.ip}`, `email:${email}`]
  const attemptedBy = { email: email || null, name: null }
  if (keys.some((k) => recentFails(k, now).length >= LOGIN_MAX_FAILS)) {
    await audit(req, { action: 'auth.login_locked', category: 'auth', outcome: 'denied', actor: attemptedBy, summary: `Sign-in blocked for ${email || 'unknown'}: too many failed attempts`, meta: { attempted_email: email } })
    fail(429, 'Too many login attempts. Please wait 15 minutes.')
  }

  const user = await one('SELECT * FROM users WHERE email = ?', [email])
  const passwordOk = verifyPassword(req.body?.password ?? '', user ? user.password_hash : DUMMY_HASH)
  if (!user || !passwordOk) {
    for (const k of keys) loginAttempts.set(k, [...recentFails(k, now), now])
    const failures = recentFails(`email:${email}`, now).length
    await audit(req, {
      action: 'auth.login_failed', category: 'auth', outcome: 'failure',
      actor: user ? { id: user.id, name: user.name, email: user.email, role: user.role } : attemptedBy,
      entity: user ? { type: 'users', id: user.id, label: user.name } : {},
      summary: `Failed sign-in for ${email || '(no email)'}: ${user ? 'wrong password' : 'no account with this email'}`,
      meta: { reason: user ? 'wrong_password' : 'unknown_email', attempted_email: email, recent_failures: failures, locks_after: LOGIN_MAX_FAILS },
    })
    await new Promise((r) => setTimeout(r, 400))
    fail(401, 'Incorrect email or password.')
  }
  for (const k of keys) loginAttempts.delete(k)
  const who = { id: user.id, name: user.name, email: user.email, role: user.role }
  // Checked only after the password is correct, so this doesn't reveal which emails exist
  if (!Number(user.is_active)) {
    await audit(req, { action: 'auth.login_disabled', category: 'auth', outcome: 'denied', actor: who, entity: { type: 'users', id: user.id, label: user.name }, summary: `${user.name} tried to sign in, but the account is disabled` })
    fail(403, 'This account has been disabled. Please contact a site administrator.')
  }
  const token = newToken()
  const nowSec = Math.floor(now / 1000)
  await run('DELETE FROM tokens WHERE expires_at < ?', [nowSec])
  await run('INSERT INTO tokens (token_hash, user_id, expires_at) VALUES (?,?,?)', [hashToken(token), user.id, nowSec + config.tokenTtlSeconds])
  await run('UPDATE users SET last_login_at = NOW(), last_seen_at = NOW(), login_count = login_count + 1 WHERE id = ?', [user.id])
  const { id, name, role, must_change_password } = user
  req.sessionRef = hashToken(token).slice(0, 12)
  await audit(req, {
    action: 'auth.login', category: 'auth', actor: who, entity: { type: 'users', id: user.id, label: user.name },
    summary: `${user.name} signed in${Number(must_change_password) ? ' with a temporary password' : ''}`,
    meta: { sign_in_number: Number(user.login_count || 0) + 1, temporary_password: !!Number(must_change_password), session_days: config.tokenTtlSeconds / 86400, previous_sign_in: user.last_login_at || null },
  })
  res.cookie(SESSION_COOKIE, token, { ...sessionCookieOptions(req), maxAge: config.tokenTtlSeconds * 1000 })
  res.json({ token, user: { id, name, email: user.email, role, must_change_password } })
})

api.get('/auth/me', requireUser, (req, res) => res.json(req.user))

api.post('/auth/logout', async (req, res) => {
  const user = await currentUser(req)
  if (user) {
    req.user = user
    req.sessionRef = hashToken(tokenFrom(req)).slice(0, 12)
    await audit(req, { action: 'auth.logout', category: 'auth', entity: { type: 'users', id: user.id, label: user.name }, summary: `${user.name} signed out` })
  }
  await run('DELETE FROM tokens WHERE token_hash = ?', [hashToken(tokenFrom(req))])
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions(req))
  res.json({ ok: true })
})

api.post('/auth/password', requireUser, async (req, res) => {
  const row = await one('SELECT password_hash FROM users WHERE id = ?', [req.user.id])
  const me = { type: 'users', id: req.user.id, label: req.user.name }
  if (!verifyPassword(req.body?.current ?? '', row.password_hash)) {
    req.audited = true
    await audit(req, { action: 'auth.password_change', category: 'auth', outcome: 'failure', entity: me, summary: `${req.user.name} failed to change their password (current password wrong)` })
    fail(400, 'Your current password is incorrect.')
  }
  const next = String(req.body?.new ?? '')
  checkPasswordStrength(next)
  if (verifyPassword(next, row.password_hash)) fail(400, 'Choose a new password that is different from your current one.')
  await run('UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [hashPassword(next), req.user.id])
  // Sign out every other device; keep this session
  const ended = await run('DELETE FROM tokens WHERE user_id = ? AND token_hash <> ?', [req.user.id, hashToken(tokenFrom(req))])
  await audit(req, {
    action: 'auth.password_change', category: 'auth', entity: me,
    summary: `${req.user.name} changed their password${Number(req.user.must_change_password) ? ' (replacing a temporary one)' : ''}`,
    meta: { replaced_temporary: !!Number(req.user.must_change_password), other_sessions_ended: ended.affectedRows },
  })
  res.json({ ok: true })
})

// Update your own name and email
api.post('/auth/profile', requireUser, async (req, res) => {
  const name = str(req.body?.name, 120)
  const email = cleanEmail(req.body?.email)
  if (!name) fail(400, 'Please enter your name.')
  if (await one('SELECT id FROM users WHERE email = ? AND id <> ?', [email, req.user.id])) fail(400, 'Another user already has that email.')
  await syncTeamName(req.user.id, name)
  await run('UPDATE users SET name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [name, email, req.user.id])
  const changes = diff({ name: req.user.name, email: req.user.email }, { name, email })
  if (changes) await audit(req, { action: 'auth.profile_update', category: 'auth', entity: { type: 'users', id: req.user.id, label: name }, summary: `${name} updated their profile (${Object.keys(changes).join(', ')})`, changes })
  res.json(await currentUser(req))
})

// ---------- Admin (login required) ----------
const admin = express.Router()
admin.use(requireUser)
// Accounts on a temporary password (new, reset, or the seeded admin) must change it before doing
// anything else. /auth/password and /auth/me stay available, as they're outside this router.
admin.use((req, res, next) => {
  if (Number(req.user.must_change_password)) return next(new HttpError(403, 'Please change your temporary password first (My account).'))
  next()
})

admin.get('/overview', async (req, res) => {
  const n = async (sql, args = []) => Number((await one(sql, args)).n)
  const counts = {}
  for (const t of Object.keys(RESOURCES)) counts[t] = await n(`SELECT COUNT(*) AS n FROM ${t}`)
  counts.unread = await n('SELECT COUNT(*) AS n FROM messages WHERE is_read = 0')
  counts.subscribers = await n('SELECT COUNT(*) AS n FROM subscribers')
  const drafts = {
    posts: await n('SELECT COUNT(*) AS n FROM posts WHERE published = 0'),
    gallery: await n('SELECT COUNT(*) AS n FROM gallery WHERE published = 0'),
    programs: await n('SELECT COUNT(*) AS n FROM programs WHERE published = 0'),
  }

  // Daily totals for the last 30 days (UTC), plus the 30 days before that for comparison
  const days = 30
  const daily = async (table) => {
    const rows = await q(`SELECT DATE(created_at) AS d, COUNT(*) AS n FROM ${table} WHERE created_at >= UTC_DATE() - INTERVAL ${days - 1} DAY GROUP BY DATE(created_at)`)
    const map = new Map(rows.map((r) => [String(r.d).slice(0, 10), Number(r.n)]))
    const out = []
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)
      out.push({ date: d, count: map.get(d) || 0 })
    }
    return out
  }
  const previous = (table) => n(`SELECT COUNT(*) AS n FROM ${table} WHERE created_at >= UTC_DATE() - INTERVAL ${days * 2 - 1} DAY AND created_at < UTC_DATE() - INTERVAL ${days - 1} DAY`)
  const trends = {
    messages: { series: await daily('messages'), previous: await previous('messages') },
    subscribers: { series: await daily('subscribers'), previous: await previous('subscribers') },
    stories: { series: await daily('posts'), previous: await previous('posts') },
  }

  // What the team has been doing (admins see everything; editors see content changes)
  const isAdmin = req.user.role === 'admin'
  const recent_activity = await q(`SELECT id, created_at, actor_name, actor_email, action, category, outcome, entity_type, entity_id, summary FROM audit_log ${isAdmin ? '' : "WHERE category = 'content'"} ORDER BY id DESC LIMIT 8`)

  res.json({
    counts, drafts, trends, recent_activity,
    recent_messages: await q('SELECT * FROM messages ORDER BY id DESC LIMIT 5'),
    recent_posts: await q('SELECT id,title,slug,category,image,published,published_at FROM posts ORDER BY id DESC LIMIT 5'),
  })
})

admin.get('/settings', async (req, res) => res.json(await getSettings()))
admin.put('/settings', async (req, res) => {
  const before = await getSettings()
  const keys = []
  for (const [k, v] of Object.entries(req.body || {})) {
    if (SETTING_KEYS.includes(k)) { await run('INSERT INTO settings (`key`, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)', [k, JSON.stringify(v)]); keys.push(k) }
  }
  const after = await getSettings()
  const changes = diff(before, after, keys)
  if (changes) {
    const sections = [...new Set(Object.keys(changes).map((p) => p.split('.')[0]))]
    await audit(req, {
      action: 'settings.update', category: 'settings', entity: { type: 'settings', id: sections.join(','), label: `Pages & Settings: ${sections.join(', ')}` },
      summary: `Updated site settings: ${sections.join(', ')} (${Object.keys(changes).length} change${Object.keys(changes).length === 1 ? '' : 's'})`, changes,
    })
  }
  res.json(after)
})

admin.get('/messages', async (req, res) => {
  const rows = req.query.type
    ? await q('SELECT * FROM messages WHERE type = ? ORDER BY id DESC', [String(req.query.type)])
    : await q('SELECT * FROM messages ORDER BY id DESC')
  res.json(rows)
})
const messageLabel = (m) => `${m.name}${m.subject ? `: ${m.subject}` : ''}`.slice(0, 250)
admin.put('/messages/:id', async (req, res) => {
  const m = (await one('SELECT * FROM messages WHERE id = ?', [Number(req.params.id)])) || fail(404, 'Message not found.')
  const value = req.body?.is_read ? 1 : 0
  await run('UPDATE messages SET is_read = ? WHERE id = ?', [value, m.id])
  if (Number(m.is_read) !== value) {
    await audit(req, { action: value ? 'messages.read' : 'messages.unread', category: 'messages', entity: { type: 'messages', id: m.id, label: messageLabel(m) }, summary: `Marked ${m.type} message from ${m.name} as ${value ? 'read' : 'unread'}`, changes: diff({ is_read: m.is_read }, { is_read: value }) })
  }
  res.json({ ok: true })
})
admin.delete('/messages/:id', async (req, res) => {
  const m = (await one('SELECT * FROM messages WHERE id = ?', [Number(req.params.id)])) || fail(404, 'Message not found.')
  await run('DELETE FROM messages WHERE id = ?', [m.id])
  await audit(req, { action: 'messages.delete', category: 'messages', entity: { type: 'messages', id: m.id, label: messageLabel(m) }, summary: `Deleted ${m.type} message from ${m.name}`, meta: { deleted: snapshot(m, { full: true }) } })
  res.json({ ok: true })
})

// Newsletter subscribers
admin.get('/subscribers', async (req, res) => res.json(await q('SELECT * FROM subscribers ORDER BY id DESC')))
admin.get('/subscribers/export', async (req, res) => {
  const rows = await q('SELECT email, name, source, created_at FROM subscribers ORDER BY id')
  const cell = (v) => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"` }
  const csv = [['Email', 'Name', 'Source', 'Signed up (UTC)'], ...rows.map((r) => [r.email, r.name, r.source, r.created_at instanceof Date ? r.created_at.toISOString().slice(0, 19).replace('T', ' ') : r.created_at])]
    .map((r) => r.map(cell).join(',')).join('\r\n')
  await audit(req, { action: 'subscribers.export', category: 'subscribers', summary: `Exported ${rows.length} newsletter subscriber${rows.length === 1 ? '' : 's'}`, meta: { count: rows.length } })
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv"`)
  res.send(BOM + csv)
})
admin.delete('/subscribers/:id', async (req, res) => {
  const s = (await one('SELECT * FROM subscribers WHERE id = ?', [Number(req.params.id)])) || fail(404, 'Subscriber not found.')
  await run('DELETE FROM subscribers WHERE id = ?', [s.id])
  await audit(req, { action: 'subscribers.delete', category: 'subscribers', entity: { type: 'subscribers', id: s.id, label: s.email }, summary: `Removed ${s.email} from the newsletter list`, meta: { deleted: snapshot(s, { full: true }) } })
  res.json({ ok: true })
})

// Image uploads: checked by file signature, stored in MySQL
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxUploadBytes, files: 1 } })
admin.post('/upload', (req, res, next) => {
  upload.single('file')(req, res, async (err) => {
    if (err) return next(new HttpError(400, err.code === 'LIMIT_FILE_SIZE' ? `Image is larger than ${config.maxUploadBytes / 1048576} MB.` : 'Upload failed.'))
    try {
      const f = req.file || fail(400, 'No file received.')
      const ext = detectImage(f.buffer) || fail(400, 'Only JPG, PNG, WEBP or GIF images are allowed.')
      const url = await saveFile(newUploadPath(f.originalname, ext), f.buffer, mimeFor(ext))
      await audit(req, { action: 'files.upload', category: 'files', entity: { type: 'files', id: url.split('/uploads/')[1], label: f.originalname }, summary: `Uploaded image ${f.originalname} (${Math.round(f.size / 1024)} KB)`, meta: { url, name: f.originalname, size: f.size, mime: mimeFor(ext), kind: 'image' } })
      res.json({ url })
    } catch (e) { next(e) }
  })
})

// Files for stories and pages: images, documents (PDF, Word, Excel, PowerPoint, text/CSV), video and audio.
// Checked by content, never by name alone; HTML, SVG and scripts are refused.
admin.post('/files', (req, res, next) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      return next(new HttpError(400, err.code === 'LIMIT_FILE_SIZE'
        ? `File is larger than ${config.maxUploadBytes / 1048576} MB. For long videos, upload them to YouTube or Facebook and paste the link instead.`
        : 'Upload failed.'))
    }
    try {
      const f = req.file || fail(400, 'No file received.')
      const name = Buffer.from(f.originalname, 'latin1').toString('utf8') // multer reads names as latin1
      const ext = detectFile(f.buffer, name)
        || fail(400, "This file type isn't supported. Use images, PDF, Word, Excel, PowerPoint, text/CSV, MP4/WebM video or MP3/M4A audio.")
      const url = await saveFile(newUploadPath(name, ext), f.buffer, mimeFor(ext))
      await audit(req, { action: 'files.upload', category: 'files', entity: { type: 'files', id: url.split('/uploads/')[1], label: name }, summary: `Uploaded ${kindOf(ext)} ${name} (${f.size < 1048576 ? `${Math.round(f.size / 1024)} KB` : `${(f.size / 1048576).toFixed(1)} MB`})`, meta: { url, name, size: f.size, mime: mimeFor(ext), kind: kindOf(ext) } })
      res.json({ url, name, size: f.size, mime: mimeFor(ext), kind: kindOf(ext), ext })
    } catch (e) { next(e) }
  })
})
admin.get('/files/limits', (req, res) => res.json({ maxUploadMb: config.maxUploadBytes / 1048576 }))

admin.get('/users', requireAdmin, async (req, res) => res.json(await q(`
  SELECT u.id, u.name, u.email, u.role, u.is_active, u.must_change_password, u.last_login_at, u.created_at,
    u.login_count, (u.last_seen_at > NOW() - INTERVAL 5 MINUTE) AS active_now,
    t.id AS team_id, t.role AS team_role, t.published AS team_published,
    (SELECT COUNT(*) FROM tokens k WHERE k.user_id = u.id AND k.expires_at > ?) AS sessions
  FROM users u LEFT JOIN team t ON t.user_id = u.id ORDER BY u.is_active DESC, u.name`, [Math.floor(Date.now() / 1000)])))

// Names only (no emails) for the "Linked CMS account" picker in the Team editor; any signed-in user
admin.get('/users/options', async (req, res) => res.json(await q(`
  SELECT u.id, u.name, t.id AS team_id FROM users u LEFT JOIN team t ON t.user_id = u.id ORDER BY u.name`)))

// Create a user. Leave the password empty to generate a temporary one (returned once).
admin.post('/users', requireAdmin, async (req, res) => {
  const b = req.body || {}
  const email = cleanEmail(b.email)
  const password = String(b.password ?? '') || tempPassword()
  checkPasswordStrength(password)
  if (await one('SELECT id FROM users WHERE email = ?', [email])) fail(400, 'A user with that email already exists.')
  const name = str(b.name, 120) || email
  const role = ROLES.includes(b.role) ? b.role : 'editor'
  const r = await run('INSERT INTO users (name,email,password_hash,role,must_change_password) VALUES (?,?,?,?,1)',
    [name, email, hashPassword(password), role])
  const teamId = b.team ? await addToTeam(r.insertId, name, b.team) : null
  await audit(req, {
    action: 'users.create', category: 'users', entity: { type: 'users', id: r.insertId, label: name },
    summary: `Added ${ROLE_NAME[role]} ${name} (${email})${teamId ? ' and put them on the Team' : ''}`,
    changes: diff({}, { name, email, role, is_active: 1, must_change_password: 1 }),
    meta: { password: b.password ? 'set by admin' : 'generated temporary password', team_card_id: teamId, team_role: b.team?.role || null },
  })
  res.status(201).json({ ok: true, id: r.insertId, temp_password: b.password ? undefined : password })
})

// Edit a user: name, email, role, active. Guards against locking everyone out.
admin.put('/users/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id)
  const user = (await one('SELECT * FROM users WHERE id = ?', [id])) || fail(404, 'User not found.')
  const b = req.body || {}
  const self = id === req.user.id
  const next = {
    name: 'name' in b ? str(b.name, 120) : user.name,
    email: 'email' in b ? cleanEmail(b.email) : user.email,
    role: 'role' in b ? (ROLES.includes(b.role) ? b.role : fail(400, 'Unknown role.')) : user.role,
    is_active: 'is_active' in b ? (b.is_active ? 1 : 0) : Number(user.is_active),
  }
  if (!next.name) fail(400, 'Please enter a name.')
  if (self && next.role !== user.role) fail(400, 'You cannot change your own role. Ask another admin.')
  if (self && !next.is_active) fail(400, 'You cannot disable your own account.')
  const losingAdmin = user.role === 'admin' && Number(user.is_active) && (next.role !== 'admin' || !next.is_active)
  if (losingAdmin && (await activeAdmins(id)) === 0) fail(400, 'This is the only active admin. Make someone else an admin first.')
  if (next.email !== user.email && (await one('SELECT id FROM users WHERE email = ? AND id <> ?', [next.email, id]))) fail(400, 'Another user already has that email.')

  await syncTeamName(id, next.name)
  await run('UPDATE users SET name = ?, email = ?, role = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [next.name, next.email, next.role, next.is_active, id])
  const ended = !next.is_active ? (await run('DELETE FROM tokens WHERE user_id = ?', [id])).affectedRows : 0 // disabling signs them out now
  const changes = diff({ name: user.name, email: user.email, role: user.role, is_active: Number(user.is_active) }, next)
  if (changes) {
    const wasActive = !!Number(user.is_active)
    const [action, summary] = wasActive && !next.is_active ? ['users.disable', `Disabled ${next.name}'s account${ended ? ` and ended ${ended} session${ended === 1 ? '' : 's'}` : ''}`]
      : !wasActive && next.is_active ? ['users.enable', `Enabled ${next.name}'s account again`]
      : changes.role ? ['users.role_change', `Changed ${next.name}'s role from ${ROLE_NAME[user.role]} to ${ROLE_NAME[next.role]}`]
      : ['users.update', `Edited ${next.name}'s account (${Object.keys(changes).join(', ')})`]
    await audit(req, { action, category: 'users', entity: { type: 'users', id, label: next.name }, summary, changes, meta: ended ? { sessions_ended: ended } : null })
  }
  res.json({ ok: true })
})

// Reset a password: generates a temporary one (shown once), forces a change, signs the user out.
admin.post('/users/:id/reset-password', requireAdmin, async (req, res) => {
  const id = Number(req.params.id)
  if (id === req.user.id) fail(400, 'Use “My account” to change your own password.')
  const target = (await one('SELECT id, name FROM users WHERE id = ?', [id])) || fail(404, 'User not found.')
  const password = tempPassword()
  await run('UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [hashPassword(password), id])
  const ended = await run('DELETE FROM tokens WHERE user_id = ?', [id])
  await audit(req, { action: 'users.reset_password', category: 'users', entity: { type: 'users', id, label: target.name }, summary: `Reset ${target.name}'s password (temporary password issued)`, meta: { sessions_ended: ended.affectedRows } })
  res.json({ ok: true, temp_password: password })
})

// Sign a user out on every device (e.g. a lost phone or someone leaving)
admin.post('/users/:id/sign-out', requireAdmin, async (req, res) => {
  const id = Number(req.params.id)
  const target = (await one('SELECT id, name FROM users WHERE id = ?', [id])) || fail(404, 'User not found.')
  const keep = id === req.user.id ? hashToken(tokenFrom(req)) : ''
  const r = await run('DELETE FROM tokens WHERE user_id = ? AND token_hash <> ?', [id, keep])
  await audit(req, { action: 'users.sign_out', category: 'users', entity: { type: 'users', id, label: target.name }, summary: `Signed ${id === req.user.id ? 'out their other devices' : `${target.name} out everywhere`} (${r.affectedRows} session${r.affectedRows === 1 ? '' : 's'})`, meta: { sessions_ended: r.affectedRows } })
  res.json({ ok: true, ended: r.affectedRows })
})

// ---------- Team ↔ users ----------
// A user is "on the Team" when a team card is linked to their account (team.user_id).
async function addToTeam(userId, name, opts = {}) {
  if (await one('SELECT id FROM team WHERE user_id = ?', [userId])) fail(400, 'This user is already on the Team.')
  if (opts.team_id) {
    // Link an existing card (e.g. one created before the person had an account)
    const card = (await one('SELECT id, user_id FROM team WHERE id = ?', [Number(opts.team_id)])) || fail(404, 'Team card not found.')
    if (card.user_id) fail(400, 'That team card is already linked to another account.')
    await run('UPDATE team SET user_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [userId, card.id])
    return card.id
  }
  const { next } = await one('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM team')
  const r = await run('INSERT INTO team (user_id, name, role, bio, photo, sort_order, published) VALUES (?,?,?,?,?,?,?)',
    [userId, str(name, MAXLEN.name), str(opts.role, MAXLEN.role), '', '', next, opts.published === 0 ? 0 : 1])
  return r.insertId
}

admin.post('/users/:id/team', requireAdmin, async (req, res) => {
  const user = (await one('SELECT id, name FROM users WHERE id = ?', [Number(req.params.id)])) || fail(404, 'User not found.')
  const teamId = await addToTeam(user.id, user.name, req.body || {})
  const card = await one('SELECT * FROM team WHERE id = ?', [teamId])
  await audit(req, { action: 'users.team_add', category: 'users', entity: { type: 'users', id: user.id, label: user.name }, summary: `Put ${user.name} on the Team${req.body?.team_id ? ' (linked an existing card)' : ''}${card.role ? ` as ${card.role}` : ''}`, meta: { team_card_id: teamId, linked_existing: !!req.body?.team_id, team_role: card.role || null } })
  res.status(201).json(card)
})

// Remove from Team: deletes the user's team card (the account itself is untouched).
// To keep a card but unlink it, edit the card and clear "Linked CMS account".
admin.delete('/users/:id/team', requireAdmin, async (req, res) => {
  const card = (await one('SELECT t.*, u.name AS user_name FROM team t JOIN users u ON u.id = t.user_id WHERE t.user_id = ?', [Number(req.params.id)])) || fail(404, 'This user is not on the Team.')
  await run('DELETE FROM team WHERE id = ?', [card.id])
  await audit(req, { action: 'users.team_remove', category: 'users', entity: { type: 'users', id: card.user_id, label: card.user_name }, summary: `Removed ${card.user_name} from the Team (team card deleted)`, meta: { deleted_card: snapshot(card) } })
  res.json({ ok: true })
})

/** Validate a team card's user_id: the account must exist and not be linked to another card. */
async function checkTeamUser(userId, ignoreTeamId = null) {
  if (userId == null) return
  if (!(await one('SELECT id FROM users WHERE id = ?', [userId]))) fail(400, 'That user account no longer exists.')
  const other = await one('SELECT id FROM team WHERE user_id = ? AND id <> ?', [userId, ignoreTeamId ?? 0])
  if (other) fail(400, 'That account is already linked to another team card.')
}
admin.delete('/users/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id)
  if (id === req.user.id) fail(400, 'You cannot delete your own account.')
  const user = (await one('SELECT * FROM users WHERE id = ?', [id])) || fail(404, 'User not found.')
  if (user.role === 'admin' && Number(user.is_active) && (await activeAdmins(id)) === 0) fail(400, 'You cannot delete the only active admin.')
  const card = await one('SELECT id, name FROM team WHERE user_id = ?', [id])
  await run('DELETE FROM users WHERE id = ?', [id]) // sessions cascade; a linked team card stays, unlinked
  await audit(req, { action: 'users.delete', category: 'users', entity: { type: 'users', id, label: user.name }, summary: `Deleted ${ROLE_NAME[user.role] || user.role} ${user.name} (${user.email})${card ? '; their team card stays, unlinked' : ''}`, meta: { deleted: snapshot(user), team_card_kept: card?.id || null } })
  res.json({ ok: true })
})

// ---------- Audit log ----------
// Admins see everything; any signed-in user can see the history of a content item (posts, gallery…).
const AUDIT_LIST_COLS = `id, created_at, actor_id, actor_name, actor_email, actor_role, action, category, outcome,
  entity_type, entity_id, entity_label, summary, ip, user_agent, method, path, session_ref, request_id,
  (changes IS NOT NULL) AS has_changes, (metadata IS NOT NULL) AS has_metadata`
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))

function auditFilter(qs = {}) {
  const where = []
  const args = []
  const add = (sql, ...vals) => { where.push(sql); args.push(...vals) }
  if (qs.q) { const like = `%${str(qs.q, 100)}%`; add('(summary LIKE ? OR actor_name LIKE ? OR actor_email LIKE ? OR entity_label LIKE ? OR ip LIKE ? OR action LIKE ?)', like, like, like, like, like, like) }
  if (qs.category) add('category = ?', str(qs.category, 20))
  if (qs.action) add('action = ?', str(qs.action, 60))
  if (qs.outcome) add('outcome = ?', str(qs.outcome, 10))
  if (qs.actor) add('actor_id = ?', Number(qs.actor))
  if (qs.entity_type) add('entity_type = ?', str(qs.entity_type, 40))
  if (qs.entity_id) add('entity_id = ?', str(qs.entity_id, 64))
  if (qs.session) add('session_ref = ?', str(qs.session, 16))
  if (qs.ip) add('ip = ?', str(qs.ip, 45))
  if (isDate(qs.from)) add('created_at >= ?', `${qs.from} 00:00:00`)
  if (isDate(qs.to)) add('created_at < DATE_ADD(?, INTERVAL 1 DAY)', `${qs.to} 00:00:00`)
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', args }
}
const parseEntry = (r) => r && ({ ...r, changes: r.changes ? JSON.parse(r.changes) : null, metadata: r.metadata ? JSON.parse(r.metadata) : null })

admin.get('/audit', requireAdmin, async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1)
  const limit = Math.min(200, Math.max(10, parseInt(req.query.limit) || 50))
  const f = auditFilter(req.query)
  const { n: total } = await one(`SELECT COUNT(*) AS n FROM audit_log ${f.sql}`, f.args)
  const items = await q(`SELECT ${AUDIT_LIST_COLS} FROM audit_log ${f.sql} ORDER BY id DESC LIMIT ? OFFSET ?`, [...f.args, limit, (page - 1) * limit])
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) })
})

admin.get('/audit/stats', requireAdmin, async (req, res) => {
  const day = 'created_at > UTC_TIMESTAMP(3) - INTERVAL 1 DAY'
  res.json(await one(`SELECT
    COUNT(*) AS total,
    SUM(${day}) AS last_24h,
    SUM(${day} AND action = 'auth.login') AS sign_ins_24h,
    SUM(${day} AND action IN ('auth.login_failed', 'auth.login_locked', 'auth.login_disabled')) AS failed_sign_ins_24h,
    SUM(${day} AND outcome = 'denied') AS denied_24h,
    SUM(${day} AND category = 'content') AS content_changes_24h,
    MIN(created_at) AS oldest
    FROM audit_log`))
})

admin.get('/audit/facets', requireAdmin, async (req, res) => res.json({
  actors: await q(`SELECT actor_id AS id, MAX(actor_name) AS name, MAX(actor_email) AS email, COUNT(*) AS n FROM audit_log
    WHERE actor_id IS NOT NULL GROUP BY actor_id ORDER BY name`),
  actions: await q('SELECT action, category, COUNT(*) AS n FROM audit_log GROUP BY action, category ORDER BY category, action'),
  entity_types: await q('SELECT entity_type, COUNT(*) AS n FROM audit_log WHERE entity_type IS NOT NULL GROUP BY entity_type ORDER BY entity_type'),
  retention_days: config.auditRetentionDays,
}))

admin.get('/audit/verify', requireAdmin, async (req, res) => {
  const result = await verifyChain()
  await audit(req, {
    action: 'audit.verify', category: 'audit', outcome: result.ok ? 'success' : 'failure',
    summary: result.ok ? `Checked audit log integrity: ${result.checked} entries intact` : `Audit log integrity check FAILED at entry #${result.brokenAt}`, meta: result,
  })
  res.json(result)
})

// CSV for Excel / Google Sheets. Cells starting with = + - @ are prefixed with ' (no formula injection).
admin.get('/audit/export', requireAdmin, async (req, res) => {
  const f = auditFilter(req.query)
  const rows = await q(`SELECT * FROM audit_log ${f.sql} ORDER BY id DESC LIMIT 50000`, f.args)
  const cols = ['id', 'created_at', 'actor_name', 'actor_email', 'actor_role', 'action', 'category', 'outcome', 'entity_type', 'entity_id',
    'entity_label', 'summary', 'changes', 'metadata', 'ip', 'user_agent', 'method', 'path', 'session_ref', 'request_id', 'hash']
  const cell = (v) => {
    let s = v === null || v === undefined ? '' : String(v)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = `﻿${[cols.map((c) => (c === 'created_at' ? 'time_utc' : c)).join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n')}\r\n`
  const filters = Object.fromEntries(Object.entries(req.query).filter(([, v]) => v))
  await audit(req, { action: 'audit.export', category: 'audit', summary: `Exported ${rows.length} audit log entr${rows.length === 1 ? 'y' : 'ies'} to CSV`, meta: { rows: rows.length, filters } })
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="ecolive-audit-log-${new Date().toISOString().slice(0, 10)}.csv"`)
  res.send(csv)
})

// History of one content item, e.g. /admin/audit/entity/posts/12
admin.get('/audit/entity/:type/:id', async (req, res) => {
  const type = req.params.type
  if (!(type in RESOURCES) && req.user.role !== 'admin') fail(403, 'Only administrators can do this.')
  const rows = await q(`SELECT ${AUDIT_LIST_COLS}, changes FROM audit_log WHERE entity_type = ? AND entity_id = ? ORDER BY id DESC LIMIT 200`,
    [str(type, 40), str(req.params.id, 64)])
  res.json(rows.map((r) => ({ ...r, changes: r.changes ? JSON.parse(r.changes) : null })))
})

admin.get('/audit/:id', requireAdmin, async (req, res) => {
  const row = parseEntry(await one('SELECT * FROM audit_log WHERE id = ?', [Number(req.params.id)])) || fail(404, 'Entry not found.')
  // Neighbouring entries from the same sign-in session, for context
  row.session_entries = row.session_ref
    ? await q(`SELECT id, created_at, action, outcome, summary FROM audit_log WHERE session_ref = ? AND id <> ? ORDER BY ABS(CAST(id AS SIGNED) - ?) LIMIT 10`, [row.session_ref, row.id, row.id])
    : []
  res.json(row)
})

// Generic CRUD for each content type
for (const [name, def] of Object.entries(RESOURCES)) {
  const pick = (body) => {
    const data = {}
    for (const f of def.fields) {
      if (!(f in body)) continue
      if (['sort_order', 'published'].includes(f)) data[f] = parseInt(body[f]) || 0
      else if (f === 'user_id') data[f] = parseInt(body[f]) || null
      else if (f === 'published_at') { if (str(body[f])) data[f] = toDateTime(body[f]) }
      else data[f] = str(body[f], MAXLEN[f] || 100000)
    }
    return data
  }
  const getOne = (id) => one(`SELECT * FROM ${name} WHERE id = ?`, [id])

  admin.get(`/${name}`, async (req, res) => res.json(await q(def.adminList || `SELECT * FROM ${name} ORDER BY ${def.order}`)))
  admin.get(`/${name}/:id`, async (req, res) => res.json((await getOne(Number(req.params.id))) || fail(404, 'Not found')))

  admin.post(`/${name}`, async (req, res) => {
    const data = pick(req.body || {})
    if (!data[def.required]) fail(400, `${def.required[0].toUpperCase()}${def.required.slice(1)} is required.`)
    for (const f of TEXT_DEFAULTS) if (def.fields.includes(f) && !(f in data)) data[f] = ''
    if ('user_id' in data) await checkTeamUser(data.user_id)
    if (def.slug) data.slug = await uniqueSlug(name, data[def.slug])
    const cols = Object.keys(data)
    const r = await run(`INSERT INTO ${name} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, Object.values(data))
    const row = await getOne(r.insertId)
    await audit(req, {
      action: 'content.create', category: 'content', entity: { type: name, id: row.id, label: labelOf(row) },
      summary: `Created ${NOUN[name]} “${labelOf(row)}”${'published' in row ? (Number(row.published) ? ' (published)' : ' (draft)') : ''}`,
      changes: diff({}, row, [...def.fields, ...(def.slug ? ['slug'] : [])]),
    })
    res.status(201).json(row)
  })

  admin.put(`/${name}/:id`, async (req, res) => {
    const id = Number(req.params.id)
    const before = (await getOne(id)) || fail(404, 'Not found')
    const data = pick(req.body || {})
    if (def.required in data && !data[def.required]) fail(400, `${def.required[0].toUpperCase()}${def.required.slice(1)} is required.`)
    if ('user_id' in data) await checkTeamUser(data.user_id, id)
    if (def.slug && data[def.slug]) data.slug = await uniqueSlug(name, data[def.slug], id)
    const cols = Object.keys(data)
    if (cols.length) {
      await run(`UPDATE ${name} SET ${cols.map((c) => `${c} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...Object.values(data), id])
    }
    const after = await getOne(id)
    const changes = diff(before, after, [...def.fields, ...(def.slug ? ['slug'] : [])])
    if (changes) {
      const label = labelOf(after)
      const fields = Object.keys(changes)
      const pub = changes.published && fields.length === 1
      const [action, summary] = pub
        ? [Number(after.published) ? 'content.publish' : 'content.unpublish', `${Number(after.published) ? 'Published' : 'Unpublished'} ${NOUN[name]} “${label}”`]
        : ['content.update', `Edited ${NOUN[name]} “${label}” (${fields.join(', ')})${changes.published ? (Number(after.published) ? ' and published it' : ' and unpublished it') : ''}`]
      await audit(req, { action, category: 'content', entity: { type: name, id, label }, summary, changes })
    }
    res.json(after)
  })

  admin.delete(`/${name}/:id`, async (req, res) => {
    const row = (await getOne(Number(req.params.id))) || fail(404, 'Not found')
    await run(`DELETE FROM ${name} WHERE id = ?`, [row.id])
    // The full item is kept in the log, so a deleted story can be recovered by hand if needed
    await audit(req, { action: 'content.delete', category: 'content', entity: { type: name, id: row.id, label: labelOf(row) }, summary: `Deleted ${NOUN[name]} “${labelOf(row)}”`, meta: { deleted: snapshot(row, { full: true }) } })
    res.json({ ok: true })
  })
}

// Wrap every handler so thrown errors (including async ones) reach the error handler
for (const router of [api, admin]) {
  for (const layer of router.stack) {
    if (layer.route) layer.route.stack.forEach((s) => { s.handle = wrap(s.handle) })
  }
}

api.use('/admin', admin)
api.use((req, res) => res.status(404).json({ error: 'Not found' }))
app.use('/api', api)

// ---------- Search engines and link previews ----------
const PAGES = ['/', '/about', '/programs', '/stories', '/gallery', '/get-involved', '/contact', '/privacy', '/safeguarding']
const siteOrigin = (req) => `${req.protocol}://${req.get('host')}`
const xmlEsc = (t) => String(t ?? '').replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]))
const isoDate = (d) => (d instanceof Date && !isNaN(d) ? d.toISOString().slice(0, 10) : '')

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /api/', '', `Sitemap: ${siteOrigin(req)}/sitemap.xml`, ''].join('\n'))
})

app.get('/sitemap.xml', wrap(async (req, res) => {
  const base = siteOrigin(req)
  const urls = PAGES.map((p) => ({ loc: base + p }))
  if (dbReady) {
    for (const r of await q('SELECT slug, updated_at FROM programs WHERE published = 1 ORDER BY sort_order, id')) urls.push({ loc: `${base}/programs/${r.slug}`, lastmod: isoDate(r.updated_at) })
    for (const r of await q('SELECT slug, updated_at FROM posts WHERE published = 1 ORDER BY published_at DESC')) urls.push({ loc: `${base}/stories/${r.slug}`, lastmod: isoDate(r.updated_at) })
  }
  const body = urls.map((u) => `  <url><loc>${xmlEsc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`)
  res.type('application/xml').setHeader('Cache-Control', 'public, max-age=3600')
  res.send(['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...body, '</urlset>', ''].join('\n'))
}))

// Link previews (WhatsApp, Facebook, X...) read the HTML without running the app, so the title,
// description and picture of each page, story and program are written into index.html here.
const PAGE_META = {
  '/about': ['About Us', 'Who we are: a community environmental organisation working with rural communities in Kenya’s arid and semi-arid lands.'],
  '/programs': ['What We Do', 'Mangrove restoration, tree planting, green livelihoods, environmental education and clean coasts across Kenya.'],
  '/stories': ['Stories & News', 'News, events and stories from Ecolive Kenya.'],
  '/gallery': ['Gallery', 'Photos from our planting days, clean-ups and community work.'],
  '/get-involved': ['Get Involved', 'Volunteer, partner with us or donate to restore nature and improve livelihoods.'],
  '/contact': ['Contact Us', 'Get in touch with Ecolive Kenya in Kenya.'],
  '/privacy': ['Privacy Policy', 'How Ecolive Kenya collects, uses and protects your personal information.'],
  '/safeguarding': ['Safeguarding', 'How Ecolive Kenya keeps children, young people and communities safe.'],
}
const htmlEsc = (t) => String(t ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]))
const plain = (html, max = 200) => {
  const t = noColorTags(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
  return t.length > max ? `${t.slice(0, max - 1)}…` : t
}
let indexHtml = null
async function pageMeta(urlPath) {
  const m = urlPath.match(/^\/(stories|programs)\/([^/]+)\/?$/)
  if (m && dbReady) {
    const table = m[1] === 'stories' ? 'posts' : 'programs'
    const row = await one(`SELECT title, ${table === 'posts' ? 'excerpt' : 'summary'} AS text, body, image FROM ${table} WHERE slug = ? AND published = 1`, [decodeURIComponent(m[2])])
    if (row) return { title: noColorTags(row.title), description: plain(row.text || row.body), image: row.image, type: 'article' }
  }
  const p = PAGE_META[urlPath.replace(/\/$/, '')]
  return p ? { title: p[0], description: p[1] } : null
}
function withMeta(html, meta, req) {
  const base = siteOrigin(req)
  const abs = (u) => (!u ? '' : /^https?:/.test(u) ? u : base + (u.startsWith('/') ? u : `/${u}`))
  const set = (out, attr, value) => out.replace(new RegExp(`(<meta ${attr} content=")[^"]*`), (_, a) => a + htmlEsc(value))
  let out = html
  // The default share picture in index.html is a relative path; previews need a full URL
  const img = (html.match(/<meta property="og:image" content="([^"]*)"/) || [])[1]
  if (img) out = set(out, 'property="og:image"', abs(img))
  if (meta) {
    out = out.replace(/<title>[^<]*<\/title>/, () => `<title>${htmlEsc(`${meta.title} | Ecolive Kenya`)}</title>`)
    out = set(out, 'name="description"', meta.description)
    out = set(out, 'property="og:title"', meta.title)
    out = set(out, 'property="og:description"', meta.description)
    if (meta.type) out = set(out, 'property="og:type"', meta.type)
    if (meta.image) out = set(out, 'property="og:image"', abs(meta.image))
  }
  return out.replace('</head>', () => `  <meta property="og:url" content="${htmlEsc(base + req.path)}" />\n    <meta name="twitter:card" content="summary_large_image" />\n  </head>`)
}

// ---------- Built React site ----------
if (fs.existsSync(path.join(config.publicDir, 'index.html'))) {
  app.use(express.static(config.publicDir, {
    index: false,
    setHeaders: (res, file) => { if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable') },
  }))
  app.get('*', wrap(async (req, res) => {
    const file = path.join(config.publicDir, 'index.html')
    const mtime = fs.statSync(file).mtimeMs // re-read after a new build is deployed
    if (!indexHtml || indexHtml.mtime !== mtime) indexHtml = { mtime, html: fs.readFileSync(file, 'utf8') }
    let meta = null
    try { meta = await pageMeta(req.path) } catch { /* fall back to the default tags */ }
    res.setHeader('Cache-Control', 'no-cache')
    res.type('html').send(withMeta(indexHtml.html, meta, req))
  }))
} else {
  app.get('/', (req, res) => res.send('API is running. Start the frontend with "npm run dev" in /frontend, or build it to serve it from here.'))
}

// ---------- Errors ----------
// Which audit category a CMS request path belongs to
function categoryOf(urlPath) {
  const seg = urlPath.replace(/^\/api\//, '').split('/')
  if (seg[0] === 'auth') return 'auth'
  const area = seg[1] || ''
  if (area in RESOURCES) return 'content'
  return { users: 'users', settings: 'settings', messages: 'messages', subscribers: 'subscribers', files: 'files', upload: 'files', audit: 'audit' }[area] || 'system'
}

app.use((err, req, res, _next) => {
  // Record refused or failed changes by signed-in users (e.g. "only active admin", invalid input, server errors).
  // Reads (GET) and "please log in" are not recorded; actions that already logged themselves set req.audited.
  const status = err instanceof HttpError ? err.status : err.type === 'entity.parse.failed' ? 400 : 500
  if (req.user && !req.audited && req.method !== 'GET' && status !== 401 && /^\/api\/(admin|auth)\//.test(req.originalUrl || '')) {
    const urlPath = req.originalUrl.split('?')[0]
    const area = categoryOf(urlPath)
    const id = (urlPath.match(/\/(\d+)(?:\/|$)/) || [])[1]
    const resource = urlPath.split('/')[3]
    audit(req, {
      action: status >= 500 ? 'system.error' : 'request.refused', category: area, outcome: status === 403 ? 'denied' : 'failure',
      entity: id ? { type: resource, id } : {},
      summary: status >= 500 ? `Server error during ${req.method} ${urlPath}` : `Refused ${req.method} ${urlPath}: ${err.message}`,
      meta: { status, error: err.message, body: safeBody(req.body) },
    })
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message })
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' })
  console.error('[ecolive]', err)
  res.status(500).json({ error: 'Server error. Please try again.' })
})

const server = app.listen(config.port, () => {
  console.log(`Ecolive Kenya server running on http://localhost:${config.port}`)
  initDb()
})
server.on('error', (err) => {
  if (err.code === 'EACCES' || err.code === 'EADDRINUSE') {
    const why = err.code === 'EADDRINUSE'
      ? 'another program is already using it'
      : 'Windows has reserved it (Hyper-V/WSL/Docker reserve port ranges; check with: netsh interface ipv4 show excludedportrange protocol=tcp)'
    console.error(`\n[ecolive] Can't start on port ${config.port}: ${why}.\n[ecolive] Fix: set a different PORT in server/.env (e.g. PORT=5180) and run again.\n`)
    process.exit(1)
  }
  throw err
})

// Close cleanly when the host stops/restarts the app
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => { server.close(() => pool.end().finally(() => process.exit(0))) })
}
