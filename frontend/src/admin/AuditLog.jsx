// Audit log (admins): every sign-in, change and refusal in the CMS, with who, when, where from and
// exactly what changed. Filters live in the URL, so links like /admin/audit?actor=3 work.
import { Fragment, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ScrollText, Search, Download, ShieldCheck, ShieldAlert, ChevronDown, ChevronRight, X, Loader2, Users as UsersIcon,
  LogIn, FileText, Settings, Inbox, Upload, ShieldX, Server, History, MailPlus,
} from 'lucide-react'
import { api, auth } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import { timeAgo } from '../lib/format'
import { describeDevice } from '../lib/ua'
import { Loading } from '../components/ui'

export const CATEGORIES = {
  auth: { label: 'Sign-in & account', icon: LogIn, tone: 'bg-forest-100 text-forest-700' },
  content: { label: 'Content', icon: FileText, tone: 'bg-brand-50 text-brand-700' },
  users: { label: 'Users', icon: UsersIcon, tone: 'bg-coast-50 text-coast-700' },
  settings: { label: 'Settings', icon: Settings, tone: 'bg-sun-100 text-ink-900' },
  messages: { label: 'Inbox', icon: Inbox, tone: 'bg-forest-50 text-forest-700' },
  subscribers: { label: 'Newsletter', icon: MailPlus, tone: 'bg-brand-50 text-brand-700' },
  files: { label: 'Uploads', icon: Upload, tone: 'bg-coast-50 text-coast-700' },
  security: { label: 'Security', icon: ShieldX, tone: 'bg-red-50 text-red-700' },
  audit: { label: 'Audit log', icon: ScrollText, tone: 'bg-ink-500/10 text-ink-700' },
  system: { label: 'System', icon: Server, tone: 'bg-ink-500/10 text-ink-700' },
}
const OUTCOMES = { success: ['Success', 'bg-coast-50 text-coast-700'], failure: ['Failed', 'bg-sun-100 text-ink-900'], denied: ['Denied', 'bg-red-50 text-red-700'] }
const ENTITY_NAMES = { posts: 'Story', programs: 'Program', team: 'Team card', gallery: 'Gallery photo', partners: 'Partner', testimonials: 'Testimonial', users: 'User', messages: 'Message', settings: 'Settings', files: 'File', subscribers: 'Subscriber' }
const FIELD_NAMES = { is_active: 'active', must_change_password: 'temporary password', published_at: 'publish date', media_url: 'featured media', sort_order: 'display order', user_id: 'linked account' }
const FILTER_KEYS = ['q', 'category', 'actor', 'outcome', 'from', 'to', 'action', 'entity_type', 'entity_id', 'session', 'ip']

/** Local time "23 Nov 2026, 10:15:42" from the API's UTC timestamp. */
export function localTime(utc) {
  if (!utc) return ''
  const d = new Date(`${utc.replace(' ', 'T')}Z`)
  return isNaN(d) ? utc : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function CategoryBadge({ category }) {
  const c = CATEGORIES[category] || CATEGORIES.system
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${c.tone}`}><c.icon className="h-3 w-3" aria-hidden="true" />{c.label}</span>
}
function OutcomePill({ outcome }) {
  const [label, tone] = OUTCOMES[outcome] || OUTCOMES.success
  return <span className={`inline-flex whitespace-nowrap rounded px-2 py-1 text-xs font-semibold ${tone}`}>{label}</span>
}

export function AuditLogPage() {
  const [params, setParams] = useSearchParams()
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || '']))
  const page = Number(params.get('page') || 1)
  const query = new URLSearchParams(Object.entries({ ...filters, page }).filter(([, v]) => v)).toString()
  const { data, loading, reload } = useFetch(`admin/audit?${query}`)
  const { data: stats, reload: reloadStats } = useFetch('admin/audit/stats')
  const { data: facets } = useFetch('admin/audit/facets')
  const [search, setSearch] = useState(filters.q)
  const [open, setOpen] = useState(null)
  const [verify, setVerify] = useState(null) // { busy } | result
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => setSearch(filters.q), [filters.q])
  useEffect(() => { // search as you type, after a pause
    const t = setTimeout(() => { if (search !== filters.q) setFilter('q', search) }, 400)
    return () => clearTimeout(t)
  }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  /** setFilter('actor', '3') or setFilter({ entity_type: 'posts', entity_id: '5' }) */
  function setFilter(key, value) {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(typeof key === 'object' ? key : { [key]: value })) v ? next.set(k, v) : next.delete(k)
    next.delete('page')
    setParams(next)
    setOpen(null)
  }
  const clearAll = () => { setParams(new URLSearchParams()); setSearch(''); setOpen(null) }
  const active = FILTER_KEYS.filter((k) => filters[k])

  async function runVerify() {
    setVerify({ busy: true })
    try { setVerify(await api('admin/audit/verify')); reload(); reloadStats() } catch (e) { setVerify(null); setError(e.message) }
  }

  async function exportCsv() {
    setExporting(true)
    setError('')
    try {
      const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString()
      const res = await fetch(`/api/admin/audit/export${qs ? `?${qs}` : ''}`, { headers: auth.token ? { 'X-Auth-Token': auth.token } : {}, credentials: 'same-origin' })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || `Export failed (${res.status})`)
      const blob = await res.blob()
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `ecolive-audit-log-${new Date().toISOString().slice(0, 10)}.csv` })
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      reload()
    } catch (e) { setError(e.message) } finally { setExporting(false) }
  }

  const actorName = (id) => facets?.actors?.find((a) => String(a.id) === String(id))?.name || `User #${id}`
  const chip = (key, label) => (
    <button key={key} type="button" onClick={() => setFilter(key, '')} className="inline-flex items-center gap-1 rounded-full bg-forest-100 px-3 py-1 text-xs font-semibold text-forest-800 hover:bg-forest-200">
      {label}<X className="h-3 w-3" aria-label="remove filter" />
    </button>
  )

  return (
    <div>
      <nav aria-label="People and access" className="flex flex-wrap items-center gap-2 border-b border-forest-100 pb-4">
        <span className="mr-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-ink-500"><UsersIcon className="h-4 w-4" aria-hidden="true" />People &amp; Access</span>
        <Link to="/admin/users" className="rounded-full border border-forest-100 bg-white px-4 py-1.5 text-sm font-semibold text-ink-900 hover:border-forest-300">Users &amp; Access</Link>
        <Link to="/admin/team" className="rounded-full border border-forest-100 bg-white px-4 py-1.5 text-sm font-semibold text-ink-900 hover:border-forest-300">Team page</Link>
        <span aria-current="page" className="rounded-full bg-forest-900 px-4 py-1.5 text-sm font-semibold text-white">Audit log</span>
      </nav>

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-forest-950">Audit log {data && <span className="align-middle text-lg font-normal text-ink-500">({data.total.toLocaleString()})</span>}</h1>
          <p className="mt-1 max-w-3xl text-sm text-ink-500">
            Every sign-in, change and refused action in the CMS: who, when, from which device, and exactly what changed. Entries can’t be edited, and “Check integrity” proves none have been altered or removed.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={runVerify} disabled={verify?.busy} className="btn-ghost bg-white py-2.5">
            {verify?.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}Check integrity
          </button>
          <button type="button" onClick={exportCsv} disabled={exporting} className="btn-primary py-2.5">
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}Export CSV
          </button>
        </div>
      </div>

      {verify && !verify.busy && (
        <div role="status" className={`mt-5 flex items-start gap-3 rounded-2xl border p-4 text-sm ${verify.ok ? 'border-coast-100 bg-coast-50 text-coast-700' : 'border-red-200 bg-red-50 text-red-700'}`}>
          {verify.ok ? <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" /> : <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />}
          <p className="flex-1">
            {verify.ok
              ? <><strong>Intact.</strong> All {verify.checked.toLocaleString()} entries{verify.firstId ? ` (#${verify.firstId}–#${verify.lastId})` : ''} match their fingerprints; nothing has been changed or removed.</>
              : <><strong>Problem found at entry #{verify.brokenAt}.</strong> {verify.reason} {verify.checked.toLocaleString()} earlier entries are intact. Someone with database access may have edited the log.</>}
          </p>
          <button type="button" onClick={() => setVerify(null)} className="rounded p-1 hover:bg-black/5" aria-label="Dismiss"><X className="h-4 w-4" /></button>
        </div>
      )}
      {error && <p role="alert" className="mt-4 text-sm font-medium text-red-600">{error}</p>}

      {stats && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ['Activity (24h)', stats.last_24h, null],
            ['Sign-ins (24h)', stats.sign_ins_24h, () => setFilter('action', 'auth.login')],
            ['Failed sign-ins (24h)', stats.failed_sign_ins_24h, () => setFilter({ category: 'auth', outcome: 'failure' }), Number(stats.failed_sign_ins_24h) > 0],
            ['Denied (24h)', stats.denied_24h, () => setFilter('outcome', 'denied'), Number(stats.denied_24h) > 0],
            ['Content changes (24h)', stats.content_changes_24h, () => setFilter('category', 'content')],
          ].map(([label, n, onClick, warn]) => (
            <button key={label} type="button" onClick={onClick || undefined} disabled={!onClick}
              className={`rounded-xl bg-white p-4 text-left shadow-sm ring-1 transition ${warn ? 'ring-red-200' : 'ring-forest-100'} ${onClick ? 'hover:ring-forest-300' : 'cursor-default'}`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{label}</p>
              <p className={`mt-1 text-2xl font-bold ${warn ? 'text-red-600' : 'text-forest-950'}`}>{Number(n || 0).toLocaleString()}</p>
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-7">
        <div className="relative xl:col-span-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden="true" />
          <input className="input bg-white py-2 pl-9" placeholder="Search activity, people, items, IP…" aria-label="Search the audit log" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input bg-white py-2" aria-label="Type of activity" value={filters.category} onChange={(e) => setFilter('category', e.target.value)}>
          <option value="">All activity</option>
          {Object.entries(CATEGORIES).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
        </select>
        <select className="input bg-white py-2" aria-label="Person" value={filters.actor} onChange={(e) => setFilter('actor', e.target.value)}>
          <option value="">Everyone</option>
          {facets?.actors?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select className="input bg-white py-2" aria-label="Result" value={filters.outcome} onChange={(e) => setFilter('outcome', e.target.value)}>
          <option value="">Any result</option>
          <option value="success">Success</option>
          <option value="failure">Failed</option>
          <option value="denied">Denied</option>
        </select>
        <div className="flex items-center gap-2 md:col-span-2">
          <input type="date" className="input bg-white px-2 py-2" aria-label="From date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilter('from', e.target.value)} />
          <input type="date" className="input bg-white px-2 py-2" aria-label="To date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilter('to', e.target.value)} />
        </div>
      </div>
      {active.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {filters.q && chip('q', `“${filters.q}”`)}
          {filters.category && chip('category', CATEGORIES[filters.category]?.label || filters.category)}
          {filters.actor && chip('actor', actorName(filters.actor))}
          {filters.outcome && chip('outcome', OUTCOMES[filters.outcome]?.[0] || filters.outcome)}
          {filters.from && chip('from', `From ${filters.from}`)}
          {filters.to && chip('to', `To ${filters.to}`)}
          {filters.action && chip('action', filters.action)}
          {filters.entity_type && chip('entity_type', ENTITY_NAMES[filters.entity_type] || filters.entity_type)}
          {filters.entity_id && chip('entity_id', `Item #${filters.entity_id}`)}
          {filters.session && chip('session', `Session ${filters.session}`)}
          {filters.ip && chip('ip', `IP ${filters.ip}`)}
          <button type="button" onClick={clearAll} className="text-xs font-semibold text-brand-600 hover:underline">Clear all</button>
        </div>
      )}

      <div className="mt-4 overflow-x-auto rounded-xl bg-white shadow-sm ring-1 ring-forest-100">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-forest-900 text-white">
            <tr>
              <th scope="col" className="w-8 px-3 py-3.5"><span className="sr-only">Details</span></th>
              {['When', 'Who', 'Activity', 'Item', 'Device & IP', 'Result'].map((h) => <th key={h} scope="col" className="px-4 py-3.5 font-semibold">{h}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-forest-100">
            {loading && !data ? (
              <tr><td colSpan={7}><Loading className="py-12" /></td></tr>
            ) : !data?.items.length ? (
              <tr><td colSpan={7} className="p-12 text-center text-ink-500">{active.length ? 'No activity matches these filters.' : 'No activity recorded yet.'}</td></tr>
            ) : data.items.map((e) => (
              <Fragment key={e.id}>
                <tr
                  onClick={() => setOpen(open === e.id ? null : e.id)}
                  className={`cursor-pointer align-top transition hover:bg-forest-50/60 ${open === e.id ? 'bg-forest-50/60' : ''} ${e.outcome === 'denied' ? 'border-l-4 border-l-red-400' : e.outcome === 'failure' ? 'border-l-4 border-l-sun-400' : ''}`}
                >
                  <td className="px-3 py-3.5">
                    <button type="button" aria-expanded={open === e.id} aria-label={`Details of entry ${e.id}`} className="rounded p-0.5 text-forest-700 hover:bg-forest-100" onClick={(ev) => { ev.stopPropagation(); setOpen(open === e.id ? null : e.id) }}>
                      {open === e.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5" title={localTime(e.created_at)}>
                    <p className="text-ink-900">{timeAgo(e.created_at)}</p>
                    <p className="text-xs text-ink-500">{localTime(e.created_at)}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-ink-900">{e.actor_name || 'System'}</p>
                    <p className="text-xs text-ink-500">{e.actor_role ? `${e.actor_role === 'admin' ? 'Admin' : 'Editor'} · ` : ''}{e.actor_email || ''}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <CategoryBadge category={e.category} />
                    <p className="mt-1 text-ink-900">{e.summary}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    {e.entity_label ? (
                      <>
                        <p className="max-w-[14rem] truncate font-medium text-ink-900" title={e.entity_label}>{e.entity_label}</p>
                        <p className="text-xs text-ink-500">{ENTITY_NAMES[e.entity_type] || e.entity_type}{e.entity_id && !/,/.test(e.entity_id) ? ` #${e.entity_id}` : ''}</p>
                      </>
                    ) : <span className="text-xs text-ink-500">—</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="whitespace-nowrap text-ink-900">{describeDevice(e.user_agent) || '—'}</p>
                    <p className="font-mono text-xs text-ink-500">{e.ip || ''}</p>
                  </td>
                  <td className="px-4 py-3.5"><OutcomePill outcome={e.outcome} /></td>
                </tr>
                {open === e.id && (
                  <tr className="bg-forest-50/40"><td colSpan={7} className="px-4 pb-5 pt-1"><EntryDetail id={e.id} onFilter={setFilter} /></td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {data && data.pages > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-ink-500">Page {data.page} of {data.pages} · {data.total.toLocaleString()} entries</span>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost bg-white py-2" disabled={page <= 1} onClick={() => { const n = new URLSearchParams(params); n.set('page', page - 1); setParams(n) }}>Newer</button>
            <button type="button" className="btn-ghost bg-white py-2" disabled={page >= data.pages} onClick={() => { const n = new URLSearchParams(params); n.set('page', page + 1); setParams(n) }}>Older</button>
          </div>
        </div>
      )}
      <p className="mt-4 text-xs text-ink-500">
        Times are shown in your device’s time zone; the CSV export uses UTC.{' '}
        {facets && (facets.retention_days ? `Entries are kept for ${facets.retention_days} days.` : 'Entries are kept until deleted from the database (set AUDIT_RETENTION_DAYS to limit).')}{' '}
        Passwords and login tokens are never recorded.
      </p>
    </div>
  )
}

/** Full details of one entry: changes, extra data, request info and what else happened in that session. */
function EntryDetail({ id, onFilter }) {
  const { data: e, loading } = useFetch(`admin/audit/${id}`)
  if (loading || !e) return <Loading className="py-8" />
  const meta = e.metadata ? { ...e.metadata } : null
  const deleted = meta?.deleted || meta?.deleted_card
  if (meta) { delete meta.deleted; delete meta.deleted_card }
  const row = (label, value, mono) => value ? (
    <div className="grid grid-cols-[8.5rem_1fr] gap-2 py-1.5"><dt className="text-ink-500">{label}</dt><dd className={`break-all text-ink-900 ${mono ? 'font-mono text-xs' : ''}`}>{value}</dd></div>
  ) : null

  return (
    <div className="grid gap-4 rounded-xl bg-white p-4 ring-1 ring-forest-100 lg:grid-cols-[1fr_22rem]">
      <div className="min-w-0 space-y-4">
        <p className="font-semibold text-ink-900">{e.summary}</p>
        {e.changes && <ChangesTable changes={e.changes} />}
        {deleted && (
          <details className="rounded-lg ring-1 ring-forest-100">
            <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-ink-900">Copy of the deleted item (for recovery)</summary>
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words border-t border-forest-100 bg-forest-50/40 p-3 text-xs text-ink-700">{JSON.stringify(deleted, null, 2)}</pre>
          </details>
        )}
        {meta && Object.keys(meta).length > 0 && (
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-wide text-ink-500">Details</p>
            <dl className="divide-y divide-forest-100 rounded-lg px-3 text-sm ring-1 ring-forest-100">
              {Object.entries(meta).map(([k, v]) => (
                <div key={k} className="grid grid-cols-[12rem_1fr] gap-2 py-1.5">
                  <dt className="text-ink-500">{k.replace(/_/g, ' ')}</dt>
                  <dd className="break-all text-ink-900">{v !== null && typeof v === 'object' ? <code className="text-xs">{JSON.stringify(v)}</code> : String(v ?? '—')}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {!e.changes && !deleted && !meta && <p className="text-sm text-ink-500">No further details for this activity.</p>}
      </div>

      <div className="space-y-4 text-sm">
        <dl className="divide-y divide-forest-100">
          {row('Time', `${localTime(e.created_at)} (UTC ${e.created_at})`)}
          {row('Activity code', e.action, true)}
          {row('Person', e.actor_name ? `${e.actor_name}${e.actor_email ? ` <${e.actor_email}>` : ''}` : 'System')}
          {row('Device', describeDevice(e.user_agent))}
          {row('Browser info', e.user_agent, true)}
          {row('IP address', e.ip, true)}
          {row('Request', e.method && `${e.method} ${e.path}`, true)}
          {row('Request ID', e.request_id, true)}
          {row('Session', e.session_ref, true)}
          {row('Entry', `#${e.id} · fingerprint ${e.hash.slice(0, 16)}…`, true)}
        </dl>
        <div className="flex flex-wrap gap-2">
          {e.actor_id && <button type="button" className="btn-ghost py-1.5 text-xs" onClick={() => onFilter('actor', String(e.actor_id))}>All by this person</button>}
          {e.session_ref && <button type="button" className="btn-ghost py-1.5 text-xs" onClick={() => onFilter('session', e.session_ref)}>This session</button>}
          {e.ip && <button type="button" className="btn-ghost py-1.5 text-xs" onClick={() => onFilter('ip', e.ip)}>Same IP</button>}
          {e.entity_type && e.entity_id && !/,/.test(e.entity_id) && (
            <button type="button" className="btn-ghost py-1.5 text-xs" onClick={() => onFilter({ entity_type: e.entity_type, entity_id: e.entity_id })}>History of this item</button>
          )}
        </div>
        {e.session_entries?.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-wide text-ink-500">Same sign-in session</p>
            <ul className="space-y-1">
              {e.session_entries.map((s) => (
                <li key={s.id} className="flex gap-2 text-xs"><span className="whitespace-nowrap text-ink-500">{timeAgo(s.created_at)}</span><span className="text-ink-900">{s.summary}</span></li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

const YES_NO = new Set(['published', 'is_active', 'is_read', 'must_change_password'])
const shown = (v, field) => {
  if (YES_NO.has(field) && ['0', '1'].includes(String(v))) return String(v) === '1' ? 'Yes' : 'No'
  if (v === null || v === undefined || v === '') return <span className="italic text-ink-500">empty</span>
  if (typeof v === 'object' && v.clipped) return <>{v.text}<span className="mt-1 block text-[11px] italic text-ink-500">(first part of {v.length.toLocaleString()} characters)</span></>
  return String(v)
}

/** Before → after, one row per changed field. */
export function ChangesTable({ changes }) {
  return (
    <div className="overflow-hidden rounded-lg ring-1 ring-forest-100">
      <table className="w-full table-fixed text-left text-sm">
        <thead className="bg-forest-50 text-xs uppercase tracking-wide text-ink-500">
          <tr><th className="w-40 px-3 py-2 font-semibold">Field</th><th className="px-3 py-2 font-semibold">Before</th><th className="px-3 py-2 font-semibold">After</th></tr>
        </thead>
        <tbody className="divide-y divide-forest-100 align-top">
          {Object.entries(changes).map(([field, { from, to }]) => (
            <tr key={field}>
              <td className="px-3 py-2 font-medium text-ink-900">{FIELD_NAMES[field] || field.replace(/_/g, ' ')}</td>
              <td className="px-3 py-2"><div className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-red-50/60 px-2 py-1 text-ink-700 line-through decoration-red-300">{shown(from, field)}</div></td>
              <td className="px-3 py-2"><div className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-coast-50/80 px-2 py-1 text-ink-900">{shown(to, field)}</div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** "History" under a content item's editor: who created and changed it, with the changes. */
export function HistoryPanel({ type, id }) {
  const [open, setOpen] = useState(false)
  const { data, loading } = useFetch(open ? `admin/audit/entity/${type}/${id}` : null)
  const [expanded, setExpanded] = useState(null)
  return (
    <div className="card mt-6">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center gap-2 px-6 py-4 text-left font-semibold text-ink-900">
        <History className="h-4 w-4 text-forest-600" />History of this item
        <ChevronDown className={`ml-auto h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-forest-100 px-6 py-4">
          {loading ? <Loading className="py-6" /> : !data?.length ? <p className="text-sm text-ink-500">No recorded changes yet. Changes are recorded from when the audit log was switched on.</p> : (
            <ol className="relative space-y-4 border-l-2 border-forest-100 pl-5">
              {data.map((e) => (
                <li key={e.id} className="relative">
                  <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${e.outcome === 'success' ? 'bg-forest-500' : 'bg-red-500'}`} aria-hidden="true" />
                  <p className="text-sm text-ink-900"><strong>{e.actor_name || 'System'}</strong> · {e.summary}</p>
                  <p className="text-xs text-ink-500" title={localTime(e.created_at)}>{timeAgo(e.created_at)} · {localTime(e.created_at)}</p>
                  {e.changes && (
                    <button type="button" className="mt-1 text-xs font-semibold text-brand-600 hover:underline" onClick={() => setExpanded(expanded === e.id ? null : e.id)}>
                      {expanded === e.id ? 'Hide changes' : `Show ${Object.keys(e.changes).length} change${Object.keys(e.changes).length === 1 ? '' : 's'}`}
                    </button>
                  )}
                  {expanded === e.id && <div className="mt-2"><ChangesTable changes={e.changes} /></div>}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  )
}

