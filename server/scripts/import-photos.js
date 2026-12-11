// Import photos from a folder (e.g. an Instagram or Facebook "Download your information" export)
// into the website: each picture is stored as a file in MySQL and added to the Gallery.
//
//   npm run import-photos -- <folder> [--publish] [--album "Name"] [--min-kb 20] [--no-stories] [--dry-run]
//
// - Looks through the folder and all sub-folders for JPG, PNG, WebP and GIF pictures.
// - Captions and dates are read from the export's .json files when present.
// - The same picture is never imported twice (checked by content, not file name).
// - Gallery items are added as drafts unless --publish is given, so staff can choose what to show.
// - Facebook page posts with text become draft Stories (with their first photo), unless --no-stories.
//   Stories are always drafts: an editor reviews, adds a proper title and publishes them.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { pool, one, run } from '../src/db.js'
import { detectImage, mimeFor, saveFile } from '../src/files.js'

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : def }
const folder = args.find((a, i) => !a.startsWith('--') && !['--album', '--min-kb'].includes(args[i - 1]))
if (!folder || !fs.existsSync(folder)) {
  console.error('Usage: npm run import-photos -- <folder> [--publish] [--album "Name"] [--min-kb 20] [--dry-run]')
  process.exit(1)
}
const publish = flag('--publish')
const dryRun = flag('--dry-run')
const minBytes = Number(opt('--min-kb', 20)) * 1024 // skips icons, avatars and tiny thumbnails
const albumOpt = opt('--album', '')
const withStories = !flag('--no-stories')

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

// Facebook exports store text as UTF-8 bytes written as Latin-1 ("Ã©" for "é"); undo that.
const fixText = (t) => {
  if (typeof t !== 'string') return ''
  if (!/[Â-ô][\u0080-¿]/.test(t)) return t
  const b = Buffer.from(t, 'latin1').toString('utf8')
  return b.includes('�') ? t : b
}

// uri (as written in the export) -> { caption, ts }
function readCaptions(files) {
  const map = new Map()
  const visit = (node, inherited) => {
    if (Array.isArray(node)) return node.forEach((n) => visit(n, inherited))
    if (!node || typeof node !== 'object') return
    const here = {
      caption: fixText(node.description || node.title || '') || inherited.caption,
      ts: node.creation_timestamp || node.timestamp || inherited.ts,
    }
    if (typeof node.uri === 'string' && !map.has(node.uri)) map.set(node.uri.replace(/\\/g, '/'), here)
    for (const v of Object.values(node)) if (v && typeof v === 'object') visit(v, here)
  }
  for (const f of files.filter((x) => x.toLowerCase().endsWith('.json'))) {
    try { visit(JSON.parse(fs.readFileSync(f, 'utf8')), { caption: '', ts: 0 }) } catch { /* not an export file */ }
  }
  return map
}

const captionFor = (file, map) => {
  const rel = file.replace(/\\/g, '/')
  for (const [uri, info] of map) if (rel.endsWith(uri) || rel.endsWith(`/${path.basename(uri)}`)) return info
  return { caption: '', ts: 0 }
}

const albumFor = (file) => {
  if (albumOpt) return albumOpt
  const p = file.toLowerCase()
  if (p.includes('instagram')) return 'Instagram'
  if (p.includes('facebook')) return 'Facebook'
  return 'Social media'
}

const titleFrom = (caption, file) => {
  const c = caption.replace(/\s+/g, ' ').replace(/#\w+/g, '').trim()
  if (c) return c.length > 120 ? `${c.slice(0, 117).replace(/\s+\S*$/, '')}…` : c
  return path.parse(file).name.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Photo'
}

const all = walk(path.resolve(folder))
const captions = readCaptions(all)
const stats = { found: 0, imported: 0, duplicate: 0, small: 0, notImage: 0 }
let order = 1000
const uploaded = new Map() // absolute file path -> public URL (new or already on the site)

for (const file of all.sort()) {
  if (!/\.(jpe?g|png|webp|gif)$/i.test(file)) { if (!/\.json$/i.test(file)) stats.notImage++; continue }
  stats.found++
  const buf = fs.readFileSync(file)
  const ext = detectImage(buf)
  if (!ext) { stats.notImage++; continue }
  if (buf.length < minBytes) { stats.small++; continue }
  const sha = crypto.createHash('sha256').update(buf).digest('hex')
  const existing = await one('SELECT path FROM files WHERE sha256 = ?', [sha])
  if (existing) { uploaded.set(file, `/api/uploads/${existing.path}`); stats.duplicate++; continue }

  const { caption, ts } = captionFor(file, captions)
  const when = ts ? new Date(ts * 1000) : fs.statSync(file).mtime
  const sub = `${when.getUTCFullYear()}-${String(when.getUTCMonth() + 1).padStart(2, '0')}`
  const base = path.parse(file).name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'photo'
  const filePath = `social/${sub}/${base}-${sha.slice(0, 8)}.${ext}`
  const title = titleFrom(caption, file)
  const album = albumFor(file)
  console.log(`${dryRun ? '[dry run] ' : ''}+ ${album}: ${title}  (${Math.round(buf.length / 1024)} KB) -> /api/uploads/${filePath}`)
  if (!dryRun) {
    await saveFile(filePath, buf, mimeFor(ext))
    await run('INSERT INTO gallery (title, image, album, sort_order, published) VALUES (?,?,?,?,?)', [title, `/api/uploads/${filePath}`, album, order++, publish ? 1 : 0])
  }
  uploaded.set(file, `/api/uploads/${filePath}`)
  stats.imported++
}

// ---------- Facebook posts -> draft Stories ----------
// Page exports hold posts as objects like { timestamp, data: [{ post: "text" }], attachments: [{ data: [{ media: { uri } }] }] }.
function readPosts(files) {
  const posts = []
  const visit = (node) => {
    if (Array.isArray(node)) return node.forEach(visit)
    if (!node || typeof node !== 'object') return
    const text = Array.isArray(node.data) && node.data.map((d) => (d && typeof d.post === 'string' ? d.post : '')).find(Boolean)
    if (text && node.timestamp) {
      const uris = []
      const grab = (n) => {
        if (Array.isArray(n)) return n.forEach(grab)
        if (!n || typeof n !== 'object') return
        if (typeof n.uri === 'string') uris.push(n.uri.replace(/\\/g, '/'))
        Object.values(n).forEach((v) => v && typeof v === 'object' && grab(v))
      }
      grab(node.attachments)
      posts.push({ text: fixText(text), ts: node.timestamp, uris })
      return
    }
    Object.values(node).forEach((v) => v && typeof v === 'object' && visit(v))
  }
  for (const f of files.filter((x) => x.toLowerCase().endsWith('.json'))) {
    try { visit(JSON.parse(fs.readFileSync(f, 'utf8'))) } catch { /* not an export file */ }
  }
  return posts
}

const esc = (t) => t.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]))
const linkify = (t) => t.replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`)
const imageFor = (uris) => {
  for (const uri of uris) {
    for (const [file, url] of uploaded) {
      const rel = file.replace(/\\/g, '/')
      if (rel.endsWith(uri) || rel.endsWith(`/${path.basename(uri)}`)) return url
    }
  }
  return ''
}

const storyStats = { found: 0, added: 0, existing: 0, short: 0 }
if (withStories) {
  for (const p of readPosts(all)) {
    storyStats.found++
    const text = p.text.trim()
    if (text.replace(/#\w+/g, '').trim().length < 60) { storyStats.short++; continue }
    const when = new Date(p.ts * 1000)
    const firstLine = text.split(/\n|(?<=[.!?])\s/)[0].replace(/#\w+/g, '').replace(/\s+/g, ' ').trim()
    const title = firstLine.length > 90 ? `${firstLine.slice(0, 87).replace(/\s+\S*$/, '')}…` : (firstLine || 'Update from Facebook')
    const date = when.toISOString().slice(0, 10)
    const slug = `${date}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)}`.replace(/-+$/, '')
    if (await one('SELECT id FROM posts WHERE slug = ?', [slug])) { storyStats.existing++; continue }
    const body = text.split(/\n+/).map((t) => t.trim()).filter(Boolean).map((t) => `<p>${linkify(esc(t))}</p>`).join('')
    const flat = text.replace(/\s+/g, ' ')
    const excerpt = flat.length > 200 ? `${flat.slice(0, 197).replace(/\s+\S*$/, '')}…` : flat
    const image = imageFor(p.uris)
    console.log(`${dryRun ? '[dry run] ' : ''}+ Story (draft) ${date}: ${title}${image ? '  [with photo]' : ''}`)
    if (!dryRun) {
      await run('INSERT INTO posts (title, slug, category, excerpt, body, image, author, published, published_at) VALUES (?,?,?,?,?,?,?,0,?)',
        [title, slug, 'news', excerpt, body, image, 'Ecolive Kenya Team', when.toISOString().slice(0, 19).replace('T', ' ')])
    }
    storyStats.added++
  }
}

console.log(`\nPictures found: ${stats.found}. ${dryRun ? 'Would import' : 'Imported'}: ${stats.imported}. Already on the site: ${stats.duplicate}. Too small (under ${minBytes / 1024} KB): ${stats.small}.`)
if (stats.imported && !dryRun) console.log(publish ? 'They are live in the Gallery.' : 'They are in the CMS Gallery as drafts: open Gallery, review them and switch on "Published" for the ones to show.')
if (withStories) {
  console.log(`\nFacebook posts found: ${storyStats.found}. ${dryRun ? 'Would add' : 'Added'} as draft Stories: ${storyStats.added}. Already added: ${storyStats.existing}. Too short to be a story: ${storyStats.short}.`)
  if (storyStats.added && !dryRun) console.log('Open Stories & News in the CMS, give each draft a good title, check the text and photo, and publish.')
}
await pool.end()
