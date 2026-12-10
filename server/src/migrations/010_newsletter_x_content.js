// Content from the Eco-Live newsletter and the X profile (x.com/EcoliveKenya), December 2026:
// mission and values, the 366 Tree Challenge campaign, new stories, new photos and programme facts.
// Fresh installs already get all of this from 002 (content.js). On existing sites this adds what is missing
// and only replaces a field while it still holds the earlier starter text, so edits made in the CMS are kept.
import fs from 'node:fs'
import path from 'node:path'
import { config } from '../config.js'
import { detectImage, mimeFor, saveFile } from '../files.js'
import * as content from '../content.js'

const NEW_IMAGES = ['founder.jpg', 'tree-challenge-planting.jpg', 'elder-tree-planting.jpg', 'orange-harvest.jpg', 'mango-fruit.jpg']
const NEW_POSTS = ['a-word-from-our-founder', 'redefining-empowerment-through-self-esteem', 'spoken-words-natures-embrace', 'world-wetlands-day-2026', 'from-nurseries-to-markets', '366-tree-challenge']
const NEW_GALLERY = ['tree-challenge-planting', 'elder-tree-planting', 'orange-harvest', 'mango-fruit']

export async function up(conn) {
  // Photos
  for (const name of NEW_IMAGES) {
    const file = path.join(config.seedImagesDir, name)
    const [[have]] = await conn.query('SELECT COUNT(*) AS n FROM files WHERE path = ?', [`ecolive/${name}`])
    if (have.n || !fs.existsSync(file)) continue
    const buf = fs.readFileSync(file)
    const ext = detectImage(buf)
    if (ext) await saveFile(`ecolive/${name}`, buf, mimeFor(ext), conn)
  }

  // Settings: replace a field only while it still holds the starter text
  const [rows] = await conn.query('SELECT `key`, value FROM settings WHERE `key` IN (?)', [['site', 'hero', 'stats', 'about', 'campaign']])
  const cur = Object.fromEntries(rows.map((r) => [r.key, typeof r.value === 'string' ? JSON.parse(r.value) : r.value]))
  const next = content.settings
  const changed = new Set()
  const has = (v, text) => typeof v === 'string' && v.includes(text)

  if (cur.site && has(cur.site.tagline, 'A leading organisation in the field')) { cur.site.tagline = next.site.tagline; changed.add('site') }
  if (cur.hero && has(cur.hero.subtitle, 'to grow trees, restore forests and mangroves')) { cur.hero.subtitle = next.hero.subtitle; changed.add('hero') }
  if (Array.isArray(cur.stats)) {
    cur.stats = cur.stats.map((s) => {
      if (s.value === '30' && has(s.label, 'Trees per person')) { changed.add('stats'); return next.stats[0] }
      if (s.value === '1.7°C') { changed.add('stats'); return next.stats[3] }
      return s
    })
  }
  if (cur.about) {
    if (has(cur.about.intro, 'is a leading organisation in the field')) { cur.about.intro = next.about.intro; changed.add('about') }
    if (has(cur.about.story, 'Our call is simple: the rains are here')) { cur.about.story = next.about.story; changed.add('about') }
    if (has(cur.about.mission, 'To conserve the environment for livelihood improvement')) { cur.about.mission = next.about.mission; changed.add('about') }
    if (cur.about.values?.[1]?.title === 'Community-driven') { cur.about.values = next.about.values; changed.add('about') }
  }
  if (cur.campaign?.title === '30 Trees for a Greener Kenya') { cur.campaign = { ...next.campaign, enabled: cur.campaign.enabled ?? true }; changed.add('campaign') }
  for (const k of changed) await conn.query('UPDATE settings SET value = ? WHERE `key` = ?', [JSON.stringify(cur[k]), k])

  // Programmes: add the newsletter facts if the starter text is still there
  const progs = Object.fromEntries(content.programs.map((p) => [p.slug, p]))
  for (const [slug, marker, anchor] of [
    ['tree-nurseries', '24 women', 'Buying seedlings from these nurseries'],
    ['community-engagement', '29 women', 'We also take part in workshops with partners on approaches like Source-to-Sea'],
  ]) {
    const [[row]] = await conn.query('SELECT id, body FROM programs WHERE slug = ?', [slug])
    if (row && !row.body.includes(marker) && row.body.includes(anchor)) await conn.query('UPDATE programs SET body = ? WHERE id = ?', [progs[slug].body, row.id])
  }

  // Stories
  for (const p of content.posts.filter((x) => NEW_POSTS.includes(x.slug))) {
    await conn.query('INSERT IGNORE INTO posts (title, slug, category, excerpt, body, image, author, published, published_at) VALUES (?,?,?,?,?,?,?,?,?)',
      [p.title, p.slug, p.category, p.excerpt, p.body, p.image, p.author, p.published ?? 1, p.published_at])
  }

  // Gallery
  const [[{ top }]] = await conn.query('SELECT COALESCE(MAX(sort_order), 0) AS top FROM gallery')
  let order = top
  for (const g of content.gallery.filter((x) => NEW_GALLERY.some((n) => x.image.endsWith(`/${n}.jpg`)))) {
    const [[have]] = await conn.query('SELECT COUNT(*) AS n FROM gallery WHERE image = ?', [g.image])
    if (!have.n) await conn.query('INSERT INTO gallery (title, image, album, sort_order) VALUES (?,?,?,?)', [g.title, g.image, g.album, ++order])
  }
}
