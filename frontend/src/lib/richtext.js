// Prepares story / page HTML for the public site:
//  1. sanitises it with DOMPurify (scripts, iframes, event handlers and styles are removed)
//  2. turns <div data-embed="link"> into players, rebuilt from the link by parseEmbed() (allow-listed)
//  3. turns <a data-file> into download cards, and keeps only video/audio uploaded to this site
// Everything we add is built with DOM APIs (textContent / setAttribute), never from stored HTML.
import DOMPurify from 'dompurify'
import { parseEmbed, fileSize, fileType } from './embeds'
import { EMBED_ALLOW, embedBoxStyle } from '../components/Embed'
import { colorTagsToHtml, applyColorSpans } from './colorText'

const OWN_UPLOAD = /^\/api\/uploads\//

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : String(v))
  for (const c of children) n.append(c)
  return n
}
const styleText = (s) => Object.entries(s).filter(([, v]) => v).map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}:${v}`).join(';')

function embedNode(info) {
  const box = el('div', { class: 'rt-embed-box', style: styleText(embedBoxStyle(info)) },
    el('iframe', { src: info.src, title: `${info.provider} content`, loading: 'lazy', allow: EMBED_ALLOW, allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' }))
  const link = info.download
    ? el('a', { href: info.url, download: true, class: 'rt-embed-link rt-embed-download' }, 'Download PDF')
    : el('a', { href: info.url, target: '_blank', rel: 'noopener noreferrer', class: 'rt-embed-link' }, `View on ${info.provider}`)
  return el('figure', { class: 'rt-embed not-prose' }, box, el('figcaption', { style: styleText({ maxWidth: info.maxWidth ? `${info.maxWidth}px` : '' }) }, link))
}

function fileCard(a) {
  const href = a.getAttribute('href') || ''
  const name = a.getAttribute('data-name') || a.textContent || 'Document'
  const type = fileType(name || href)
  const size = a.getAttribute('data-size')
  return el('a', { href, class: 'rt-file not-prose', target: '_blank', rel: 'noopener noreferrer', ...(type === 'PDF' ? {} : { download: name }) },
    el('span', { class: 'rt-file-icon', 'aria-hidden': 'true' }, type.slice(0, 4)),
    el('span', { class: 'rt-file-text' },
      el('span', { class: 'rt-file-name' }, name),
      el('span', { class: 'rt-file-meta' }, [type, size ? fileSize(size) : '', type === 'PDF' ? 'Open' : 'Download'].filter(Boolean).join(' · '))))
}

/** Plain text from older content: blank lines become paragraphs. */
const textToHtml = (t) => t.split(/\n{2,}/).map((p) => `<p>${p.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/\n/g, '<br>')}</p>`).join('')

export function renderRichText(html) {
  const raw = String(html || '')
  // [brown]…[/brown] / [color=#hex]…[/color] typed in the text become coloured spans (then sanitised like everything else)
  const body = DOMPurify.sanitize(colorTagsToHtml(/<[a-z][\s\S]*>/i.test(raw) ? raw : textToHtml(raw)), {
    RETURN_DOM: true,
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'iframe', 'object', 'embed', 'svg', 'math'],
    FORBID_ATTR: ['style'],
  })

  body.querySelectorAll('[data-embed]').forEach((n) => {
    const raw = n.getAttribute('data-embed')
    const info = parseEmbed(raw)
    if (info) n.replaceWith(embedNode(info))
    else if (/^https?:\/\//i.test(raw || '')) n.replaceWith(el('p', {}, el('a', { href: raw, target: '_blank', rel: 'noopener noreferrer' }, raw)))
    else n.remove()
  })
  body.querySelectorAll('a[data-file]').forEach((a) => a.replaceWith(fileCard(a)))
  body.querySelectorAll('video, audio').forEach((m) => {
    const src = m.getAttribute('src') || ''
    if (!OWN_UPLOAD.test(src)) return m.remove()
    const media = el(m.tagName.toLowerCase(), { src, controls: true, preload: 'metadata', playsinline: m.tagName === 'VIDEO' || undefined })
    media.textContent = 'Your browser can’t play this file. '
    media.append(el('a', { href: src, download: true }, 'Download it instead.'))
    m.replaceWith(el('figure', { class: `rt-media rt-${m.tagName.toLowerCase()} not-prose` }, media))
  })
  body.querySelectorAll('a[href]').forEach((a) => {
    if (/^https?:\/\//i.test(a.getAttribute('href')) && !a.classList.contains('rt-file')) {
      a.setAttribute('target', '_blank')
      a.setAttribute('rel', 'noopener noreferrer')
    }
  })
  applyColorSpans(body) // exact colours: only valid hex codes, set through the DOM
  body.querySelectorAll('img').forEach((img) => { img.setAttribute('loading', 'lazy'); if (!img.hasAttribute('alt')) img.setAttribute('alt', '') })
  return body.innerHTML
}
