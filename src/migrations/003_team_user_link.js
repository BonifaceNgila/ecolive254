// Link Team cards to CMS user accounts, so a user can be "elevated" to the Team page.
// team.user_id is optional and unique (one card per account). Deleting a user keeps their card
// on the website and simply unlinks it.
// Written to be safe to re-run: MySQL DDL can't be rolled back, so each step checks first.
async function exists(conn, sql, params) {
  const [rows] = await conn.query(sql, params)
  return rows.length > 0
}

export async function up(conn) {
  const db = 'DATABASE()'
  if (!(await exists(conn, `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ${db} AND TABLE_NAME = 'team' AND COLUMN_NAME = 'user_id'`))) {
    await conn.query('ALTER TABLE team ADD COLUMN user_id INT UNSIGNED NULL AFTER id')
  }
  if (!(await exists(conn, `SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ${db} AND TABLE_NAME = 'team' AND INDEX_NAME = 'uq_team_user'`))) {
    await conn.query('ALTER TABLE team ADD UNIQUE KEY uq_team_user (user_id)')
  }
  if (!(await exists(conn, `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ${db} AND TABLE_NAME = 'team' AND CONSTRAINT_NAME = 'fk_team_user'`))) {
    await conn.query('ALTER TABLE team ADD CONSTRAINT fk_team_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL')
  }
}
