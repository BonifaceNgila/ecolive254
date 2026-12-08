import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link2, X, Unlink, ExternalLink, TriangleAlert } from 'lucide-react'

// Accepts "ecolive.org", "www.x.com/…", "mailto:…", "tel:…", "/about" and full https:// links.
function normaliseHref(raw) {
  const v = String(raw || '').trim()
  if (!v) return ''
  if (/^(https?:|mailto:|tel:)/i.test(v) || v.startsWith('/') || v.startsWith('#')) return v
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `mailto:${v}`
  if (/^\+?[\d\s()-]{7,}$/.test(v)) return `tel:${v.replace(/[^\d+]/g, '')}`
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)) return `https://${v}`
  return v
}
const looksValid = (href) => /^(https?:\/\/[^\s.]+\.\S+|mailto:\S+@\S+|tel:\+?\d{7,}|\/\S*|#\S+)$/i.test(href)

/**
 * Add, change or remove a link. Works on the selected text, or inserts new linked text when nothing is selected.
 * Not a <form>: it is used inside the CMS item form, and must never submit it.
 */
export function LinkDialog({ editor, onClose }) {
  const { from, to, empty } = editor.state.selection
  const existing = editor.getAttributes('link')
  const selectedText = editor.state.doc.textBetween(from, to, ' ')
  const [url, setUrl] = useState(existing.href || '')
  const [text, setText] = useState('')
  const [touched, setTouched] = useState(false)
  const box = useRef(null)
  const href = normaliseHref(url)
  const valid = looksValid(href)
  const isExternal = /^https?:/i.test(href)
  // Clicking inside an existing link selects nothing; treat it as "edit that link"
  const editingLink = !!existing.href
  const needsText = empty && !editingLink

  useEffect(() => {
    box.current?.querySelector('input')?.focus()
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  function apply() {
    setTouched(true)
    if (!valid) return
    // Links to other websites always open in a new tab on the public site
    const attrs = { href, target: isExternal ? '_blank' : null, rel: isExternal ? 'noopener noreferrer' : null }
    const chain = editor.chain().focus()
    if (needsText) {
      const label = text.trim() || url.trim()
      chain.insertContent({ type: 'text', text: label, marks: [{ type: 'link', attrs }] }).insertContent(' ').run()
    } else {
      chain.extendMarkRange('link').setLink(attrs).run()
    }
    onClose()
  }

  function remove() {
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    onClose()
  }

  // Enter applies; it must not reach the surrounding form
  const onKeyDown = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.stopPropagation(); apply() } }

  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center bg-forest-950/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="link-dialog-title" className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl" onKeyDown={onKeyDown}>
        <div className="flex items-center justify-between border-b border-forest-100 px-5 py-3">
          <h2 id="link-dialog-title" className="flex items-center gap-2 text-lg font-bold text-ink-900"><Link2 className="h-5 w-5 text-brand-600" />{editingLink ? 'Edit link' : 'Add a link'}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-forest-50" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-4 p-5">
          {!needsText && selectedText && (
            <p className="rounded-xl bg-forest-50/70 px-3 py-2 text-sm text-ink-700">Linking: <span className="font-semibold text-forest-900">“{selectedText.length > 80 ? `${selectedText.slice(0, 80)}…` : selectedText}”</span></p>
          )}
          <label className="block">
            <span className="label">Web address, email or phone</span>
            <input className="input" inputMode="url" placeholder="https://… or name@example.com" value={url} onChange={(e) => setUrl(e.target.value)} onBlur={() => setTouched(true)} />
            {touched && url && !valid
              ? <span className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600"><TriangleAlert className="h-3.5 w-3.5" />That doesn’t look like a link. Try https://example.org</span>
              : <span className="mt-1 block text-xs text-ink-500">{href && href !== url.trim() ? <>Will link to <span className="font-mono">{href}</span></> : 'Pages on this site can start with /, e.g. /get-involved'}</span>}
          </label>
          {needsText && (
            <label className="block">
              <span className="label">Text to show</span>
              <input className="input" placeholder="e.g. Read the full report" value={text} onChange={(e) => setText(e.target.value)} />
              <span className="mt-1 block text-xs text-ink-500">Tip: select words in the editor first to turn them into a link.</span>
            </label>
          )}
          {isExternal && valid && (
            <p className="flex items-center gap-1.5 text-xs text-ink-500"><ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />Links to other websites open in a new tab.</p>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-forest-100 bg-forest-50/40 px-5 py-3">
          {editingLink
            ? <button type="button" onClick={remove} className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:underline"><Unlink className="h-4 w-4" />Remove link</button>
            : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-ghost py-2">Cancel</button>
            <button type="button" onClick={apply} className="btn-primary py-2" disabled={!url.trim()}>{editingLink ? 'Update link' : 'Add link'}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
