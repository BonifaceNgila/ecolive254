// First-run content: admin account, site settings, programs, stories, team, partners and gallery,
// including the starter photos (stored in MySQL like any other upload).
// Skipped when the database already has users, e.g. after importing existing data.
import fs from 'node:fs'
import path from 'node:path'
import { config } from '../config.js'
import { hashPassword } from '../auth.js'
import { detectImage, mimeFor, saveFile } from '../files.js'
import * as content from '../content.js'

export async function up(conn) {
  const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM users')
  if (n > 0) return

  const a = config.defaultAdmin
  await conn.query('INSERT INTO users (name, email, password_hash, role, must_change_password) VALUES (?,?,?,?,1)',
    [a.name, a.email, hashPassword(a.password), 'admin'])

  // Starter photos -> files table, served at /api/uploads/ecolive/<name>
  if (fs.existsSync(config.seedImagesDir)) {
    for (const name of fs.readdirSync(config.seedImagesDir)) {
      const buf = fs.readFileSync(path.join(config.seedImagesDir, name))
      const ext = detectImage(buf)
      if (ext) await saveFile(`ecolive/${name}`, buf, mimeFor(ext), conn)
    }
  }

  for (const [k, v] of Object.entries(content.settings)) {
    await conn.query('INSERT INTO settings (`key`, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)', [k, JSON.stringify(v)])
  }
  for (const [i, p] of content.programs.entries()) {
    await conn.query('INSERT IGNORE INTO programs (title, slug, icon, summary, body, image, sort_order) VALUES (?,?,?,?,?,?,?)',
      [p.title, p.slug, p.icon, p.summary, p.body, p.image, i])
  }
  for (const p of content.posts) {
    await conn.query('INSERT IGNORE INTO posts (title, slug, category, excerpt, body, image, author, published, published_at) VALUES (?,?,?,?,?,?,?,?,?)',
      [p.title, p.slug, p.category, p.excerpt, p.body, p.image, p.author, p.published ?? 1, p.published_at])
  }
  const simple = async (table, cols, rows) => {
    for (const [i, r] of rows.entries()) {
      await conn.query(`INSERT INTO ${table} (${cols.join(',')}, sort_order) VALUES (${cols.map(() => '?').join(',')}, ?)`,
        [...cols.map((c) => r[c] ?? ''), i])
    }
  }
  await simple('testimonials', ['name', 'role', 'quote'], content.testimonials)
  await simple('team', ['name', 'role'], content.team)
  await simple('partners', ['name', 'url'], content.partners)
  await simple('gallery', ['title', 'image', 'album'], content.gallery)
}
