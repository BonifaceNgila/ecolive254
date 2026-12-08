// Password hashing (scrypt, built into Node) and login tokens.
import crypto from 'node:crypto'
import { config } from './config.js'

export function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  const hash = crypto.scryptSync(password, salt, 64)
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`
}

export function verifyPassword(password, stored) {
  const [scheme, saltHex, hashHex] = String(stored).split('$')
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false
  const expected = Buffer.from(hashHex, 'hex')
  const actual = crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), expected.length)
  return crypto.timingSafeEqual(expected, actual)
}

export const newToken = () => crypto.randomBytes(32).toString('hex')
// Login tokens are stored hashed. With SESSION_SECRET set, the hash is an HMAC keyed by it:
// a leaked database can't be used to check tokens, and changing the secret signs everyone out.
export const hashToken = (t) => (config.sessionSecret
  ? crypto.createHmac('sha256', config.sessionSecret).update(String(t)).digest('hex')
  : crypto.createHash('sha256').update(String(t)).digest('hex'))

/** Readable temporary password (no look-alike characters), e.g. for admin password resets. */
export function tempPassword(length = 12) {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789']
  const all = sets.join('')
  const chars = sets.map((s) => s[crypto.randomInt(s.length)])
  while (chars.length < length) chars.push(all[crypto.randomInt(all.length)])
  for (let i = chars.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]] }
  return chars.join('')
}
