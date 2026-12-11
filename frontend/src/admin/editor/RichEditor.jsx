// Story / page editor (TipTap). Text formatting plus pictures, documents, uploaded video/audio and
// embeds of social media posts (YouTube, TikTok, Instagram, Facebook, X, …).
//  - paste a supported link on its own → it becomes an embed
//  - paste or drop files → they upload and go in as the right block
import { useRef, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Placeholder from '@tiptap/extension-placeholder'
import { TextColor } from './textColor'
import { TEXT_COLORS, isHex } from '../../lib/colorText'
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, Heading2, Heading3, List, ListOrdered, Quote, Minus,
  AlignLeft, AlignCenter, Link2, ImagePlus, Clapperboard, Paperclip, Undo2, Redo2, Loader2, ScanText, Eraser,
} from 'lucide-react'
import { uploadFile } from '../../lib/api'
import { parseEmbed, EMBED_SERVICES } from '../../lib/embeds'
import { Embed, FileCard, Media, insertUpload } from './nodes'
import { MediaDialog } from './MediaDialog'
import { LinkDialog } from './LinkDialog'

export function RichEditor({ value, onChange, placeholder }) {
  const [dialog, setDialog] = useState(null) // 'link' | 'upload' (media dialog tabs) | 'hyperlink'
  const [busy, setBusy] = useState(0) // uploads in progress (paste / drop / picture button)
  const [error, setError] = useState('')
  const [pick, setPick] = useState('#815229') // exact colour (picker / hex code)
  const [hex, setHex] = useState('#815229')
  const imageInput = useRef(null)
  const editorRef = useRef(null)

  async function uploadAll(files) {
    const ed = editorRef.current
    if (!ed || !files.length) return
    setError('')
    for (const f of files) {
      setBusy((n) => n + 1)
      try { insertUpload(ed, await uploadFile(f)) } catch (e) { setError(`${f.name}: ${e.message}`) } finally { setBusy((n) => n - 1) }
    }
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Underline,
      TextColor,
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer' } }),
      Image.configure({ HTMLAttributes: { loading: 'lazy' } }),
      TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center'] }),
      Placeholder.configure({ placeholder: placeholder || 'Write your story… Paste a TikTok, Instagram, YouTube, Facebook or X link on its own line to embed it.' }),
      Embed, FileCard, Media,
    ],
    content: value || '',
    onUpdate: ({ editor: ed }) => onChange(ed.isEmpty ? '' : ed.getHTML()),
    editorProps: {
      attributes: {
        class: 'prose max-w-none min-h-[360px] px-5 py-4 outline-none prose-headings:font-display prose-img:rounded-xl prose-a:text-brand-600',
        'aria-label': 'Content editor',
      },
      handlePaste: (view, event) => {
        const files = [...(event.clipboardData?.files || [])]
        if (files.length) { event.preventDefault(); uploadAll(files); return true }
        const text = event.clipboardData?.getData('text/plain')?.trim()
        const info = text && !/\s/.test(text) ? parseEmbed(text) : null
        if (info) {
          editorRef.current?.chain().focus().insertContent({ type: 'embed', attrs: { url: info.url } }).run()
          return true
        }
        return false
      },
      handleKeyDown: (view, event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setDialog('hyperlink'); return true }
        return false
      },
      handleDrop: (view, event, slice, moved) => {
        const files = [...(event.dataTransfer?.files || [])]
        if (moved || !files.length) return false
        event.preventDefault()
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })
        if (pos) editorRef.current?.commands.setTextSelection(pos.pos)
        uploadAll(files)
        return true
      },
    },
  })
  editorRef.current = editor
  if (!editor) return null

  const words = editor.getText().trim().split(/\s+/).filter(Boolean).length

  const setLink = () => setDialog('hyperlink')

  function describeImage() {
    const alt = window.prompt('Describe this picture for people using screen readers', editor.getAttributes('image').alt || '')
    if (alt !== null) editor.chain().focus().updateAttributes('image', { alt: alt.trim() }).run()
  }

  const groups = [
    [
      ['Bold', Bold, () => editor.chain().focus().toggleBold().run(), editor.isActive('bold')],
      ['Italic', Italic, () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic')],
      ['Underline', UnderlineIcon, () => editor.chain().focus().toggleUnderline().run(), editor.isActive('underline')],
      ['Strikethrough', Strikethrough, () => editor.chain().focus().toggleStrike().run(), editor.isActive('strike')],
    ],
    [
      ['Heading', Heading2, () => editor.chain().focus().toggleHeading({ level: 2 }).run(), editor.isActive('heading', { level: 2 })],
      ['Sub-heading', Heading3, () => editor.chain().focus().toggleHeading({ level: 3 }).run(), editor.isActive('heading', { level: 3 })],
      ['Bullet list', List, () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList')],
      ['Numbered list', ListOrdered, () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList')],
      ['Quote', Quote, () => editor.chain().focus().toggleBlockquote().run(), editor.isActive('blockquote')],
      ['Divider line', Minus, () => editor.chain().focus().setHorizontalRule().run(), false],
    ],
    [
      ['Align left', AlignLeft, () => editor.chain().focus().setTextAlign('left').run(), editor.isActive({ textAlign: 'left' })],
      ['Centre', AlignCenter, () => editor.chain().focus().setTextAlign('center').run(), editor.isActive({ textAlign: 'center' })],
    ],
    [
      ['Link (Ctrl+K)', Link2, setLink, editor.isActive('link')],
      ['Insert picture', ImagePlus, () => imageInput.current?.click(), false],
      ['Embed video or social media post', Clapperboard, () => setDialog('link'), false],
      ['Attach document, video or audio', Paperclip, () => setDialog('upload'), false],
      ...(editor.isActive('image') ? [['Describe picture (alt text)', ScanText, describeImage, false]] : []),
    ],
    [
      ['Undo', Undo2, () => editor.chain().focus().undo().run(), false, !editor.can().undo()],
      ['Redo', Redo2, () => editor.chain().focus().redo().run(), false, !editor.can().redo()],
    ],
  ]

  return (
    <div className="rounded-xl border border-forest-100 bg-white focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100">
      <div role="toolbar" aria-label="Formatting" className="sticky top-16 z-10 flex flex-wrap items-center gap-1 rounded-t-xl border-b border-forest-100 bg-forest-50/95 p-2 backdrop-blur">
        {groups.map((g, i) => (
          <div key={i} className="flex items-center gap-0.5 border-forest-200 pr-1 [&:not(:last-child)]:border-r">
            {g.map(([label, Icon, run, active, disabled]) => (
              <button
                key={label} type="button" onClick={run} disabled={disabled} title={label} aria-label={label} aria-pressed={active || undefined}
                className={`grid h-9 w-9 place-items-center rounded-lg transition disabled:opacity-30 ${active ? 'bg-forest-700 text-white' : 'text-ink-700 hover:bg-forest-100'}`}
              ><Icon className="h-4 w-4" /></button>
            ))}
          </div>
        ))}
        <div role="group" aria-label="Text colour" className="flex flex-wrap items-center gap-1 pl-1">
          {TEXT_COLORS.map((c) => (
            <button key={c.key} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().setTextColor(c.key).run()}
              title={`Text colour: ${c.label} (${c.hex})`} aria-label={`Text colour ${c.label}`} aria-pressed={editor.isActive('textColor', { color: c.key }) || undefined}
              className={`h-6 w-6 rounded-full ring-1 transition hover:scale-110 ${editor.isActive('textColor', { color: c.key }) ? 'ring-2 ring-forest-700 ring-offset-1' : 'ring-forest-900/25'}`} style={{ background: c.hex }} />
          ))}
          <input type="color" value={pick} onChange={(e) => { setPick(e.target.value); setHex(e.target.value) }} aria-label="Pick an exact text colour" title="Pick an exact colour"
            className="ml-1 h-7 w-8 cursor-pointer rounded border border-forest-900/20 bg-white p-0" />
          <input value={hex} onChange={(e) => { const v = e.target.value.trim(); setHex(v); if (isHex(v)) setPick(v.toLowerCase()) }} aria-label="Exact text colour as hex code" placeholder="#815229" maxLength={7}
            className={`w-20 rounded border px-1.5 py-1 font-mono text-[11px] ${isHex(hex) ? 'border-forest-900/20' : 'border-red-400'}`} />
          <button type="button" onMouseDown={(e) => e.preventDefault()} disabled={!isHex(hex)} onClick={() => editor.chain().focus().setTextColor(hex.toLowerCase()).run()}
            className="rounded border border-forest-900/20 px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-forest-100 disabled:opacity-40">Apply</button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().unsetTextColor().run()} title="Remove text colour" aria-label="Remove text colour"
            className="grid h-9 w-9 place-items-center rounded-lg text-ink-700 hover:bg-forest-100"><Eraser className="h-4 w-4" /></button>
        </div>
        {busy > 0 && <span className="ml-auto inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-forest-700"><Loader2 className="h-3.5 w-3.5 animate-spin" />Uploading…</span>}
        <input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="hidden"
          onChange={(e) => { uploadAll([...e.target.files]); e.target.value = '' }} />
      </div>
      <EditorContent editor={editor} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-forest-100 bg-forest-50/40 px-4 py-2 text-xs text-ink-500">
        <span>Embeds: {EMBED_SERVICES}. Drag files in to attach them.</span>
        <span>{words} word{words === 1 ? '' : 's'}</span>
      </div>
      {error && <p role="alert" className="px-4 pb-3 text-sm font-medium text-red-600">{error}</p>}
      {dialog === 'hyperlink' && <LinkDialog editor={editor} onClose={() => setDialog(null)} />}
      {(dialog === 'link' || dialog === 'upload') && <MediaDialog editor={editor} initialTab={dialog} onClose={() => setDialog(null)} />}
    </div>
  )
}
