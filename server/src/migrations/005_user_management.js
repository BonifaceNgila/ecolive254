// User management: disable/enable accounts and track activity.
//  users.is_active      0 = disabled (can't sign in; existing sessions stop working)
//  users.last_login_at  last successful sign-in (UTC)
//  users.updated_at     last change to the account
// Safe to re-run: each column is added only if missing.
async function hasColumn(conn, column) {
  const [rows] = await conn.query(
    "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = ?", [column])
  return rows.length > 0
}

export async function up(conn) {
  if (!(await hasColumn(conn, 'is_active'))) {
    await conn.query('ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER role')
  }
  if (!(await hasColumn(conn, 'last_login_at'))) {
    await conn.query('ALTER TABLE users ADD COLUMN last_login_at DATETIME NULL AFTER must_change_password')
  }
  if (!(await hasColumn(conn, 'updated_at'))) {
    await conn.query('ALTER TABLE users ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER created_at')
  }
}
