// Audit logging.
//
//   await audit(req, { action: 'content.update', category: 'content', entity: { type, id, label },
//                      summary: 'Updated story “…”', changes: diff(before, after), meta: {...} })
//
// Every entry records the actor (snapshot), the request (IP, browser, method, path, session, request
// id), what changed (field-by-field before/after, long values clipped) and a SHA-256 hash chained to
// the previous entry. Writing an entry never makes the user's action fail: errors are only logged.
import crypto from 'node:crypto'
import { q, one, run, tx } from './db.js'

const MAX_VALUE = 4000 // characters kept per before/after value
const SECRET = /pass(word)?|token|secret|hash|cookie|authorization/i
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')

/** "2026-11-23 10:15:42.123" in UTC, the exact string MySQL gives back for DATETIME(3). */
const nowUtc = () => new Date().toISOString().replace('T', ' ').replace('Z', '')

/** Keep long values readable without storing whole documents twice. */
function clip(v) {
  if (v === undefined) return null
  if (v !== null && typeof v === 'object') v = JSON.stringify(v)
  if (typeof v === 'string' && v.length > MAX_VALUE) return { text: `${v.slice(0, MAX_VALUE)}…`, length: v.length, clipped: true }
  return v
}
const same = (a, b) => {
  const norm = (v) => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v))
  return norm(a) === norm(b)
}
const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/**
 * Field-by-field differences: { field: { from, to } }, or null when nothing changed.
 * Nested objects (settings) are compared deeply with dotted paths, e.g. "hero.title".
 * Secret-looking fields are never stored, only flagged as changed.
 */
export function diff(before = {}, after = {}, fields = null, prefix = '') {
  const out = {}
  const keys = fields || [...new Set([...Object.keys(before || {}), ...Object.keys(after || {})])]
  for (const k of keys) {
    const a = before?.[k]
    const b = after?.[k]
    const path = prefix ? `${prefix}.${k}` : k
    if (isPlain(a) && isPlain(b)) { Object.assign(out, diff(a, b, null, path) || {}); continue }
    if (same(a, b)) continue
    out[path] = SECRET.test(k) ? { from: '[hidden]', to: '[hidden]' } : { from: clip(a), to: clip(b) }
  }
  return Object.keys(out).length ? out : null
}

/**
 * A copy of a row that's safe to store (no secrets). Long values are clipped unless `full` is set,
 * which deletions use so that a deleted story or message can be recovered from the log.
 */
export function snapshot(row, { full = false } = {}) {
  if (!row) return null
  const out = {}
  for (const [k, v] of Object.entries(row)) if (!SECRET.test(k)) out[k] = full ? v : clip(v)
  return out
}

/** Request body with secrets removed, for refused / failed actions. */
export const safeBody = (body) => (isPlain(body) ? snapshot(body) : null)

// The fields that the hash covers, in a fixed order.
const HASHED = ['created_at', 'actor_id', 'actor_name', 'actor_email', 'actor_role', 'action', 'category', 'outcome',
  'entity_type', 'entity_id', 'entity_label', 'summary', 'changes', 'metadata', 'ip', 'user_agent', 'method', 'path',
  'session_ref', 'request_id']
const canonical = (row) => JSON.stringify(HASHED.map((k) => (row[k] === undefined || row[k] === null ? null : String(row[k]))))
export const rowHash = (prevHash, row) => sha256(`${prevHash}|${canonical(row)}`)

const cut = (v, n) => (v === undefined || v === null || v === '' ? null : String(v).slice(0, n))

/**
 * Write an audit entry.
 *  req      the Express request (actor and request details come from it); may be null for system events
 *  action   e.g. 'auth.login', 'content.update', 'users.role_change'
 *  category auth | content | users | settings | files | messages | security | system | audit
 *  outcome  success (default) | failure | denied
 *  entity   { type, id, label }
 *  actor    override (e.g. the user who just signed in, or a failed login's attempted email)
 */
export async function audit(req, { action, category, outcome = 'success', entity = {}, summary, changes = null, meta = null, actor }) {
  try {
    const who = actor !== undefined ? actor : req?.user
    const row = {
      created_at: nowUtc(),
      actor_id: who?.id ?? null,
      actor_name: cut(who?.name, 160),
      actor_email: cut(who?.email, 191),
      actor_role: cut(who?.role, 20),
      action: cut(action, 60),
      category: cut(category || String(action).split('.')[0], 20),
      outcome,
      entity_type: cut(entity.type, 40),
      entity_id: cut(entity.id, 64),
      entity_label: cut(entity.label, 255),
      summary: cut(summary || action, 500),
      changes: changes ? JSON.stringify(changes) : null,
      metadata: meta && Object.keys(meta).length ? JSON.stringify(meta) : null,
      ip: cut(req?.ip, 45),
      user_agent: cut(req?.get?.('User-Agent'), 500),
      method: cut(req?.method, 10),
      path: cut(req?.originalUrl?.split('?')[0], 255),
      session_ref: cut(req?.sessionRef, 16),
      request_id: cut(req?.requestId, 16),
    }
    // Serialise writers on the newest row so the chain has no forks; retry if two collide.
    for (let attempt = 0; ; attempt++) {
      try {
        await tx(async (conn) => {
          const last = await one('SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1 FOR UPDATE', [], conn)
          const prev = last?.hash || ''
          const cols = [...HASHED, 'prev_hash', 'hash']
          const values = [...HASHED.map((k) => row[k]), prev, rowHash(prev, row)]
          await run(`INSERT INTO audit_log (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, values, conn)
        })
        return
      } catch (e) {
        if (attempt < 3 && /deadlock|lock wait/i.test(e.message)) continue
        throw e
      }
    }
  } catch (e) {
    console.error('[audit] could not write entry:', action, e.message)
  }
}

/**
 * Re-compute the hash chain. Returns { ok, checked, firstId, lastId, brokenAt?, reason? }.
 * After old entries are purged the chain simply starts at the oldest remaining row.
 */
export async function verifyChain() {
  let prev = null
  let checked = 0
  let firstId = null
  let lastId = null
  let afterId = 0
  for (;;) {
    const rows = await q(`SELECT id, prev_hash, hash, ${HASHED.join(', ')} FROM audit_log WHERE id > ? ORDER BY id LIMIT 2000`, [afterId])
    if (!rows.length) break
    for (const r of rows) {
      if (firstId === null) firstId = r.id
      if (prev !== null && r.prev_hash !== prev) return { ok: false, checked, firstId, lastId, brokenAt: r.id, reason: 'An entry before this one was changed or removed.' }
      if (rowHash(r.prev_hash, r) !== r.hash) return { ok: false, checked, firstId, lastId, brokenAt: r.id, reason: 'This entry was changed after it was written.' }
      prev = r.hash
      lastId = r.id
      checked++
    }
    afterId = rows[rows.length - 1].id
  }
  return { ok: true, checked, firstId, lastId }
}

/** Delete entries older than `days` (0 = keep forever). Returns the number removed. */
export async function purgeOlderThan(days) {
  if (!days || days <= 0) return 0
  const r = await run('DELETE FROM audit_log WHERE created_at < UTC_TIMESTAMP(3) - INTERVAL ? DAY', [days])
  return r.affectedRows
}
