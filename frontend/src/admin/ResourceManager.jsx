import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Plus, Pencil, Trash2, ArrowLeft, Save, Search, ImageOff, UserCheck, ExternalLink, History, CheckCircle2, Loader2 } from 'lucide-react'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import { Icon } from '../lib/icons'
import { categoryLabel, formatDate } from '../lib/format'
import { Loading } from '../components/ui'
import { RESOURCES } from './resources'
import { ColorText, EmbedField, Field, IconPicker, ImageField, RichEditor, Toggle } from './fields'

// Fields with no colour formatting: links, and album names (used to group the gallery).
const NO_COLOR = new Set(['url', 'album'])
import { HistoryPanel } from './AuditLog'
import { ProgramCard, PostCard } from '../components/Cards'

export default function ResourceManager() {
  const { resource } = useParams()
  const def = RESOURCES[resource]
  // The open item belongs to one content type; switching type (e.g. Programs → Stories) shows the list.
  // (A reset effect here would run after the list's own effect and undo deep links like ?new=1.)
  const [open, setOpen] = useState({ resource, item: null }) // item: null = list, {} = new, {id..} = edit
  const editing = open.resource === resource ? open.item : null
  const setEditing = useCallback((item) => setOpen({ resource, item }), [resource])
  if (!def) return <Navigate to="/admin" />
  if (editing) return <Editor key={editing.id || 'new'} resource={resource} def={def} item={editing} onDone={() => setEditing(null)} />
  return <List resource={resource} def={def} onEdit={setEditing} />
}

function List({ resource, def, onEdit }) {
  const { data, loading, reload } = useFetch(`admin/${resource}`)
  const [q, setQ] = useState('')
  const [params, setParams] = useSearchParams()

  // Deep link: /admin/team?edit=5 opens that item straight away (used from Users and My account)
  useEffect(() => {
    if (params.get('new')) { setParams({}, { replace: true }); onEdit({ ...def.defaults }); return }
    const id = Number(params.get('edit'))
    const row = id && data?.find((r) => r.id === id)
    if (row) { setParams({}, { replace: true }); onEdit(row) }
  }, [data, params, setParams, onEdit, def.defaults])

  async function remove(item) {
    if (!window.confirm(`Delete this ${def.singular}? This cannot be undone.`)) return
    await api(`admin/${resource}/${item.id}`, { method: 'DELETE' })
    reload()
  }

  const rows = (data || []).filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()))

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{def.title}</h1>
          <p className="mt-1 text-sm text-ink-500">{def.hint}</p>
        </div>
        <button onClick={() => onEdit({ ...def.defaults })} className="btn-primary">
          <Plus className="h-4 w-4" /> Add {def.singular}
        </button>
      </div>

      <div className="card mt-6 overflow-hidden">
        <div className="border-b border-forest-100 p-4">
          <div className="relative max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input className="input py-2 pl-9" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        {loading ? (
          <Loading className="py-16" />
        ) : rows.length === 0 ? (
          <p className="p-12 text-center text-ink-500">Nothing here yet. Click “Add {def.singular}” to create one.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-forest-50/60 text-xs uppercase tracking-wider text-ink-500">
                <tr>
                  {def.columns.map((c) => (
                    <th key={c} className="px-4 py-3 font-semibold">{c === 'published' ? 'Status' : c === 'published_at' ? 'Date' : c === 'sort_order' ? 'Order' : c === 'user_name' ? 'CMS account' : ['image', 'photo', 'logo', 'icon'].includes(c) ? '' : c}</th>
                  ))}
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-forest-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-forest-50/40">
                    {def.columns.map((c) => <td key={c} className="px-4 py-3 align-middle">{renderCell(c, r[c])}</td>)}
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button onClick={() => onEdit(r)} className="rounded-lg p-2 text-forest-700 hover:bg-forest-100" title="Edit"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => remove(r)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" title="Delete"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function renderCell(col, v) {
  if (['image', 'photo', 'logo'].includes(col)) {
    return v ? <img src={v} alt="" className="h-12 w-16 rounded-lg object-cover" /> : <span className="grid h-12 w-16 place-items-center rounded-lg bg-forest-50 text-forest-200"><ImageOff className="h-4 w-4" /></span>
  }
  if (col === 'icon') return <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-600"><Icon name={v} className="h-5 w-5" /></span>
  if (col === 'published') {
    return Number(v) ? <span className="rounded-full bg-coast-50 px-2.5 py-1 text-xs font-semibold text-coast-700">Published</span> : <span className="rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-ink-500">Hidden</span>
  }
  if (col === 'user_name') {
    return v
      ? <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-700"><UserCheck className="h-3.5 w-3.5" />{v}</span>
      : <span className="text-xs text-ink-500">Not linked</span>
  }
  if (col === 'category') return categoryLabel(v)
  if (col === 'published_at') return <span className="whitespace-nowrap">{formatDate(v)}</span>
  if (col === 'title' || col === 'name') return <span className="font-semibold text-ink-900">{v}</span>
  return <span className="line-clamp-2 max-w-sm text-ink-500">{v}</span>
}

// ---------- Item form ----------
// Built so work is never lost:
//  - nothing submits the form by accident (no submit buttons; Enter in a one-line field does nothing)
//  - "Save" keeps you on the page; "Save & close" goes back to the list
//  - leaving with unsaved changes asks first, and an unsaved draft is kept in this browser
//    so it can be restored after a crash, a closed tab or a session timeout
const toForm = (item) => ({ ...item, published_at: item.published_at ? String(item.published_at).slice(0, 10) : '' })
const draftKeyFor = (resource, id) => `wfs-draft:${resource}:${id || 'new'}`
function readDraft(key) {
  try { const d = JSON.parse(localStorage.getItem(key) || 'null'); return d?.form ? d : null } catch { return null }
}
function writeDraft(key, form) { try { localStorage.setItem(key, JSON.stringify({ form, at: Date.now() })) } catch { /* storage full or blocked */ } }
function clearDraft(key) { try { localStorage.removeItem(key) } catch { /* ignore */ } }

function Editor({ resource, def, item, onDone }) {
  const initial = useMemo(() => toForm(item), [item])
  const [form, setForm] = useState(initial)
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initial))
  const [id, setId] = useState(item.id || null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [rev, setRev] = useState(0) // bumps to reload the rich editor after restoring a draft
  const draftKey = draftKeyFor(resource, id)
  const [draft, setDraft] = useState(() => {
    const d = readDraft(draftKeyFor(resource, item.id))
    return d && JSON.stringify(d.form) !== JSON.stringify(initial) ? d : null
  })
  const dirty = JSON.stringify(form) !== savedJson
  const set = (name) => (value) => setForm((f) => ({ ...f, [name]: value }))

  // Keep an unsaved draft in this browser (not while the "restore?" question is showing)
  useEffect(() => {
    if (draft) return
    if (!dirty) { clearDraft(draftKey); return }
    const t = setTimeout(() => writeDraft(draftKey, form), 600)
    return () => clearTimeout(t)
  }, [form, dirty, draftKey, draft])

  // Warn before closing the tab with unsaved changes
  useEffect(() => {
    if (!dirty) return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  async function save({ close = false } = {}) {
    if (busy) return
    setError('')
    const missing = def.fields.find((f) => f.required && !String(form[f.name] ?? '').trim())
    if (missing) { setError(`${missing.label} is required.`); return }
    setBusy(true)
    const sent = form
    const payload = {}
    def.fields.forEach((f) => { if (sent[f.name] !== undefined) payload[f.name] = sent[f.name] })
    try {
      const row = id
        ? await api(`admin/${resource}/${id}`, { method: 'PUT', body: payload })
        : await api(`admin/${resource}`, { method: 'POST', body: payload })
      clearDraft(draftKeyFor(resource, id))
      clearDraft(draftKeyFor(resource, row.id))
      setId(row.id)
      // keep anything typed while saving; remember what the server now has
      const merged = { ...sent, slug: row.slug ?? sent.slug }
      setForm((f) => (f === sent ? merged : { ...f, slug: row.slug ?? f.slug }))
      setSavedJson(JSON.stringify(merged))
      if (close) { onDone(); return }
      setNotice(id ? 'Changes saved' : `${def.singular[0].toUpperCase()}${def.singular.slice(1)} created`)
      setTimeout(() => setNotice(''), 3000)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function leave() {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving them?')) return
    clearDraft(draftKey)
    onDone()
  }

  function restoreDraft() {
    setForm(draft.form)
    setDraft(null)
    setRev((r) => r + 1)
  }
  function discardDraft() {
    clearDraft(draftKeyFor(resource, item.id))
    setDraft(null)
  }

  // Ctrl/Cmd+S saves. Enter in a one-line field must not submit or close anything.
  function onKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return }
    // Dialogs (link, media) are portals: their keys bubble here in React but are not inside the form
    if (!e.currentTarget.contains(e.target)) return
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes(e.target.type)) e.preventDefault()
  }

  const main = def.fields.filter((f) => !f.side)
  const publish = def.fields.filter((f) => f.side === 'publish')
  const side = def.fields.filter((f) => f.side === true)
  const hasSidebar = publish.length + side.length > 0
  const published = 'published' in form ? !!Number(form.published) : null
  const viewUrl = id && published && form.slug && def.path ? `${def.path}/${form.slug}` : null
  const field = (f) => <div key={`${f.name}-${f.type === 'rich' ? rev : 0}`}>{renderField(f, form[f.name], set(f.name))}</div>

  return (
    <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation() }} onKeyDown={onKeyDown} noValidate>
      <button type="button" onClick={leave} className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Back to {def.title}
      </button>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{id ? `Edit ${def.singular}` : `New ${def.singular}`}</h1>
        {published !== null && (published
          ? <span className="rounded-full bg-coast-50 px-2.5 py-1 text-xs font-semibold text-coast-700">Visible on website</span>
          : <span className="rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-ink-500">Hidden</span>)}
        {viewUrl && <a href={viewUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline"><ExternalLink className="h-4 w-4" />View on website</a>}
      </div>

      {draft && (
        <div role="status" className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-sun-400/60 bg-sun-100 px-4 py-3 text-sm text-ink-900">
          <History className="h-5 w-5 shrink-0 text-sun-500" aria-hidden="true" />
          <span className="flex-1">You have unsaved changes from {new Date(draft.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}. Restore them?</span>
          <button type="button" onClick={restoreDraft} className="btn-dark py-2">Restore</button>
          <button type="button" onClick={discardDraft} className="btn-ghost bg-white py-2">Discard</button>
        </div>
      )}

      <div className={`mt-6 grid gap-6 ${hasSidebar ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : ''}`}>
        <div className="card min-w-0 space-y-6 p-6 sm:p-8">{main.map(field)}</div>
        {hasSidebar && (
          <aside className="min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start">
            {publish.length > 0 && (
              <div className="card space-y-5 p-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-ink-500">Publishing</h2>
                {publish.map(field)}
              </div>
            )}
            {side.length > 0 && <div className="card space-y-6 p-5">{side.map(field)}</div>}
            {def.preview && <Preview kind={def.preview} form={form} />}
          </aside>
        )}
      </div>

      {id && <HistoryPanel type={resource} id={id} />}

      <div className="sticky bottom-0 z-20 mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-forest-100 bg-forest-50/95 py-4 backdrop-blur">
        <p className="mr-auto flex items-center gap-2 text-sm" aria-live="polite">
          {error
            ? <span className="font-medium text-red-600">{error}</span>
            : notice
              ? <span className="flex items-center gap-1.5 font-medium text-coast-700"><CheckCircle2 className="h-4 w-4" />{notice}</span>
              : dirty
                ? <span className="flex items-center gap-1.5 text-ink-500"><span className="h-2 w-2 rounded-full bg-sun-500" />Unsaved changes</span>
                : id ? <span className="text-ink-500">All changes saved</span> : null}
        </p>
        <span className="hidden text-xs text-ink-500 sm:inline">Ctrl+S to save</span>
        <button type="button" onClick={leave} className="btn-ghost">Cancel</button>
        <button type="button" onClick={() => save({ close: true })} className="btn-ghost bg-white" disabled={busy}>Save & close</button>
        <button type="button" onClick={() => save()} className="btn-primary" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}

/** How the item will look on the website, updated as you type */
function Preview({ kind, form }) {
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-bold uppercase tracking-wider text-ink-500">Preview</h2>
      <div inert aria-hidden="true" className="pointer-events-none flex select-none">
        {kind === 'program'
          ? <ProgramCard p={{ ...form, title: form.title || 'Program name', summary: form.summary || 'A short summary of the program appears here.' }} />
          : <PostCard post={{ ...form, title: form.title || 'Story title', excerpt: form.excerpt || 'The short summary appears here.', published_at: form.published_at || new Date().toISOString().slice(0, 10) }} />}
      </div>
    </div>
  )
}

/** Choose the CMS account linked to a team card. Accounts already on another card are disabled. */
function UserPicker({ label, hint, value, onChange }) {
  const { data: users } = useFetch('admin/users/options')
  const current = Number(value) || ''
  return (
    <Field label={label} hint={hint}>
      <select className="input max-w-sm" value={current} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">— Not linked —</option>
        {users?.map((u) => {
          const taken = u.team_id && u.id !== current
          return <option key={u.id} value={u.id} disabled={taken}>{u.name}{taken ? ' (already on another card)' : ''}</option>
        })}
      </select>
    </Field>
  )
}

function renderField(f, value, onChange) {
  switch (f.type) {
    case 'textarea':
      return <Field label={f.label} hint={f.hint}><ColorText multiline className="input min-h-[100px]" required={f.required} value={value} onChange={onChange} /></Field>
    case 'rich':
      return <div><span className="label">{f.label}</span><RichEditor value={value} onChange={onChange} /></div>
    case 'embed':
      return <EmbedField label={f.label} hint={f.hint} value={value} onChange={onChange} />
    case 'image':
      return <ImageField label={f.label} hint={f.hint} value={value} onChange={onChange} />
    case 'icon':
      return <IconPicker value={value} onChange={onChange} />
    case 'user':
      return <UserPicker label={f.label} hint={f.hint} value={value} onChange={onChange} />
    case 'toggle':
      return <Toggle label={f.label} checked={!!Number(value)} onChange={(v) => onChange(v ? 1 : 0)} />
    case 'number':
      return <Field label={f.label} hint={f.hint}><input type="number" className="input max-w-[160px]" value={value ?? 0} onChange={(e) => onChange(e.target.value)} /></Field>
    case 'date':
      return <Field label={f.label} hint={f.hint}><input type="date" className="input max-w-[220px]" value={value || ''} onChange={(e) => onChange(e.target.value)} /></Field>
    case 'select':
      return (
        <Field label={f.label} hint={f.hint}>
          <select className="input max-w-xs" value={value || ''} onChange={(e) => onChange(e.target.value)}>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
      )
    default:
      if (NO_COLOR.has(f.name)) return <Field label={f.label} hint={f.hint}><input className="input" required={f.required} value={value || ''} onChange={(e) => onChange(e.target.value)} /></Field>
      return <Field label={f.label} hint={f.hint}><ColorText required={f.required} value={value} onChange={onChange} /></Field>
  }
}
