// Activity shown on Users & Access:
//  users.login_count   number of successful sign-ins ("40 sign-ins")
//  users.last_seen_at  last time the account used the CMS ("Active now" = within 5 minutes)
// Safe to re-run: each column is added only if missing.
async function hasColumn(conn, column) {
  const [rows] = await conn.query(
    "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = ?", [column])
  return rows.length > 0
}

export async function up(conn) {
  if (!(await hasColumn(conn, 'login_count'))) {
    await conn.query('ALTER TABLE users ADD COLUMN login_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER last_login_at')
    // Accounts that have signed in before count as at least one sign-in
    await conn.query('UPDATE users SET login_count = 1 WHERE last_login_at IS NOT NULL')
  }
  if (!(await hasColumn(conn, 'last_seen_at'))) {
    await conn.query('ALTER TABLE users ADD COLUMN last_seen_at DATETIME NULL AFTER login_count')
  }
}
