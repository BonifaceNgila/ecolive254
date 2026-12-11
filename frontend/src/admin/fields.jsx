import { useRef, useState } from 'react'
import {
  ImagePlus, Upload, X, Loader2, CheckCircle2, TriangleAlert, Palette, Eraser,
} from 'lucide-react'
import { uploadImage } from '../lib/api'
import { ICONS } from '../lib/icons'
import { parseEmbed, EMBED_SERVICES } from '../lib/embeds'
import { EmbedFrame } from '../components/Embed'
import { TEXT_COLORS, applyColor, hasColor, isHex, ct } from '../lib/colorText'

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}
    </label>
  )
}

/**
 * Text input / textarea with colour formatting: select words, then click a corporate colour (green, brown,
 * white) or pick any exact colour (colour picker or hex code) and press Apply. Clear removes colour from the
 * selection (or from the whole field when nothing is selected). Stored as [brown]…[/brown] / [color=#hex]…[/color].
 */
export function ColorText({ value, onChange, multiline = false, rows = 4, className = 'input', ...rest }) {
  const ref = useRef(null)
  const sel = useRef({ start: 0, end: 0 })
  const [pick, setPick] = useState('#815229')
  const [hex, setHex] = useState('#815229')
  const remember = () => { const el = ref.current; if (el) sel.current = { start: el.selectionStart ?? 0, end: el.selectionEnd ?? 0 } }
  const apply = (color) => {
    const r = applyColor(value, sel.current.start, sel.current.end, color)
    onChange(r.value)
    sel.current = { start: r.start, end: r.end }
    requestAnimationFrame(() => { const el = ref.current; if (el) { el.focus(); el.setSelectionRange(r.start, r.end) } })
  }
  const keep = (e) => e.preventDefault() // buttons keep the text selection
  const Tag = multiline ? 'textarea' : 'input'
  const hexOk = isHex(hex)
  return (
    <span className="block">
      <Tag ref={ref} className={className} rows={multiline ? rows : undefined} value={value || ''}
        onChange={(e) => { onChange(e.target.value); remember() }} onSelect={remember} onKeyUp={remember} onMouseUp={remember} {...rest} />
      <span role="toolbar" aria-label="Text colour" className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
        <Palette className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="mr-1">Colour selected text:</span>
        {TEXT_COLORS.map((c) => (
          <button key={c.key} type="button" onMouseDown={keep} onClick={() => apply(c.key)} title={c.label + ' (' + c.hex + ')'} aria-label={'Colour selected text ' + c.label}
            className="h-6 w-6 rounded-full ring-1 ring-forest-900/25 transition hover:scale-110 focus-visible:ring-2" style={{ background: c.hex }} />
        ))}
        <span className="mx-1 h-4 w-px bg-forest-900/15" aria-hidden="true" />
        <input type="color" value={pick} onMouseDown={remember} onChange={(e) => { setPick(e.target.value); setHex(e.target.value) }} aria-label="Pick an exact colour"
          className="h-6 w-8 cursor-pointer rounded border border-forest-900/20 bg-white p-0" />
        <input value={hex} onChange={(e) => { const v = e.target.value.trim(); setHex(v); if (isHex(v)) setPick(v.toLowerCase()) }} onFocus={remember} aria-label="Exact colour as hex code"
          placeholder="#815229" maxLength={7} className={'w-20 rounded border px-1.5 py-0.5 font-mono text-[11px] ' + (hexOk ? 'border-forest-900/20' : 'border-red-400')} />
        <button type="button" onMouseDown={keep} onClick={() => hexOk && apply(hex)} disabled={!hexOk} className="rounded border border-forest-900/20 px-2 py-0.5 font-semibold text-ink-700 hover:bg-forest-50 disabled:opacity-40">Apply</button>
        <button type="button" onMouseDown={keep} onClick={() => apply(null)} title="Remove colour from the selection (or the whole field if nothing is selected)"
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-forest-50"><Eraser className="h-3.5 w-3.5" aria-hidden="true" />Clear</button>
      </span>
      {hasColor(value) && (
        <span className={'mt-2 block whitespace-pre-line rounded-lg px-3 py-2 text-sm ' + (/\[white\]/.test(value) ? 'bg-forest-700 text-white/85' : 'bg-forest-50 text-ink-700')}>
          <span className="mr-2 text-[10px] font-bold uppercase tracking-wider opacity-60">Preview</span>{ct(value)}
        </span>
      )}
    </span>
  )
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-3">
      <span className={`relative h-6 w-11 rounded-full transition ${checked ? 'bg-coast-600' : 'bg-forest-200'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
      <span className="text-sm font-medium text-ink-700">{label}</span>
    </button>
  )
}

export function ImageField({ value, onChange, label = 'Image', hint }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function pick(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const { url } = await uploadImage(file)
      onChange(url)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
      e.target.value = ''
    }
  }

  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-start gap-4">
        <div className="relative grid h-28 w-40 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-dashed border-forest-200 bg-forest-50">
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-8 w-8 text-forest-200" />}
          {busy && <div className="absolute inset-0 grid place-items-center bg-white/70"><Loader2 className="h-6 w-6 animate-spin text-brand-600" /></div>}
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => input.current?.click()} className="btn-ghost py-2" disabled={busy}>
            <Upload className="h-4 w-4" /> {value ? 'Replace' : 'Upload'}
          </button>
          {value && (
            <button type="button" onClick={() => onChange('')} className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
              <X className="h-3.5 w-3.5" /> Remove
            </button>
          )}
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={pick} />
        </div>
      </div>
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  )
}

export function IconPicker({ value, onChange }) {
  return (
    <div>
      <span className="label">Icon</span>
      <div className="grid grid-cols-8 gap-2 sm:grid-cols-10">
        {Object.entries(ICONS).map(([name, C]) => (
          <button
            key={name}
            type="button"
            title={name}
            onClick={() => onChange(name)}
            className={`grid aspect-square place-items-center rounded-lg border transition ${value === name ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-forest-100 text-ink-500 hover:border-brand-200'}`}
          >
            <C className="h-5 w-5" />
          </button>
        ))}
      </div>
    </div>
  )
}

// The story / page editor lives in ./editor (embeds, documents, media).
export { RichEditor } from './editor/RichEditor'

/** A single video / social media link with a live preview (e.g. a story's featured media). */
export function EmbedField({ label, hint, value, onChange }) {
  const url = value || ''
  const info = parseEmbed(url)
  return (
    <div>
      <Field label={label} hint={hint || `Optional. A public link from ${EMBED_SERVICES}.`}>
        <input className="input" type="url" placeholder="https://www.youtube.com/watch?v=…" value={url} onChange={(e) => onChange(e.target.value.trim())} />
      </Field>
      {url && (info ? (
        <div className="mt-3 max-w-xl rounded-xl bg-white p-3 ring-1 ring-forest-100">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-coast-700"><CheckCircle2 className="h-4 w-4" />{info.provider} — shown at the top of the story</p>
          <EmbedFrame info={info} caption={false} />
        </div>
      ) : (
        <p className="mt-2 flex items-center gap-2 text-sm text-red-600"><TriangleAlert className="h-4 w-4" />This link can’t be embedded. Check it’s a public post from one of the services above.</p>
      ))}
    </div>
  )
}
