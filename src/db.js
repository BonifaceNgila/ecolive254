// MySQL connection pool and small query helpers.
// mysql2 is pure JavaScript (no native add-ons), so it installs on shared hosting.
import mysql from 'mysql2/promise'
import { config } from './config.js'

export const pool = mysql.createPool({
  ...config.mysql,
  charset: 'utf8mb4',
  waitForConnections: true,
  dateStrings: true, // return DATETIME as 'YYYY-MM-DD HH:MM:SS' text, like the API always has
  timezone: 'Z',
  supportBigNumbers: true,
  enableKeepAlive: true,
})

// Store and compare all timestamps in UTC, whatever the server's own time zone is.
pool.on('connection', (conn) => {
  conn.query("SET time_zone = '+00:00'")
})

/** Run a query and return all rows. Uses client-side escaping of ? placeholders. */
export async function q(sql, params = [], conn = pool) {
  const [rows] = await conn.query(sql, params)
  return rows
}
/** First row or null. */
export async function one(sql, params = [], conn = pool) {
  const rows = await q(sql, params, conn)
  return rows[0] || null
}
/** INSERT/UPDATE/DELETE: returns { insertId, affectedRows }. */
export async function run(sql, params = [], conn = pool) {
  const [res] = await conn.query(sql, params)
  return res
}
/** Run fn(conn) inside a transaction. */
export async function tx(fn) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const out = await fn(conn)
    await conn.commit()
    return out
  } catch (e) {
    await conn.rollback().catch(() => {})
    throw e
  } finally {
    conn.release()
  }
}
