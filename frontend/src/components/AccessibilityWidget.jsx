import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Accessibility, X, ZoomIn, ZoomOut, Contrast, Droplet, Type, AlignJustify, Link2, MousePointer2, PauseCircle,
  Ruler, Volume2, Square, RotateCcw,
} from 'lucide-react'

// Accessibility menu: text size, contrast, readable font, spacing, link highlighting,
// big cursor, pause animations, reading guide and read-aloud. Preferences are saved per visitor.
const STORAGE_KEY = 'wfs_a11y'
const DEFAULTS = { size: 100, contrast: false, grayscale: false, font: false, spacing: false, links: false, cursor: false, noanim: false, guide: false }
const TOGGLES = [
  { key: 'contrast', label: 'High contrast', icon: Contrast },
  { key: 'grayscale', label: 'Grayscale', icon: Droplet },
  { key: 'font', label: 'Readable font', icon: Type },
  { key: 'spacing', label: 'Text spacing', icon: AlignJustify },
  { key: 'links', label: 'Highlight links', icon: Link2 },
  { key: 'cursor', label: 'Big cursor', icon: MousePointer2 },
  { key: 'noanim', label: 'Stop animations', icon: PauseCircle },
  { key: 'guide', label: 'Reading guide', icon: Ruler },
]

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') } } catch { return DEFAULTS }
}

export default function AccessibilityWidget() {
  // In the CMS the bottom-left corner holds "Sign out" and the bottom-right the Save bar, so the button sits a little higher there
  const inAdmin = useLocation().pathname.startsWith('/admin')
  const [open, setOpen] = useState(false)
  const [prefs, setPrefs] = useState(load)
  const [speaking, setSpeaking] = useState(false)
  const [guideY, setGuideY] = useState(-100)
  const panelRef = useRef(null)
  const buttonRef = useRef(null)
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

  // Apply preferences to the <html> element
  useEffect(() => {
    const html = document.documentElement
    html.style.fontSize = prefs.size === 100 ? '' : `${prefs.size}%`
    TOGGLES.forEach(({ key }) => html.classList.toggle(`a11y-${key}`, !!prefs[key]))
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)) } catch { /* storage blocked */ }
  }, [prefs])

  // Reading guide follows the pointer
  useEffect(() => {
    if (!prefs.guide) return
    const move = (e) => setGuideY(e.clientY)
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [prefs.guide])

  // Keyboard: Alt+A toggles the menu, Escape closes it
  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey && (e.key === 'a' || e.key === 'A')) { e.preventDefault(); setOpen((o) => !o) }
      if (e.key === 'Escape' && open) { setOpen(false); buttonRef.current?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => { if (open) panelRef.current?.querySelector('button')?.focus() }, [open])

  const stopSpeaking = useCallback(() => {
    if (canSpeak) window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [canSpeak])

  useEffect(() => stopSpeaking, [stopSpeaking])

  function readAloud() {
    if (!canSpeak) return
    if (speaking) return stopSpeaking()
    const selection = window.getSelection()?.toString().trim()
    const text = selection || document.querySelector('main')?.innerText || ''
    // Browsers cut off very long utterances, so read in sentence-sized chunks
    const chunks = text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g) || []
    window.speechSynthesis.cancel()
    chunks.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk.trim())
      u.lang = 'en-GB'
      u.rate = 0.95
      if (i === chunks.length - 1) u.onend = () => setSpeaking(false)
      window.speechSynthesis.speak(u)
    })
    setSpeaking(chunks.length > 0)
  }

  const set = (patch) => setPrefs((p) => ({ ...p, ...patch }))
  const changed = JSON.stringify(prefs) !== JSON.stringify(DEFAULTS)

  return (
    <>
      {prefs.guide && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 z-[70] h-10 -translate-y-1/2 border-y-2 border-sun-400 bg-sun-400/10" style={{ top: guideY }} />
      )}

      <button
        ref={buttonRef}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="a11y-panel"
        aria-label="Accessibility options (Alt + A)"
        title="Accessibility options (Alt + A)"
        className={`a11y-keep fixed ${inAdmin ? 'bottom-20 left-5' : 'bottom-5 left-5'} z-[65] grid h-14 w-14 place-items-center rounded-full bg-forest-700 text-white shadow-lg ring-4 ring-white transition hover:scale-110 hover:bg-forest-800`}
      >
        <Accessibility className="h-7 w-7" aria-hidden="true" />
        {changed && <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full bg-sun-400 ring-2 ring-white" aria-hidden="true" />}
      </button>

      {open && (
        <div
          id="a11y-panel"
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby="a11y-title"
          className={`a11y-keep fixed ${inAdmin ? 'bottom-40' : 'bottom-24'} left-4 z-[65] max-h-[calc(100vh-8rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-3xl bg-white shadow-2xl ring-1 ring-forest-100`}
        >
          <div className="flex items-center justify-between rounded-t-3xl bg-forest-700 px-5 py-4 text-white">
            <h2 id="a11y-title" className="flex items-center gap-2 text-lg font-semibold !text-white">
              <Accessibility className="h-5 w-5" aria-hidden="true" /> Accessibility
            </h2>
            <button onClick={() => setOpen(false)} className="rounded-full p-1.5 hover:bg-white/15" aria-label="Close accessibility menu"><X className="h-5 w-5" /></button>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <p id="a11y-size" className="mb-2 text-sm font-semibold text-ink-900">Text size</p>
              <div className="flex items-center gap-2" role="group" aria-labelledby="a11y-size">
                <button onClick={() => set({ size: Math.max(90, prefs.size - 10) })} disabled={prefs.size <= 90} className="grid h-11 flex-1 place-items-center rounded-xl bg-forest-50 text-forest-700 hover:bg-forest-100 disabled:opacity-40" aria-label="Decrease text size"><ZoomOut className="h-5 w-5" /></button>
                <span className="w-16 text-center font-display text-lg font-bold text-forest-900" aria-live="polite">{prefs.size}%</span>
                <button onClick={() => set({ size: Math.min(150, prefs.size + 10) })} disabled={prefs.size >= 150} className="grid h-11 flex-1 place-items-center rounded-xl bg-forest-50 text-forest-700 hover:bg-forest-100 disabled:opacity-40" aria-label="Increase text size"><ZoomIn className="h-5 w-5" /></button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {TOGGLES.map(({ key, label, icon: I }) => (
                <button
                  key={key}
                  onClick={() => set({ [key]: !prefs[key] })}
                  aria-pressed={!!prefs[key]}
                  className={`flex flex-col items-center gap-2 rounded-2xl border-2 px-2 py-3.5 text-xs font-semibold transition ${prefs[key] ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-forest-100 text-ink-700 hover:border-forest-200'}`}
                >
                  <I className="h-6 w-6" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>

            {canSpeak && (
              <button onClick={readAloud} aria-pressed={speaking} className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition ${speaking ? 'bg-brand-600 text-white' : 'bg-coast-50 text-coast-700 hover:bg-coast-100'}`}>
                {speaking ? <Square className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-5 w-5" aria-hidden="true" />}
                {speaking ? 'Stop reading' : 'Read page aloud'}
              </button>
            )}
            {canSpeak && <p className="-mt-3 text-center text-[11px] text-ink-500">Tip: select some text first to read only that part.</p>}

            <button onClick={() => { setPrefs(DEFAULTS); stopSpeaking() }} disabled={!changed} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-forest-100 px-4 py-3 text-sm font-semibold text-ink-700 hover:bg-forest-50 disabled:opacity-40">
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset all settings
            </button>
          </div>
        </div>
      )}
    </>
  )
}
