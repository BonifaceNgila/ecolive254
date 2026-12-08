// Homepage campaign section: adds `campaign` to settings if the site doesn't have one yet.
// Fresh installs already get it from 002 (content.js), so this only fills a gap and never overwrites edits.
import * as content from '../content.js'

export async function up(conn) {
  await conn.query('INSERT IGNORE INTO settings (`key`, value) VALUES (?, ?)', ['campaign', JSON.stringify(content.settings.campaign)])
}
