// Initial MySQL schema. Compatible with MySQL 5.7+, MySQL 8 and MariaDB 10.2+.
// Note: `key` is a reserved word in MySQL, so it is always written in backticks.
// TEXT columns can't have DEFAULTs on older MySQL, so the API fills them with '' on insert.
const T = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
const stamps = `created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`
const listing = `sort_order INT NOT NULL DEFAULT 0,
  published TINYINT(1) NOT NULL DEFAULT 1`

export const statements = [
  `CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'editor',
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email)
) ${T}`,
  `CREATE TABLE IF NOT EXISTS tokens (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  expires_at INT UNSIGNED NOT NULL,
  KEY ix_tokens_expires (expires_at),
  CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ${T}`,
  `CREATE TABLE IF NOT EXISTS settings (
  \`key\` VARCHAR(64) NOT NULL PRIMARY KEY,
  value MEDIUMTEXT NOT NULL
) ${T}`,
  `CREATE TABLE IF NOT EXISTS programs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(191) NOT NULL,
  icon VARCHAR(50) NOT NULL DEFAULT 'Heart',
  summary TEXT NULL,
  body MEDIUMTEXT NULL,
  image VARCHAR(500) NOT NULL DEFAULT '',
  ${listing},
  ${stamps},
  UNIQUE KEY uq_programs_slug (slug)
) ${T}`,
  `CREATE TABLE IF NOT EXISTS posts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(191) NOT NULL,
  category VARCHAR(30) NOT NULL DEFAULT 'news',
  excerpt TEXT NULL,
  body MEDIUMTEXT NULL,
  image VARCHAR(500) NOT NULL DEFAULT '',
  author VARCHAR(160) NOT NULL DEFAULT '',
  published TINYINT(1) NOT NULL DEFAULT 1,
  published_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  ${stamps},
  UNIQUE KEY uq_posts_slug (slug),
  KEY ix_posts_listing (published, published_at)
) ${T}`,
  `CREATE TABLE IF NOT EXISTS team (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  role VARCHAR(160) NOT NULL DEFAULT '',
  bio TEXT NULL,
  photo VARCHAR(500) NOT NULL DEFAULT '',
  ${listing},
  ${stamps}
) ${T}`,
  `CREATE TABLE IF NOT EXISTS gallery (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL DEFAULT '',
  image VARCHAR(500) NOT NULL,
  album VARCHAR(120) NOT NULL DEFAULT 'General',
  ${listing},
  ${stamps}
) ${T}`,
  `CREATE TABLE IF NOT EXISTS partners (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  logo VARCHAR(500) NOT NULL DEFAULT '',
  url VARCHAR(500) NOT NULL DEFAULT '',
  ${listing},
  ${stamps}
) ${T}`,
  `CREATE TABLE IF NOT EXISTS testimonials (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  role VARCHAR(160) NOT NULL DEFAULT '',
  quote TEXT NOT NULL,
  photo VARCHAR(500) NOT NULL DEFAULT '',
  ${listing},
  ${stamps}
) ${T}`,
  `CREATE TABLE IF NOT EXISTS messages (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  type VARCHAR(20) NOT NULL DEFAULT 'contact',
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL DEFAULT '',
  phone VARCHAR(40) NOT NULL DEFAULT '',
  subject VARCHAR(200) NOT NULL DEFAULT '',
  message TEXT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_messages_read (is_read)
) ${T}`,
  // Uploaded files (images) live in the database: one row per file + its bytes in chunks.
  `CREATE TABLE IF NOT EXISTS files (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  path VARCHAR(191) NOT NULL,
  mime VARCHAR(100) NOT NULL,
  size INT UNSIGNED NOT NULL,
  sha256 CHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_files_path (path)
) ${T}`,
  `CREATE TABLE IF NOT EXISTS file_chunks (
  file_id INT UNSIGNED NOT NULL,
  seq INT UNSIGNED NOT NULL,
  data MEDIUMBLOB NOT NULL,
  PRIMARY KEY (file_id, seq),
  CONSTRAINT fk_chunks_file FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE CASCADE
) ${T}`,
]

export async function up(conn) {
  for (const sql of statements) await conn.query(sql)
}
