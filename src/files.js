// Uploaded files (images, documents, video, audio) stored in MySQL.
// Each file is a row in `files` plus its bytes split into `file_chunks` of config.fileChunkBytes.
// Splitting keeps every query under MySQL's max_allowed_packet (often only 1–16 MB on shared hosting).
import crypto from 'node:crypto'
import path from 'node:path'
import { config } from './config.js'
import { one, q, run, tx } from './db.js'

const MIME = {
  jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation',
  txt: 'text/plain; charset=utf-8', csv: 'text/csv; charset=utf-8',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav',
}
const KIND = { jpg: 'image', png: 'image', gif: 'image', webp: 'image', mp4: 'video', webm: 'video', mov: 'video', mp3: 'audio', m4a: 'audio', ogg: 'audio', wav: 'audio' }
/** 'image' | 'video' | 'audio' | 'document' */
export const kindOf = (ext) => KIND[ext] || 'document'

/**
 * Identify any supported upload by its content (and, for zip/OLE-based Office files and plain text,
 * the name's extension). Never trusts the name alone. Deliberately excludes HTML, SVG and scripts,
 * which could run code on the site. Returns the extension or null.
 */
export function detectFile(buf, originalName = '') {
  const img = detectImage(buf)
  if (img) return img
  if (buf.length < 4) return null
  const ext = path.extname(originalName).slice(1).toLowerCase()
  const ascii = (a, b) => buf.subarray(a, b).toString('latin1')
  if (ascii(0, 5) === '%PDF-') return 'pdf'
  const isZip = buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04
  if (isZip && ['docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'].includes(ext)) return ext
  const isOle = buf.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
  if (isOle && ['doc', 'xls', 'ppt'].includes(ext)) return ext
  if (buf.length >= 12 && ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12)
    return brand.startsWith('M4A') ? 'm4a' : brand.startsWith('qt') ? 'mov' : 'mp4'
  }
  if (buf.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'webm'
  if (ascii(0, 3) === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return 'mp3'
  if (ascii(0, 4) === 'OggS') return 'ogg'
  if (buf.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'wav'
  if ((ext === 'txt' || ext === 'csv') && !buf.includes(0)) return ext
  return null
}

/** Identify an image by its file signature (never trust the file name). Returns 'jpg' | 'png' | 'gif' | 'webp' | null. */
export function detectImage(buf) {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg'
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (buf.subarray(0, 6).toString('ascii').startsWith('GIF8')) return 'gif'
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp'
  return null
}
export const mimeFor = (ext) => MIME[ext] || 'application/octet-stream'

/** Split a buffer into chunks for storage. */
export function chunksOf(buf, size = config.fileChunkBytes) {
  const out = []
  for (let i = 0; i < buf.length; i += size) out.push(buf.subarray(i, i + size))
  return out.length ? out : [Buffer.alloc(0)]
}

/**
 * Save a file. `filePath` is its path under /api/uploads/ (e.g. "2026/11/photo-ab12cd34.jpg").
 * Replaces any existing file at the same path. Returns the public URL.
 */
export async function saveFile(filePath, buffer, mime, conn = null) {
  const sha = crypto.createHash('sha256').update(buffer).digest('hex')
  const work = async (c) => {
    const old = await one('SELECT id FROM files WHERE path = ?', [filePath], c)
    if (old) await run('DELETE FROM files WHERE id = ?', [old.id], c) // chunks cascade
    const r = await run('INSERT INTO files (path, mime, size, sha256) VALUES (?,?,?,?)', [filePath, mime, buffer.length, sha], c)
    let seq = 0
    for (const part of chunksOf(buffer)) await run('INSERT INTO file_chunks (file_id, seq, data) VALUES (?,?,?)', [r.insertId, seq++, part], c)
  }
  if (conn) await work(conn)
  else await tx(work)
  return `${config.uploadUrl}/${filePath}`
}

/** Build a unique storage path for a new upload: YYYY/MM/<name>-<random>.<ext> */
export function newUploadPath(originalName, ext) {
  const now = new Date()
  const sub = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`
  const base = String(path.parse(originalName || 'file').name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'image'
  return `${sub}/${base}-${crypto.randomBytes(4).toString('hex')}.${ext}`
}

/** Express handler for GET /api/uploads/* */
export async function serveFile(req, res) {
  const filePath = decodeURIComponent(req.params[0] || '')
  const meta = await one('SELECT id, mime, size, sha256, created_at FROM files WHERE path = ?', [filePath])
  if (!meta) return res.status(404).json({ error: 'Not found' })

  const etag = `"${meta.sha256}"`
  res.setHeader('ETag', etag)
  res.setHeader('Cache-Control', 'public, max-age=2592000') // 30 days
  res.setHeader('Content-Type', meta.mime)
  if (req.headers['if-none-match'] === etag) return res.status(304).end()

  // Images, PDFs, media and text open in the browser; Office files download with a readable name
  // ("annual-report.docx" rather than "annual-report-ab12cd34.docx").
  const ext = path.extname(filePath).slice(1).toLowerCase()
  const inline = /^(image|video|audio|text)\//.test(meta.mime) || meta.mime === 'application/pdf'
  const niceName = path.basename(filePath).replace(/-[0-9a-f]{8}(\.\w+)$/, '$1')
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${niceName.replace(/[^\w.-]/g, '_')}"`)
  if (ext === 'pdf') res.setHeader('X-Frame-Options', 'SAMEORIGIN') // allow the in-story PDF preview

  // Byte ranges, so videos and audio can seek (and play at all in Safari).
  res.setHeader('Accept-Ranges', 'bytes')
  let start = 0
  let end = meta.size - 1
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
  if (range && meta.size > 0 && (range[1] || range[2])) {
    if (range[1] === '') start = Math.max(0, meta.size - Number(range[2]))
    else { start = Number(range[1]); if (range[2] !== '') end = Math.min(end, Number(range[2])) }
    if (start > end || start >= meta.size) {
      res.setHeader('Content-Range', `bytes */${meta.size}`)
      return res.status(416).end()
    }
    res.status(206)
    res.setHeader('Content-Range', `bytes ${start}-${end}/${meta.size}`)
  }
  res.setHeader('Content-Length', String(meta.size ? end - start + 1 : 0))
  if (req.method === 'HEAD' || !meta.size) return res.end()

  // Read and send one chunk at a time to keep memory low on shared hosting.
  const parts = await q('SELECT seq, LENGTH(data) AS len FROM file_chunks WHERE file_id = ? ORDER BY seq', [meta.id])
  let offset = 0
  for (const { seq, len } of parts) {
    const from = offset
    const to = offset + Number(len) - 1
    offset += Number(len)
    if (to < start) continue
    if (from > end) break
    const row = await one('SELECT data FROM file_chunks WHERE file_id = ? AND seq = ?', [meta.id, seq])
    const slice = row.data.subarray(Math.max(0, start - from), Math.min(row.data.length, end - from + 1))
    if (!res.write(slice)) await new Promise((r) => res.once('drain', r))
    if (res.destroyed) return
  }
  res.end()
}
