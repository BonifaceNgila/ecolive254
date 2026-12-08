import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link2, Upload, X, Loader2, CheckCircle2, TriangleAlert } from 'lucide-react'
import { uploadFile } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { parseEmbed, fileSize, EMBED_SERVICES } from '../../lib/embeds'
import { EmbedFrame } from '../../components/Embed'
import { insertUpload } from './nodes'

export const ACCEPT = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.odt', '.ods', '.odp', '.txt', '.csv',
  'video/mp4', 'video/webm', 'video/quicktime', '.mp4', '.webm', '.mov',
  'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', '.mp3', '.m4a', '.ogg', '.wav',
].join(',')

const isUrl = (s) => /^https?:\/\/\S+\.\S+/i.test(s.trim())

/** "Insert media" dialog: embed a social / web link, or upload a picture, document, video or audio file.
 *  Rendered in a portal and stops its own submit events: it lives inside the CMS item form, and a
 *  bubbling submit would save and close that form (React events bubble through portals too). */
export function MediaDialog({ editor, initialTab = 'link', onClose }) {
  const [tab, setTab] = useState(initialTab)
  const dialog = useRef(null)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    dialog.current?.querySelector('input:not([type=file]), button[data-autofocus]')?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [tab, onClose])

  return (
    createPortal(<div className="fixed inset-0 z-[60] grid place-items-center bg-forest-950/50 p-4" onSubmit={(e) => e.stopPropagation()} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="media-dialog-title" className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-forest-100 px-5 py-3">
          <h2 id="media-dialog-title" className="text-lg font-bold text-ink-900">Insert media</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-forest-50" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex gap-2 border-b border-forest-100 px-5 py-3" role="tablist">
          {[['link', Link2, 'Social media or web link'], ['upload', Upload, 'Upload a file']].map(([key, Icon, label]) => (
            <button
              key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold ${tab === key ? 'bg-forest-900 text-white' : 'border border-forest-100 text-ink-900 hover:border-forest-300'}`}
            ><Icon className="h-4 w-4" />{label}</button>
          ))}
        </div>
        <div className="overflow-y-auto p-5">
          {tab === 'link' ? <LinkTab editor={editor} onDone={onClose} /> : <UploadTab editor={editor} onDone={onClose} />}
        </div>
      </div>
    </div>, document.body)
  )
}

function LinkTab({ editor, onDone }) {
  const [url, setUrl] = useState('')
  const info = parseEmbed(url)
  const plainLink = !info && isUrl(url)

  function insert(e) {
    e.preventDefault()
    e.stopPropagation()
    if (info) editor.chain().focus().insertContent({ type: 'embed', attrs: { url: info.url } }).run()
    else if (plainLink) {
      const href = url.trim()
      editor.chain().focus().insertContent({ type: 'paragraph', content: [{ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }] }).run()
    } else return
    onDone()
  }

  return (
    <form onSubmit={insert} className="space-y-4">
      <label className="block">
        <span className="label">Paste a link</span>
        <input className="input" type="url" placeholder="https://www.tiktok.com/@ecolive254/video/…" value={url} onChange={(e) => setUrl(e.target.value)} />
        <span className="mt-1 block text-xs text-ink-500">Works with {EMBED_SERVICES}. Use the post’s “Share → Copy link”. Posts must be public.</span>
      </label>
      {info && (
        <div className="rounded-xl bg-forest-50/60 p-3">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-coast-700"><CheckCircle2 className="h-4 w-4" />{info.provider} — preview</p>
          <EmbedFrame info={info} caption={false} />
        </div>
      )}
      {plainLink && (
        <p className="flex items-start gap-2 rounded-xl bg-sun-100 p-3 text-sm text-ink-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />This site can’t be embedded, but you can insert it as a link.
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className="btn-ghost py-2">Cancel</button>
        <button className="btn-primary py-2" disabled={!info && !plainLink}>{plainLink ? 'Insert as link' : 'Insert'}</button>
      </div>
    </form>
  )
}

function UploadTab({ editor, onDone }) {
  const { data: limits } = useFetch('admin/files/limits')
  const [progress, setProgress] = useState(null)
  const [file, setFile] = useState(null) // upload result waiting for options
  const [alt, setAlt] = useState('')
  const [pdfPreview, setPdfPreview] = useState(true)
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const input = useRef(null)

  async function start(f) {
    if (!f) return
    setError('')
    setProgress(0)
    try {
      const r = await uploadFile(f, setProgress)
      // Images and PDFs have a choice to make; everything else goes straight in
      if (r.kind === 'image' || r.ext === 'pdf') { setFile(r); setAlt('') } else { insertUpload(editor, r); onDone() }
    } catch (e) { setError(e.message) } finally { setProgress(null) }
  }

  function insert(e) {
    e.preventDefault()
    e.stopPropagation()
    insertUpload(editor, file, { alt: alt.trim(), pdfPreview })
    onDone()
  }

  if (file) {
    return (
      <form onSubmit={insert} className="space-y-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-coast-700"><CheckCircle2 className="h-4 w-4" />Uploaded {file.name} ({fileSize(file.size)})</p>
        {file.kind === 'image' ? (
          <>
            <img src={file.url} alt="" className="max-h-64 rounded-xl ring-1 ring-forest-100" />
            <label className="block">
              <span className="label">Describe the picture</span>
              <input className="input" placeholder="e.g. Volunteers planting mangrove seedlings at Gazi Bay" maxLength={250} value={alt} onChange={(e) => setAlt(e.target.value)} />
              <span className="mt-1 block text-xs text-ink-500">Read aloud by screen readers. Leave empty only if the picture is decoration.</span>
            </label>
          </>
        ) : (
          <fieldset className="space-y-2 text-sm">
            <legend className="label">How should the PDF appear?</legend>
            <label className="flex items-start gap-2"><input type="radio" className="mt-1 accent-forest-600" checked={pdfPreview} onChange={() => setPdfPreview(true)} /><span><strong>Show it in the story</strong> — readers can scroll through it, with a download link</span></label>
            <label className="flex items-start gap-2"><input type="radio" className="mt-1 accent-forest-600" checked={!pdfPreview} onChange={() => setPdfPreview(false)} /><span><strong>Attachment card</strong> — a compact card readers click to open</span></label>
          </fieldset>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setFile(null)} className="btn-ghost py-2">Back</button>
          <button className="btn-primary py-2" data-autofocus>Insert</button>
        </div>
      </form>
    )
  }

  return (
    <div className="space-y-4">
      <button
        type="button" data-autofocus disabled={progress !== null}
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); start(e.dataTransfer.files?.[0]) }}
        className={`flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${drag ? 'border-brand-400 bg-brand-50' : 'border-forest-200 hover:border-forest-400 hover:bg-forest-50/50'}`}
      >
        {progress !== null ? (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-forest-600" />
            <span className="font-semibold text-ink-900">Uploading… {progress}%</span>
            <span className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-forest-100"><span className="block h-full bg-forest-600 transition-all" style={{ width: `${progress}%` }} /></span>
          </>
        ) : (
          <>
            <Upload className="h-8 w-8 text-forest-600" />
            <span className="font-semibold text-ink-900">Choose a file or drag it here</span>
            <span className="text-sm text-ink-500">Pictures, PDF, Word, Excel, PowerPoint, text/CSV, MP4/WebM video, MP3/M4A audio{limits ? ` · up to ${limits.maxUploadMb} MB` : ''}</span>
          </>
        )}
      </button>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => { start(e.target.files?.[0]); e.target.value = '' }} />
      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
      <p className="text-xs text-ink-500">Long videos load faster for readers if you post them on YouTube, Facebook or TikTok and paste the link instead.</p>
    </div>
  )
}
