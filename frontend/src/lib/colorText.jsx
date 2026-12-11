// Colour formatting for CMS text.
//   [green]…[/green]  [brown]…[/brown]  [white]…[/white]   the corporate colours (one click in the CMS)
//   [color=#1a2b3c]…[/color]                                any exact colour (colour picker / hex code in the CMS)
// The CMS colour widgets insert these tags; the site shows the words in that colour.
// Nothing else is interpreted: the rest of the text stays plain text (no HTML is parsed).
import { Fragment } from 'react'

export const TEXT_COLORS = [
  { key: 'green', label: 'Green', hex: '#315d34' },
  { key: 'brown', label: 'Brown', hex: '#815229' },
  { key: 'white', label: 'White', hex: '#ffffff' },
]
const NAMED = TEXT_COLORS.map((c) => c.key).join('|')
const HEX = /^#[0-9a-fA-F]{6}$/
const TAG_SRC = `\\[(${NAMED})\\]([\\s\\S]*?)\\[\\/\\1\\]|\\[color=(#[0-9a-fA-F]{6})\\]([\\s\\S]*?)\\[\\/color\\]`
const tagRe = () => new RegExp(TAG_SRC, 'g')
const ANY_TAG = new RegExp(`\\[\\/?(?:${NAMED}|color)(?:=#[0-9a-fA-F]{6})?\\]`, 'g')
const strip = (s) => s.replace(ANY_TAG, '')

export const isHex = (v) => HEX.test(String(v || ''))
export const hexOf = (color) => TEXT_COLORS.find((c) => c.key === color)?.hex || (isHex(color) ? color : null)

export const hasColor = (text) => typeof text === 'string' && new RegExp(TAG_SRC).test(text)

/** Text without colour tags: for page titles, image descriptions, links and other plain-text places. */
export const plain = (text) => (typeof text === 'string' ? strip(text.replace(tagRe(), (m, n, a, hex, b) => (n ? a : b))) : text)

/** Text with colour tags turned into coloured spans. Non-strings (numbers, elements) are returned unchanged. */
export function ct(text) {
  if (typeof text !== 'string' || !text.includes('[')) return text
  const out = []
  let last = 0
  for (const m of text.matchAll(tagRe())) {
    if (m.index > last) out.push(strip(text.slice(last, m.index)))
    out.push(m[1]
      ? <span key={m.index} className={`tc-${m[1]}`}>{strip(m[2])}</span>
      : <span key={m.index} style={{ color: m[3] }}>{strip(m[4])}</span>)
    last = m.index + m[0].length
  }
  if (!out.length) return strip(text)
  if (last < text.length) out.push(strip(text.slice(last)))
  return <Fragment>{out}</Fragment>
}

/** For rich text (stories): colour tags become spans before the HTML is sanitised; see applyColorSpans. */
export const colorTagsToHtml = (html) => String(html ?? '').replace(tagRe(), (m, n, a, hex, b) => (n ? `<span class="tc-${n}">${a}</span>` : `<span data-color="${hex}">${b}</span>`))

/** After sanitising: give <span data-color="#hex"> its colour (only valid hex codes are used). */
export function applyColorSpans(root) {
  root.querySelectorAll('[data-color]').forEach((n) => {
    const c = n.getAttribute('data-color')
    if (isHex(c)) n.style.color = c
    else n.removeAttribute('data-color')
  })
}

/** Wrap the selected part of a text field in a colour tag; color = 'green' | 'brown' | 'white' | '#rrggbb' | null (remove). */
export function applyColor(value, start, end, color) {
  const v = String(value ?? '')
  let a = Math.min(start, end), b = Math.max(start, end)
  if (a === b) { a = 0; b = v.length } // nothing selected: the whole field
  const mid = plain(v.slice(a, b))
  const piece = !color ? mid : isHex(color) ? `[color=${color.toLowerCase()}]${mid}[/color]` : `[${color}]${mid}[/${color}]`
  return { value: v.slice(0, a) + piece + v.slice(b), start: a, end: a + piece.length }
}
