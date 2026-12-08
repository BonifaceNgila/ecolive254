// Turns a pasted link into a safe embed. Used by the editor, the story page and the CMS preview.
//
// Only links from the services below become embeds, and every player address is rebuilt from the
// ID we extract (or, for Facebook/SoundCloud, from a URL whose host we've checked). Stories store
// just the original link (<div data-embed="...">), never raw iframe code, so nobody can slip
// arbitrary HTML into a story.

const host = (u) => u.hostname.replace(/^(www\.|m\.|mobile\.|web\.)/, '')
const on = (u, ...domains) => domains.some((d) => host(u) === d || host(u).endsWith(`.${d}`))

const PROVIDERS = [
  {
    name: 'YouTube',
    match: (u) => {
      if (on(u, 'youtu.be')) return { id: u.pathname.slice(1, 12) }
      if (!on(u, 'youtube.com', 'youtube-nocookie.com')) return null
      const v = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/) || [])[1]
      return v ? { id: v, short: u.pathname.startsWith('/shorts/') } : null
    },
    build: ({ id, short }) => ({
      src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
      aspect: short ? '9/16' : '16/9', maxWidth: short ? 360 : undefined,
      thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    }),
  },
  {
    name: 'TikTok',
    match: (u) => on(u, 'tiktok.com') && (u.pathname.match(/\/video\/(\d+)/) || [])[1] && { id: u.pathname.match(/\/video\/(\d+)/)[1] },
    build: ({ id }) => ({ src: `https://www.tiktok.com/embed/v2/${id}`, height: 740, maxWidth: 340 }),
  },
  {
    name: 'Instagram',
    match: (u) => {
      const m = on(u, 'instagram.com') && u.pathname.match(/\/(p|reels?|tv)\/([\w-]+)/)
      return m ? { type: m[1].startsWith('reel') ? 'reel' : m[1], id: m[2] } : null
    },
    build: ({ type, id }) => ({ src: `https://www.instagram.com/${type}/${id}/embed/captioned/`, height: 720, maxWidth: 480 }),
  },
  {
    name: 'Facebook',
    match: (u) => (on(u, 'facebook.com', 'fb.watch') ? { video: on(u, 'fb.watch') || /\/(videos|reel|watch)\b/.test(u.pathname) } : null),
    build: ({ video }, url) => (video
      ? { src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false`, aspect: '16/9' }
      : { src: `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(url)}&show_text=true&width=500`, height: 640, maxWidth: 500 }),
  },
  {
    name: 'X (Twitter)',
    match: (u) => on(u, 'twitter.com', 'x.com') && (u.pathname.match(/\/status(?:es)?\/(\d+)/) || [])[1] && { id: u.pathname.match(/\/status(?:es)?\/(\d+)/)[1] },
    build: ({ id }) => ({ src: `https://platform.twitter.com/embed/Tweet.html?id=${id}&dnt=true`, height: 620, maxWidth: 550 }),
  },
  {
    name: 'LinkedIn',
    match: (u) => {
      const m = on(u, 'linkedin.com') && decodeURIComponent(u.pathname).match(/(activity|share|ugcPost)[-:](\d{10,})/)
      return m ? { type: m[1], id: m[2] } : null
    },
    build: ({ type, id }) => ({ src: `https://www.linkedin.com/embed/feed/update/urn:li:${type}:${id}`, height: 640, maxWidth: 550 }),
  },
  {
    name: 'Vimeo',
    match: (u) => on(u, 'vimeo.com') && (u.pathname.match(/\/(?:video\/)?(\d+)/) || [])[1] && { id: u.pathname.match(/\/(?:video\/)?(\d+)/)[1] },
    build: ({ id }) => ({ src: `https://player.vimeo.com/video/${id}?dnt=1`, aspect: '16/9' }),
  },
  {
    name: 'Spotify',
    match: (u) => {
      const m = on(u, 'open.spotify.com') && u.pathname.match(/\/(track|album|playlist|episode|show)\/(\w+)/)
      return m ? { type: m[1], id: m[2] } : null
    },
    build: ({ type, id }) => ({ src: `https://open.spotify.com/embed/${type}/${id}`, height: type === 'track' || type === 'episode' ? 152 : 352 }),
  },
  {
    name: 'SoundCloud',
    match: (u) => (on(u, 'soundcloud.com') && u.pathname.split('/').filter(Boolean).length >= 2 ? {} : null),
    build: (_, url) => ({ src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&visual=false`, height: 166 }),
  },
  {
    name: 'Google Drive',
    match: (u) => on(u, 'drive.google.com') && (u.pathname.match(/\/file\/d\/([\w-]+)/) || [])[1] && { id: u.pathname.match(/\/file\/d\/([\w-]+)/)[1] },
    build: ({ id }) => ({ src: `https://drive.google.com/file/d/${id}/preview`, height: 680 }),
  },
  {
    name: 'Google Docs',
    match: (u) => {
      const m = on(u, 'docs.google.com') && u.pathname.match(/\/(document|presentation|spreadsheets|forms)\/d\/(e\/)?([\w-]+)/)
      return m ? { type: m[1], pub: !!m[2], id: m[3] } : null
    },
    build: ({ type, pub, id }) => ({
      src: type === 'forms' ? `https://docs.google.com/forms/d/${pub ? 'e/' : ''}${id}/viewform?embedded=true`
        : `https://docs.google.com/${type}/d/${pub ? 'e/' : ''}${id}/${pub ? 'pub' : 'preview'}${pub && type === 'presentation' ? 'embed' : ''}`,
      height: type === 'presentation' ? undefined : 760, aspect: type === 'presentation' ? '16/10' : undefined,
    }),
  },
]

/** PDFs uploaded to this site show in a viewer, with a download link. */
const OWN_PDF = /^\/api\/uploads\/[\w./-]+\.pdf$/i

/**
 * Parse a link. Returns { provider, url, src, aspect?, height?, maxWidth?, thumb?, download? } or null
 * if it's not something we can embed.
 */
export function parseEmbed(raw) {
  const url = String(raw || '').trim()
  if (!url) return null
  if (OWN_PDF.test(url)) return { provider: 'PDF', url, src: url, height: 760, download: true }
  let u
  try { u = new URL(url) } catch { return null }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  if (u.origin === window.location.origin && OWN_PDF.test(u.pathname)) return { provider: 'PDF', url: u.pathname, src: u.pathname, height: 760, download: true }
  for (const p of PROVIDERS) {
    const m = p.match(u)
    if (m) return { provider: p.name, url, ...p.build(m, url) }
  }
  return null
}

export const EMBED_SERVICES = 'YouTube, TikTok, Instagram, Facebook, X, LinkedIn, Vimeo, Spotify, SoundCloud, Google Drive and Google Docs'

/** "2.4 MB" */
export function fileSize(bytes) {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  if (n < 1048576) return `${Math.round(n / 1024)} KB`
  return `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`
}

/** Short label for a file type from its name or URL: "PDF", "Word", "Excel"… */
export function fileType(name = '') {
  const ext = (String(name).split('?')[0].match(/\.(\w+)$/) || [])[1]?.toLowerCase() || ''
  return ({
    pdf: 'PDF', doc: 'Word', docx: 'Word', odt: 'Document', xls: 'Excel', xlsx: 'Excel', ods: 'Spreadsheet', csv: 'CSV',
    ppt: 'PowerPoint', pptx: 'PowerPoint', odp: 'Presentation', txt: 'Text',
  })[ext] || (ext ? ext.toUpperCase() : 'File')
}
