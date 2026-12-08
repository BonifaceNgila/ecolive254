// Stories can feature a video or social media post (YouTube, TikTok, Instagram, Facebook, X, ...).
//  posts.media_url  link shown at the top of the story, and as a play badge on story cards
// Safe to re-run: the column is added only if missing.
export async function up(conn) {
  const [rows] = await conn.query(
    "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'posts' AND COLUMN_NAME = 'media_url'")
  if (!rows.length) await conn.query('ALTER TABLE posts ADD COLUMN media_url VARCHAR(500) NULL AFTER image')
}
