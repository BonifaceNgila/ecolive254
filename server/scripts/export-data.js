// Export the whole website database (content, users, images, migration history) as SQL files
// that upload easily to GoDaddy (phpMyAdmin or similar import tools).
//
//   npm run export-data            -> server/export/  (reads the database in server/.env)
//   npm run export-data -- --max-mb 1   smaller parts (default 1 MB each)
//
// Produces:
//   01-structure-and-content.sql   all tables + all text content, users, settings (import FIRST)
//   02-images.sql, 03-images.sql…  the images, a few per file (import in order, after 01)
//   ecolive-data-all.sql          everything in one file (if your tool accepts large files)
//   ecolive-data-all.sql.zip      the same, zipped (phpMyAdmin accepts .zip)
//
// Why several small files: some hosting import tools reject big uploads or very long lines.
// Every line here is short (images are written in 24 KB pieces) and each part is a plain dump:
// no DEFINERs, no USE/CREATE DATABASE, no MariaDB-only syntax. Login sessions are not exported.
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import mysql from 'mysql2'
import { root, config } from '../src/config.js'
import { pool } from '../src/db.js'

const args = process.argv.slice(2)
const maxBytes = (Number(args[args.indexOf('--max-mb') + 1]) || 1) * 1024 * 1024
const outDir = path.join(root, 'export')
const PIECE = 24 * 1024 // bytes of image data per INSERT line (≈ 48 KB of hex text)
const SKIP_DATA = new Set(['tokens']) // sessions: never exported
const FILE_TABLES = new Set(['files', 'file_chunks'])

// Value -> SQL literal. Buffers become X'..'. Text with any non-ASCII character (–, ’, ✓, accents…)
// is written as _utf8mb4 X'..' so it arrives intact even if the import tool's connection
// isn't UTF-8 (otherwise "–" can be double-encoded into "â€“").
const lit = (v) => (typeof v === 'string' && /[^\x00-\x7f]/.test(v)
  ? `_utf8mb4 X'${Buffer.from(v, 'utf8').toString('hex')}'`
  : mysql.escape(v))
const insert = (table, row) => `INSERT INTO \`${table}\` (${Object.keys(row).map((c) => `\`${c}\``).join(', ')}) VALUES (${Object.values(row).map(lit).join(', ')});`

function header(title, part) {
  return [
    `-- Ecolive Kenya website database: ${title}`,
    `-- Exported ${new Date().toISOString().slice(0, 16)}Z from "${config.mysql.database}". ${part}`,
    '-- Contains password hashes: keep private.',
    '',
    'SET NAMES utf8mb4;',
    "SET time_zone = '+00:00';",
    'SET FOREIGN_KEY_CHECKS = 0;',
    '',
  ].join('\n')
}
const footer = '\nSET FOREIGN_KEY_CHECKS = 1;\n'

async function main() {
  fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(outDir, { recursive: true })

  const [tables] = await pool.query(
    "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME")
  const names = tables.map((t) => t.name)

  // ---------- part 01: structure + all non-file data ----------
  const p1 = [header('structure and content', 'Import this file FIRST. It replaces the website tables.')]
  const ddls = {}
  for (const t of names) {
    const [[row]] = await pool.query(`SHOW CREATE TABLE \`${t}\``)
    const ddl = row['Create Table']
      .replace(/ AUTO_INCREMENT=\d+/, '')
      .replace(/current_timestamp\(\)/gi, 'CURRENT_TIMESTAMP')
    ddls[t] = ddl
    p1.push(`DROP TABLE IF EXISTS \`${t}\`;`, `${ddl};`, '')
  }
  const counts = {}
  for (const t of names) {
    if (SKIP_DATA.has(t) || FILE_TABLES.has(t)) continue
    const [rows] = await pool.query(`SELECT * FROM \`${t}\``)
    counts[t] = rows.length
    for (const r of rows) p1.push(insert(t, r))
    if (rows.length) p1.push('')
  }
  const parts = [p1.join('\n') + footer]

  // ---------- parts 02+: images (a file's header and all its pieces always stay in one part) ----------
  const [files] = await pool.query('SELECT * FROM files ORDER BY id')
  let current = []
  let size = 0
  const flush = () => {
    if (!current.length) return
    const n = parts.length + 1
    parts.push(header(`images (part ${String(n).padStart(2, '0')})`, 'Import after 01, in number order.') + current.join('\n') + '\n' + footer)
    current = []
    size = 0
  }
  for (const f of files) {
    const [chunks] = await pool.query('SELECT data FROM file_chunks WHERE file_id = ? ORDER BY seq', [f.id])
    const bytes = Buffer.concat(chunks.map((c) => c.data))
    const lines = [insert('files', f)]
    for (let i = 0, seq = 0; i < bytes.length || seq === 0; i += PIECE, seq++) {
      lines.push(insert('file_chunks', { file_id: f.id, seq, data: bytes.subarray(i, i + PIECE) }))
    }
    const block = lines.join('\n')
    if (size && size + block.length > maxBytes) flush()
    current.push(block)
    size += block.length
  }
  flush()

  // ---------- write files ----------
  const names2 = parts.map((_, i) => (i === 0 ? '01-structure-and-content.sql' : `${String(i + 1).padStart(2, '0')}-images.sql`))
  parts.forEach((sql, i) => fs.writeFileSync(path.join(outDir, names2[i]), sql))
  const all = path.join(outDir, 'ecolive-data-all.sql')
  fs.writeFileSync(all, header('everything in one file', 'Replaces the website tables.') +
    parts.map((p) => p.replace(/^[\s\S]*?SET FOREIGN_KEY_CHECKS = 0;\n/, '').replace(/\nSET FOREIGN_KEY_CHECKS = 1;\n$/, '')).join('\n') + footer)

  // zip (Windows bsdtar, else zip)
  const zip = `${all}.zip`
  const cmds = process.platform === 'win32'
    ? [`"${path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')}" -a -c -f "${zip}" -C "${outDir}" ecolive-data-all.sql`]
    : [`cd "${outDir}" && zip -q ecolive-data-all.sql.zip ecolive-data-all.sql`]
  for (const c of cmds) { try { execSync(c, { stdio: 'ignore', shell: true }) } catch { /* optional */ } }

  // ---------- "plain" single file for strict import tools (e.g. GoDaddy Airo "Import database") ----------
  // Only CREATE TABLE and INSERT statements, no comments, no SET/DROP lines. Tables are created and
  // filled in foreign-key order, so it works with foreign key checks left ON. Such tools drop the
  // existing tables themselves before running the file.
  const ORDER = ['users', 'settings', 'programs', 'posts', 'gallery', 'partners', 'testimonials', 'messages', 'schema_migrations', 'team', 'tokens', 'files', 'file_chunks']
  const ordered = [...ORDER.filter((t) => names.includes(t)), ...names.filter((t) => !ORDER.includes(t))]
  const plain = fs.createWriteStream(path.join(outDir, 'ecolive-data-plain.sql'))
  for (const t of ordered) plain.write(`${ddls[t]};\n\n`)
  for (const t of ordered) {
    if (SKIP_DATA.has(t) || t === 'file_chunks') continue
    const [rows] = await pool.query(`SELECT * FROM \`${t}\`${t === 'files' ? ' ORDER BY id' : ''}`)
    for (const r of rows) {
      plain.write(insert(t, r) + '\n')
      if (t === 'files') {
        const [chunks] = await pool.query('SELECT data FROM file_chunks WHERE file_id = ? ORDER BY seq', [r.id])
        const bytes = Buffer.concat(chunks.map((c) => c.data))
        for (let i = 0, seq = 0; i < bytes.length || seq === 0; i += PIECE, seq++) {
          plain.write(insert('file_chunks', { file_id: r.id, seq, data: bytes.subarray(i, i + PIECE) }) + '\n')
        }
      }
    }
  }
  await new Promise((r) => plain.end(r))

  // Tiny file to check whether an import tool works at all, independent of our data
  fs.writeFileSync(path.join(outDir, 'import-test.sql'),
    "CREATE TABLE import_test (id INT NOT NULL PRIMARY KEY, note VARCHAR(100) NOT NULL);\nINSERT INTO import_test (id, note) VALUES (1, 'import works');\n")

  console.log(`\nExported to ${path.relative(process.cwd(), outDir) || outDir}:`)
  for (const f of fs.readdirSync(outDir)) console.log(`  ${f.padEnd(32)} ${(fs.statSync(path.join(outDir, f)).size / 1024).toFixed(0).padStart(6)} KB`)
  console.log(`\nRows: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}, files ${files.length}`)
  console.log('Import order: 01 first, then 02, 03… (or the single "all" file / zip).\n')
  await pool.end()
}

main().catch(async (e) => { console.error(`\nExport failed: ${e.message}\n`); await pool.end().catch(() => {}); process.exit(1) })
