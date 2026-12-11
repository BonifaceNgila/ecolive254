// Move the old SQLite database (and uploaded files) into MySQL.
//
// Run this on your own computer (it needs Node 22.13+ to read SQLite):
//
//   npm run import-sqlite -- --out ecolive-data.sql
//       Writes a .sql file containing the schema, all content, users and images.
//       Import it on GoDaddy with cPanel > phpMyAdmin > Import. Any existing site data
//       in that database is REPLACED.
//
//   npm run import-sqlite -- --replace
//       Imports straight into the MySQL database configured in server/.env.
//       --replace is needed if that database already has content (it will be wiped first).
//
// Options:  --sqlite <file>   (default: data/ecolive.sqlite)
//           --uploads <dir>   (default: uploads)
//
// What it does:
//  - copies users (with their password hashes), settings, programs, posts, team, gallery,
//    partners, testimonials and messages, keeping their ids
//  - stores every file from uploads/ and the starter photos in MySQL
//  - rewrites old /images/ecolive/... links to /api/uploads/ecolive/... (photos now come from MySQL)
//  - login sessions are not copied: everyone signs in again once
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import mysql from 'mysql2'
import { root, config } from '../src/config.js'

const args = process.argv.slice(2)
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def }
const sqlitePath = path.resolve(root, opt('--sqlite', 'data/ecolive.sqlite'))
const uploadsDir = path.resolve(root, opt('--uploads', 'uploads'))
const outFile = opt('--out', null)
const replace = args.includes('--replace')

if (!fs.existsSync(sqlitePath)) { console.error(`SQLite database not found: ${sqlitePath}`); process.exit(1) }
let DatabaseSync
try { ({ DatabaseSync } = await import('node:sqlite')) } catch {
  console.error('Reading SQLite needs Node.js 22.13 or newer. Run this script on your computer, not on the host.')
  process.exit(1)
}

const { statements: SCHEMA } = await import('../src/migrations/001_initial_schema.js')
const { CREATE_MIGRATIONS_TABLE } = await import('../src/migrate.js')
const { detectImage, mimeFor, chunksOf } = await import('../src/files.js')

// Migrations whose effect this import already covers (schema + content)
const COVERED_MIGRATIONS = ['001_initial_schema', '002_seed_content']
// Insert order respects foreign keys
const TABLES = ['users', 'settings', 'programs', 'posts', 'team', 'gallery', 'partners', 'testimonials', 'messages']
const WIPE = ['file_chunks', 'files', 'tokens', ...TABLES]

const OLD_IMG = '/images/ecolive/'
const NEW_IMG = `${config.uploadUrl}/ecolive/`
const fix = (v) => (typeof v === 'string' ? v.split(OLD_IMG).join(NEW_IMG) : v)

function toDateTime(v) {
  if (v == null || v === '') return null
  const m = String(v).trim().match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(:\d{2})?)?/)
  return m ? `${m[1]} ${m[2] || '00:00'}${m[3] || ':00'}` : null
}

// ---------- read SQLite ----------
const sdb = new DatabaseSync(sqlitePath, { readOnly: true })
const data = {}
for (const t of TABLES) {
  data[t] = sdb.prepare(`SELECT * FROM ${t}`).all().map((r) => ({ ...r }))
}
sdb.close()
data.settings = data.settings.filter((r) => r.key !== 'content_version')

const DATE_COLS = new Set(['created_at', 'updated_at', 'published_at'])
for (const t of TABLES) {
  for (const row of data[t]) {
    for (const [k, v] of Object.entries(row)) {
      if (DATE_COLS.has(k)) row[k] = toDateTime(v) ?? (k === 'published_at' ? null : toDateTime(new Date().toISOString()))
      else if (v === null) row[k] = ['sort_order', 'published', 'is_read', 'must_change_password'].includes(k) ? 0 : ''
      else row[k] = fix(v)
    }
  }
}

// ---------- collect files ----------
const files = []
const walk = (dir, prefix) => {
  if (!fs.existsSync(dir)) return
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name)
    const rel = prefix ? `${prefix}/${e.name}` : e.name
    if (e.isDirectory()) walk(full, rel)
    else {
      const buf = fs.readFileSync(full)
      const ext = detectImage(buf)
      if (ext) files.push({ path: rel, buf, mime: mimeFor(ext) })
      else console.warn(`  skipped (not an image): ${rel}`)
    }
  }
}
walk(uploadsDir, '')
walk(config.seedImagesDir, 'ecolive')

const summary = () => [
  ...TABLES.map((t) => `  ${t.padEnd(13)} ${data[t].length}`),
  `  files         ${files.length} (${(files.reduce((s, f) => s + f.buf.length, 0) / 1048576).toFixed(1)} MB)`,
].join('\n')

const insertSql = (table, row) => mysql.format(`INSERT INTO ${table} (${Object.keys(row).map((c) => `\`${c}\``).join(',')}) VALUES (?)`, [Object.values(row)])

// ---------- mode 1: write a .sql file for phpMyAdmin ----------
if (outFile) {
  const out = fs.createWriteStream(path.resolve(process.cwd(), outFile))
  const w = (s) => out.write(`${s};\n`)
  out.write(`-- Ecolive Kenya: full site data for MySQL\n-- Generated ${new Date().toISOString()} from ${path.basename(sqlitePath)}\n`)
  out.write('-- Import with cPanel > phpMyAdmin > (select the database) > Import.\n-- WARNING: replaces any existing website data in the selected database.\n\n')
  w('SET NAMES utf8mb4')
  w("SET time_zone = '+00:00'")
  w('SET FOREIGN_KEY_CHECKS = 0')
  for (const s of SCHEMA) w(s)
  w(CREATE_MIGRATIONS_TABLE)
  for (const t of WIPE) w(`DELETE FROM ${t}`)
  for (const t of TABLES) for (const row of data[t]) w(insertSql(t, row))
  let fileId = 0
  for (const f of files) {
    fileId++
    const sha = crypto.createHash('sha256').update(f.buf).digest('hex')
    w(insertSql('files', { id: fileId, path: f.path, mime: f.mime, size: f.buf.length, sha256: sha }))
    chunksOf(f.buf, config.fileChunkBytes).forEach((part, seq) => w(insertSql('file_chunks', { file_id: fileId, seq, data: part })))
  }
  for (const id of COVERED_MIGRATIONS) w(mysql.format('INSERT IGNORE INTO schema_migrations (id) VALUES (?)', [id]))
  w('SET FOREIGN_KEY_CHECKS = 1')
  await new Promise((r) => out.end(r))
  console.log(`\nWrote ${outFile} (${(fs.statSync(path.resolve(process.cwd(), outFile)).size / 1048576).toFixed(1)} MB)\n${summary()}\n`)
  process.exit(0)
}

// ---------- mode 2: import straight into MySQL ----------
const { pool, tx } = await import('../src/db.js')
const { saveFile } = await import('../src/files.js')
const { migrate } = await import('../src/migrate.js')
try {
  for (const s of SCHEMA) await pool.query(s)
  await pool.query(CREATE_MIGRATIONS_TABLE)
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM users')
  if (n > 0 && !replace) {
    console.error(`\nThe MySQL database "${config.mysql.database}" already has data. Re-run with --replace to wipe it and import.\n`)
    process.exit(1)
  }
  await tx(async (conn) => {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0')
    for (const t of WIPE) await conn.query(`DELETE FROM ${t}`)
    for (const t of TABLES) for (const row of data[t]) await conn.query(insertSql(t, row))
    for (const f of files) await saveFile(f.path, f.buf, f.mime, conn)
    for (const id of COVERED_MIGRATIONS) await conn.query('INSERT IGNORE INTO schema_migrations (id) VALUES (?)', [id])
    await conn.query('SET FOREIGN_KEY_CHECKS = 1')
  })
  await migrate() // any newer migrations
  console.log(`\nImported into MySQL database "${config.mysql.database}":\n${summary()}\n`)
  await pool.end()
} catch (e) {
  console.error(`\nImport failed: ${e.message}\n`)
  await pool.end().catch(() => {})
  process.exit(1)
}
