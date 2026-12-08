// Configuration. Values come from environment variables (set them in your hosting panel)
// or from a server/.env file. See .env.example.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// Minimal .env loader (no dependency; works on any Node version GoDaddy offers).
// Real environment variables always win over the file.
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (!m || m[1] in process.env) continue
    let v = m[2]
    if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1)
    else v = v.replace(/\s+#.*$/, '')
    process.env[m[1]] = v
  }
}
loadEnvFile(path.join(root, '.env'))

const env = process.env
// In the deploy package the built site sits in ./public; in the repo it is ../frontend/dist
const publicCandidates = [path.join(root, 'public'), path.resolve(root, '..', 'frontend', 'dist')]

export const config = {
  port: Number(env.PORT) || 4000,
  mysql: {
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT) || 3306,
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'ecolive',
    connectionLimit: Number(env.DB_POOL_SIZE) || 5, // shared hosting: keep this small
  },
  uploadUrl: '/api/uploads',
  maxUploadBytes: (Number(env.MAX_UPLOAD_MB) || 8) * 1024 * 1024,
  // Files are stored in MySQL in pieces of this size, so any max_allowed_packet (even 1 MB) works.
  fileChunkBytes: 256 * 1024,
  tokenTtlSeconds: 7 * 24 * 3600,
  // Audit log entries older than this many days are deleted daily. 0 = keep forever.
  auditRetentionDays: Math.max(0, Number(env.AUDIT_RETENTION_DAYS) || 0),
  // Keys the hash of stored login tokens (see auth.js). Change it to sign everyone out.
  sessionSecret: env.SESSION_SECRET || '',
  publicDir: env.PUBLIC_DIR || publicCandidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) || publicCandidates[0],
  seedImagesDir: path.join(root, 'seed', 'images'),
  // First admin account, created when the database is first set up.
  defaultAdmin: {
    name: 'Site Admin',
    email: (env.ADMIN_EMAIL || 'admin@ecolive254.org').toLowerCase(),
    password: env.ADMIN_PASSWORD || 'ChangeMe123!',
  },
}
