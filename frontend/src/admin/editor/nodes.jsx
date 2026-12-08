// Custom editor blocks. What they save is plain, safe HTML that lib/richtext.js turns into players:
//   embed     <div data-embed="https://www.youtube.com/watch?v=…"></div>
//   fileCard  <a data-file data-name="Report.pdf" data-size="123456" href="/api/uploads/…">Report.pdf</a>
//   media     <video src="/api/uploads/…" controls></video>  /  <audio …>
import { Node, mergeAttributes, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react'
import { FileText, Film, Music, Trash2, ExternalLink, TriangleAlert } from 'lucide-react'
import { parseEmbed, fileSize, fileType } from '../../lib/embeds'
import { EmbedFrame } from '../../components/Embed'

function BlockShell({ selected, icon: Icon, label, href, onRemove, children }) {
  return (
    <NodeViewWrapper
      contentEditable={false} data-drag-handle
      className={`not-prose my-5 overflow-hidden rounded-xl bg-white ring-2 transition ${selected ? 'ring-brand-400' : 'ring-forest-100 hover:ring-forest-300'}`}
    >
      <div className="flex items-center gap-2 border-b border-forest-100 bg-forest-50/70 px-3 py-1.5 text-xs font-semibold text-ink-700">
        <Icon className="h-3.5 w-3.5 text-forest-600" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {href && <a href={href} target="_blank" rel="noopener noreferrer" className="rounded p-1 hover:bg-forest-100" title="Open in a new tab"><ExternalLink className="h-3.5 w-3.5" /></a>}
        <button type="button" onClick={onRemove} className="rounded p-1 text-red-600 hover:bg-red-50" title="Remove"><Trash2 className="h-3.5 w-3.5" /></button>
      </div>
      <div className="p-3">{children}</div>
    </NodeViewWrapper>
  )
}

function EmbedView({ node, selected, deleteNode }) {
  const info = parseEmbed(node.attrs.url)
  return (
    <BlockShell selected={selected} icon={info?.provider === 'PDF' ? FileText : Film} label={info ? `${info.provider} · ${node.attrs.url}` : node.attrs.url} href={node.attrs.url} onRemove={deleteNode}>
      {info ? <EmbedFrame info={info} interactive={false} caption={false} /> : (
        <p className="flex items-center gap-2 text-sm text-red-600"><TriangleAlert className="h-4 w-4" />This link can’t be embedded. It will show as a plain link.</p>
      )}
    </BlockShell>
  )
}

export const Embed = Node.create({
  name: 'embed',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return { url: { default: '', parseHTML: (el) => el.getAttribute('data-embed'), renderHTML: (a) => ({ 'data-embed': a.url }) } }
  },
  parseHTML() { return [{ tag: 'div[data-embed]' }] },
  renderHTML({ HTMLAttributes }) { return ['div', mergeAttributes(HTMLAttributes, { class: 'embed' })] },
  addNodeView() { return ReactNodeViewRenderer(EmbedView) },
})

function FileCardView({ node, selected, deleteNode }) {
  const { href, name, size } = node.attrs
  const type = fileType(name || href)
  return (
    <BlockShell selected={selected} icon={FileText} label="Document" href={href} onRemove={deleteNode}>
      <div className="flex items-center gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-forest-600 text-[11px] font-extrabold uppercase text-white">{type.slice(0, 4)}</span>
        <span className="min-w-0">
          <span className="block truncate font-semibold text-ink-900">{name || 'Document'}</span>
          <span className="text-sm text-ink-500">{[type, size ? fileSize(size) : ''].filter(Boolean).join(' · ')} · readers can open or download it</span>
        </span>
      </div>
    </BlockShell>
  )
}

export const FileCard = Node.create({
  name: 'fileCard',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      href: { default: '', parseHTML: (el) => el.getAttribute('href'), renderHTML: (a) => ({ href: a.href }) },
      name: { default: '', parseHTML: (el) => el.getAttribute('data-name') || el.textContent, renderHTML: (a) => ({ 'data-name': a.name }) },
      size: { default: null, parseHTML: (el) => el.getAttribute('data-size'), renderHTML: (a) => (a.size ? { 'data-size': a.size } : {}) },
    }
  },
  // Higher priority than the Link mark, which would otherwise claim these <a> tags
  parseHTML() { return [{ tag: 'a[data-file]', priority: 100 }] },
  renderHTML({ node, HTMLAttributes }) { return ['a', mergeAttributes(HTMLAttributes, { 'data-file': '' }), node.attrs.name || 'Document'] },
  addNodeView() { return ReactNodeViewRenderer(FileCardView) },
})

function MediaView({ node, selected, deleteNode }) {
  const { src, kind } = node.attrs
  return (
    <BlockShell selected={selected} icon={kind === 'audio' ? Music : Film} label={kind === 'audio' ? 'Audio' : 'Video'} href={src} onRemove={deleteNode}>
      {kind === 'audio'
        ? <audio src={src} controls preload="metadata" className="w-full" />
        : <video src={src} controls preload="metadata" className="max-h-[420px] w-full rounded-lg bg-black" />}
    </BlockShell>
  )
}

export const Media = Node.create({
  name: 'media',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: '' }, kind: { default: 'video', rendered: false } }
  },
  parseHTML() {
    return [
      { tag: 'video[src]', getAttrs: (el) => ({ src: el.getAttribute('src'), kind: 'video' }) },
      { tag: 'audio[src]', getAttrs: (el) => ({ src: el.getAttribute('src'), kind: 'audio' }) },
    ]
  },
  renderHTML({ node }) { return [node.attrs.kind === 'audio' ? 'audio' : 'video', { src: node.attrs.src, controls: 'true', preload: 'metadata' }] },
  addNodeView() { return ReactNodeViewRenderer(MediaView) },
})

/** Insert an uploaded file as the right kind of block. `pdfPreview` shows PDFs in a viewer. */
export function insertUpload(editor, file, { alt = '', pdfPreview = false } = {}) {
  const chain = editor.chain().focus()
  if (file.kind === 'image') return chain.setImage({ src: file.url, alt }).run()
  if (file.kind === 'video' || file.kind === 'audio') return chain.insertContent({ type: 'media', attrs: { src: file.url, kind: file.kind } }).run()
  if (file.ext === 'pdf' && pdfPreview) return chain.insertContent({ type: 'embed', attrs: { url: file.url } }).run()
  return chain.insertContent({ type: 'fileCard', attrs: { href: file.url, name: file.name, size: file.size } }).run()
}
