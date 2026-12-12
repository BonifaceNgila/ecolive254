// Database migration runner.
// Migrations live in ./migrations as NNN_name.js files exporting `up(conn)`, and run in order, once each.
// Applied migrations are recorded in `schema_migrations`.
// A MySQL named lock stops two app processes (Passenger can start several) from migrating at once.
//
//   npm run migrate          apply pending migrations
//   npm run migrate -- --status   list applied / pending
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { pool } from './db.js'

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations')

export const migrationIds = () => fs.readdirSync(dir).filter((f) => /^\d{3}_.+\.js$/.test(f)).sort().map((f) => f.replace(/\.js$/, ''))

export const CREATE_MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS schema_migrations (
  id VARCHAR(100) NOT NULL PRIMARY KEY,
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`

export async function migrate({ log = console.log } = {}) {
  const conn = await pool.getConnection()
  try {
    await conn.query(CREATE_MIGRATIONS_TABLE)
    const [[lock]] = await conn.query("SELECT GET_LOCK('ecolive_migrate', 60) AS ok")
    if (!lock.ok) throw new Error('Could not get the migration lock (another process is migrating).')
    try {
      const [rows] = await conn.query('SELECT id FROM schema_migrations')
      const done = new Set(rows.map((r) => r.id))
      const applied = []
      for (const id of migrationIds()) {
        if (done.has(id)) continue
        const mod = await import(pathToFileURL(path.join(dir, `${id}.js`)).href)
        log(`[migrate] applying ${id}`)
        // DDL auto-commits in MySQL, so a transaction only protects data-changing steps.
        await conn.beginTransaction()
        try {
          await mod.up(conn)
          await conn.query('INSERT INTO schema_migrations (id) VALUES (?)', [id])
          await conn.commit()
        } catch (e) {
          await conn.rollback().catch(() => {})
          throw new Error(`Migration ${id} failed: ${e.message}`)
        }
        applied.push(id)
      }
      return applied
    } finally {
      await conn.query("SELECT RELEASE_LOCK('ecolive_migrate')")
    }
  } finally {
    conn.release()
  }
}

// CLI
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.includes('--status')) {
      await pool.query(CREATE_MIGRATIONS_TABLE)
      const [rows] = await pool.query('SELECT id, applied_at FROM schema_migrations')
      const done = new Map(rows.map((r) => [r.id, r.applied_at]))
      for (const id of migrationIds()) console.log(done.has(id) ? `  applied  ${id}  (${done.get(id)})` : `  pending  ${id}`)
    } else {
      const applied = await migrate()
      console.log(applied.length ? `Applied ${applied.length} migration(s).` : 'Database is up to date.')
    }
    await pool.end()
  } catch (e) {
    console.error(`\n${e.message}\n`)
    process.exit(1)
  }
}
