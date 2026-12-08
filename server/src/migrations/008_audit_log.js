// Audit log: who did what in the CMS, when, from where, and exactly what changed.
// Rows are never updated. Each row's `hash` covers its own content plus the previous row's hash,
// so editing or deleting a row in the database breaks the chain (see "Check integrity" in the CMS).
// actor_* are snapshots, so entries stay readable after an account is renamed or deleted.
export async function up(conn) {
  await conn.query(`CREATE TABLE IF NOT EXISTS audit_log (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    created_at    DATETIME(3) NOT NULL,
    actor_id      INT UNSIGNED NULL,
    actor_name    VARCHAR(160) NULL,
    actor_email   VARCHAR(191) NULL,
    actor_role    VARCHAR(20) NULL,
    action        VARCHAR(60) NOT NULL,
    category      VARCHAR(20) NOT NULL,
    outcome       VARCHAR(10) NOT NULL DEFAULT 'success',
    entity_type   VARCHAR(40) NULL,
    entity_id     VARCHAR(64) NULL,
    entity_label  VARCHAR(255) NULL,
    summary       VARCHAR(500) NOT NULL,
    changes       MEDIUMTEXT NULL,
    metadata      MEDIUMTEXT NULL,
    ip            VARCHAR(45) NULL,
    user_agent    VARCHAR(500) NULL,
    method        VARCHAR(10) NULL,
    path          VARCHAR(255) NULL,
    session_ref   VARCHAR(16) NULL,
    request_id    VARCHAR(16) NULL,
    prev_hash     CHAR(64) NOT NULL DEFAULT '',
    hash          CHAR(64) NOT NULL,
    KEY ix_audit_time (created_at),
    KEY ix_audit_actor (actor_id, created_at),
    KEY ix_audit_entity (entity_type, entity_id),
    KEY ix_audit_action (action),
    KEY ix_audit_category (category, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
}
