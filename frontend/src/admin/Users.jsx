// Users & Access (admins only): add, edit, change role, disable/enable, reset passwords,
// sign people out, and put people on the Team page. The server enforces the same rules
// (e.g. there is always at least one active admin); the UI just explains them up front.
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  UserPlus, Search, Pencil, KeyRound, LogOut, UserX, UserCheck, BadgeCheck, UserMinus, Trash2,
  Copy, Check, X, ShieldCheck, AlertTriangle, ChevronDown, Users as UsersIcon, IdCard, ShieldHalf, PenLine, ScrollText,
} from 'lucide-react'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import { formatDate } from '../lib/format'
import { Loading } from '../components/ui'

const FILTERS = [
  { value: 'all', label: 'All accounts' },
  { value: 'admin', label: 'Admins' },
  { value: 'editor', label: 'Editors' },
  { value: 'team', label: 'On the Team' },
  { value: 'pending', label: 'Temporary password' },
  { value: 'never', label: 'Never signed in' },
  { value: 'disabled', label: 'Disabled' },
]
const matches = (u, f) => ({
  all: true,
  admin: u.role === 'admin',
  editor: u.role === 'editor',
  team: !!u.team_id,
  pending: !!Number(u.must_change_password),
  never: !u.last_login_at,
  disabled: !Number(u.is_active),
}[f])

const ROLE_LABEL = { admin: 'Admin', editor: 'Editor' }

/** "45m ago", "5h ago", "13d ago" within a month, otherwise "9 Sept" (with the year when older). */
function lastSignIn(value) {
  if (!value) return null
  const d = new Date(`${value.replace(' ', 'T')}Z`)
  if (isNaN(d)) return value
  const mins = Math.max(0, (Date.now() - d.getTime()) / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${Math.floor(mins)}m ago`
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`
  if (mins < 43_200) return `${Math.floor(mins / 1440)}d ago`
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(mins > 432_000 ? { year: 'numeric' } : {}) })
}

export function UsersPage({ me }) {
  const { data, loading, reload } = useFetch('admin/users')
  const [tab, setTab] = useState('users')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [adding, setAdding] = useState(false)
  const [panel, setPanel] = useState(null) // { id, kind: 'edit' | 'team' }
  const [notice, setNotice] = useState(null) // { text, password?, tone }

  const users = data || []
  const activeAdminCount = users.filter((u) => Number(u.is_active) && u.role === 'admin').length
  const shown = users.filter((u) => matches(u, filter) && (!query || `${u.name} ${u.email}`.toLowerCase().includes(query.toLowerCase())))

  const done = (n) => { setPanel(null); if (n) setNotice(n); reload() }
  const fail = (e) => setNotice({ text: e.message, tone: 'error' })

  async function act(u, action) {
    const name = u.name
    try {
      if (action === 'reset') {
        if (!window.confirm(`Reset ${name}'s password?\n\nThey'll be signed out and must use the temporary password you're shown next, then choose a new one.`)) return
        const r = await api(`admin/users/${u.id}/reset-password`, { method: 'POST' })
        done({ text: `Temporary password for ${name}. Share it privately; it won't be shown again.`, password: r.temp_password })
      } else if (action === 'signout') {
        const r = await api(`admin/users/${u.id}/sign-out`, { method: 'POST' })
        done({ text: r.ended ? `${name} was signed out on ${r.ended} device${r.ended === 1 ? '' : 's'}.` : `${name} had no other active sessions.` })
      } else if (action === 'disable') {
        if (!window.confirm(`Disable ${name}'s account?\n\nThey'll be signed out immediately and won't be able to sign in until you enable it again. Nothing they created is removed.`)) return
        await api(`admin/users/${u.id}`, { method: 'PUT', body: { is_active: 0 } })
        done({ text: `${name}'s account is disabled.` })
      } else if (action === 'enable') {
        await api(`admin/users/${u.id}`, { method: 'PUT', body: { is_active: 1 } })
        done({ text: `${name}'s account is enabled again.` })
      } else if (action === 'leaveTeam') {
        if (!window.confirm(`Remove ${name} from the Team? Their card will be deleted from the About page. Their CMS account is not affected.`)) return
        await api(`admin/users/${u.id}/team`, { method: 'DELETE' })
        done({ text: `${name} was removed from the Team.` })
      } else if (action === 'delete') {
        const typed = window.prompt(`Permanently delete ${name}'s account? This cannot be undone.\n\nTip: "Disable" keeps the account and can be reversed.\n\nType DELETE to confirm.`)
        if (typed !== 'DELETE') return
        await api(`admin/users/${u.id}`, { method: 'DELETE' })
        done({ text: `${name}'s account was deleted.${u.team_id ? ' Their team card stays on the website, unlinked.' : ''}` })
      }
    } catch (e) { fail(e) }
  }

  return (
    <div>
      {/* Section tabs */}
      <nav aria-label="People and access" className="flex flex-wrap items-center gap-2 border-b border-forest-100 pb-4">
        <span className="mr-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-ink-500">
          <UsersIcon className="h-4 w-4" aria-hidden="true" />People &amp; Access
        </span>
        <TabButton active={tab === 'users'} onClick={() => setTab('users')}>Users &amp; Access</TabButton>
        <Link to="/admin/team" className="rounded-full border border-forest-100 bg-white px-4 py-1.5 text-sm font-semibold text-ink-900 hover:border-forest-300">Team page</Link>
        <TabButton active={tab === 'roles'} onClick={() => setTab('roles')}>Roles &amp; Permissions</TabButton>
        <Link to="/admin/audit" className="rounded-full border border-forest-100 bg-white px-4 py-1.5 text-sm font-semibold text-ink-900 hover:border-forest-300">Audit log</Link>
      </nav>

      {tab === 'roles' ? <RolesPanel users={users} /> : (
        <>
          <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-forest-950">
                Users &amp; Access {!loading && <span className="align-middle text-lg font-normal text-ink-500">({users.length})</span>}
              </h1>
              <p className="mt-1 text-sm text-ink-500">
                People who can sign in to the CMS. Editors manage content; admins can also manage users. Team cards are edited under Team page.
              </p>
            </div>
            <button onClick={() => setAdding((v) => !v)} aria-expanded={adding} className="btn-primary"><UserPlus className="h-4 w-4" />Add user</button>
          </div>

          {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
          {adding && <AddUserForm onCancel={() => setAdding(false)} onAdded={(n) => { setAdding(false); done(n) }} />}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden="true" />
              <input className="input bg-white py-2 pl-9" placeholder="Search users…" aria-label="Search users" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <select className="input w-full bg-white py-2 sm:w-56" aria-label="Filter users" value={filter} onChange={(e) => setFilter(e.target.value)}>
              {FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
            {(query || filter !== 'all') && !loading && <span className="text-sm text-ink-500">{shown.length} of {users.length}</span>}
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl bg-white shadow-sm ring-1 ring-forest-100">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-forest-900 text-white">
                <tr>
                  {['User', 'Role', 'Last sign-in', 'Status', 'Our Team'].map((h) => <th key={h} scope="col" className="px-5 py-3.5 font-semibold">{h}</th>)}
                  <th scope="col" className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest-100">
                {loading ? (
                  <tr><td colSpan={6}><Loading className="py-12" /></td></tr>
                ) : shown.length === 0 ? (
                  <tr><td colSpan={6} className="p-12 text-center text-ink-500">No users match.</td></tr>
                ) : shown.map((u) => (
                  <UserRow
                    key={u.id} u={u} me={me} panel={panel?.id === u.id ? panel.kind : null}
                    lastActiveAdmin={u.role === 'admin' && Number(u.is_active) && activeAdminCount <= 1}
                    onPanel={(kind) => setPanel(kind ? { id: u.id, kind } : null)}
                    onAction={(a) => act(u, a)} onDone={done} onError={fail}
                  />
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-4 flex items-start gap-2 text-xs text-ink-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Prefer <strong>Disable</strong> over delete when someone leaves: it signs them out at once and can be undone. There must always be at least one active admin.</span>
          </p>
        </>
      )}
    </div>
  )
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      onClick={onClick} aria-current={active ? 'page' : undefined}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${active ? 'bg-forest-900 text-white' : 'border border-forest-100 bg-white text-ink-900 hover:border-forest-300'}`}
    >{children}</button>
  )
}

function UserRow({ u, me, panel, lastActiveAdmin, onPanel, onAction, onDone, onError }) {
  const self = u.id === me.id
  const isActive = !!Number(u.is_active)
  const temp = isActive && !!Number(u.must_change_password)
  const activeNow = isActive && (self || !!Number(u.active_now))
  const count = Number(u.login_count) || 0
  const last = lastSignIn(u.last_login_at)
  const navigate = useNavigate()

  const menu = [
    { key: 'edit', label: 'Edit details & role', icon: Pencil },
    u.team_id && { key: 'profile', label: 'Edit team profile', icon: IdCard },
    { key: 'activity', label: 'View activity', icon: ScrollText },
    !self && { key: 'reset', label: 'Reset password', icon: KeyRound },
    { key: 'signout', label: self ? 'Sign out my other devices' : 'Sign out everywhere', icon: LogOut, disabled: !Number(u.sessions) || (self && Number(u.sessions) <= 1), why: 'No other active sessions.' },
    u.team_id ? { key: 'leaveTeam', label: 'Remove from Team', icon: UserMinus } : { key: 'team', label: 'Add to Team', icon: BadgeCheck },
    !self && (isActive
      ? { key: 'disable', label: 'Disable account', icon: UserX, disabled: lastActiveAdmin, why: 'This is the only active admin.' }
      : { key: 'enable', label: 'Enable account', icon: UserCheck }),
    !self && { key: 'delete', label: 'Delete account', icon: Trash2, danger: true, disabled: lastActiveAdmin, why: 'This is the only active admin.' },
  ].filter(Boolean)

  function select(key) {
    if (key === 'edit' || key === 'team') onPanel(panel === key ? null : key)
    else if (key === 'profile') navigate(`/admin/team?edit=${u.team_id}`)
    else if (key === 'activity') navigate(`/admin/audit?actor=${u.id}`)
    else onAction(key)
  }

  return (
    <Fragment>
      <tr className={`align-middle transition ${isActive ? 'hover:bg-forest-50/60' : 'bg-forest-50/40 text-ink-500'}`}>
        <td className="px-5 py-4">
          <p className="font-semibold text-ink-900">{u.name}</p>
          <p className="text-xs text-ink-500">{u.email}</p>
        </td>
        <td className="px-5 py-4 text-ink-700">{ROLE_LABEL[u.role] || u.role}</td>
        <td className="px-5 py-4" title={u.last_login_at ? `Last sign-in ${formatDate(u.last_login_at)}` : undefined}>
          {activeNow ? (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-coast-700"><span className="h-2 w-2 rounded-full bg-coast-500" aria-hidden="true" />Active now</p>
          ) : last ? <p className="text-ink-900">{last}</p> : <p className="text-xs font-semibold text-ink-500">Never</p>}
          {count > 0 && <p className="text-xs text-ink-500">{count} sign-in{count === 1 ? '' : 's'}</p>}
        </td>
        <td className="px-5 py-4">
          {self ? <Pill tone="plain" icon={UserCheck}>You</Pill>
            : !isActive ? <Pill tone="muted" icon={UserX}>Disabled</Pill>
            : temp ? <Pill tone="sun" icon={KeyRound}>Temporary password</Pill>
            : <Pill tone="coast" icon={UserCheck}>Active</Pill>}
        </td>
        <td className="px-5 py-4">
          {u.team_id
            ? <Pill tone="coast" icon={BadgeCheck} title={u.team_role || undefined}>On team</Pill>
            : <span className="text-xs text-ink-500">Not on team</span>}
        </td>
        <td className="px-5 py-4 text-right">
          <ActionMenu label={`Actions for ${u.name}`} items={menu} onSelect={select} />
        </td>
      </tr>
      {panel && (
        <tr className="bg-forest-50/40">
          <td colSpan={6} className="px-5 pb-5 pt-1">
            {panel === 'edit' && <EditUserForm u={u} self={self} lastActiveAdmin={lastActiveAdmin} onCancel={() => onPanel(null)} onSaved={onDone} onError={onError} />}
            {panel === 'team' && <ElevateForm user={u} onDone={(saved) => onDone(saved ? { text: `${u.name} is now on the Team.` } : null)} />}
          </td>
        </tr>
      )}
    </Fragment>
  )
}

function Pill({ tone, icon: Icon, title, children }) {
  const tones = {
    coast: 'bg-coast-50 text-coast-700', sun: 'bg-sun-100 text-ink-900', muted: 'bg-ink-500/10 text-ink-500', plain: 'text-coast-700',
  }
  return (
    <span title={title} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2 py-1 text-xs font-semibold ${tones[tone]}`}>
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}{children}
    </span>
  )
}

/** "Actions ▾" dropdown. Rendered with fixed positioning so the scrolling table can't clip it;
 *  Escape, outside clicks and scrolling close it; focus goes to the first item. */
function ActionMenu({ label, items, onSelect }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const btn = useRef(null)
  const menu = useRef(null)

  useLayoutEffect(() => {
    if (!open) return
    const r = btn.current.getBoundingClientRect()
    const h = menu.current?.offsetHeight || 0
    const below = r.bottom + 4 + h <= window.innerHeight - 8
    setPos({ right: Math.max(8, window.innerWidth - r.right), top: below ? r.bottom + 4 : Math.max(8, r.top - 4 - h) })
  }, [open])

  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    const onDoc = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) close() }
    const onKey = (e) => { if (e.key === 'Escape') { close(); btn.current?.focus() } }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    menu.current?.querySelector('[role="menuitem"]:not([disabled])')?.focus()
    return () => {
      document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close)
    }
  }, [open])

  return (
    <>
      <button
        ref={btn} onClick={() => { setPos(null); setOpen((v) => !v) }} aria-label={label} aria-haspopup="menu" aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-md border border-forest-100 bg-white px-3 py-1.5 text-xs font-semibold text-ink-900 hover:border-forest-300 hover:bg-forest-50"
      >
        Actions <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={menu} role="menu" aria-label={label}
          style={{ position: 'fixed', top: pos?.top ?? -9999, right: pos?.right ?? 0, visibility: pos ? 'visible' : 'hidden' }}
          className="z-50 w-60 overflow-hidden rounded-xl bg-white py-1 text-left shadow-xl ring-1 ring-forest-100"
        >
          {items.map((it) => (
            <button
              key={it.key} role="menuitem" disabled={it.disabled} title={it.disabled ? it.why : undefined}
              onClick={() => { setOpen(false); onSelect(it.key) }}
              className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm disabled:cursor-not-allowed disabled:opacity-40 ${it.danger ? 'text-red-600 hover:bg-red-50' : 'text-ink-700 hover:bg-forest-50'}`}
            >
              <it.icon className="h-4 w-4" aria-hidden="true" />{it.label}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

/** What each role can do, with how many accounts hold it. */
function RolesPanel({ users }) {
  const count = (role) => users.filter((u) => u.role === role && Number(u.is_active)).length
  const roles = [
    { key: 'admin', icon: ShieldHalf, name: 'Admin', blurb: 'Runs the CMS.', can: ['Everything an editor can do', 'Add, edit, disable and delete users', 'Reset passwords and sign people out', 'Change roles and put people on the Team page'] },
    { key: 'editor', icon: PenLine, name: 'Editor', blurb: 'Keeps the website up to date.', can: ['Stories & News, Programs, Gallery, Team, Testimonials, Partners', 'Pages & Settings (homepage, campaign, contact details)', 'Read and answer Inbox messages', 'Upload images'] },
  ]
  return (
    <div className="mt-6">
      <h1 className="text-3xl font-bold text-forest-950">Roles &amp; Permissions</h1>
      <p className="mt-1 text-sm text-ink-500">Every account has one role. Change it from Users &amp; Access → Actions → Edit details &amp; role.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {roles.map((r) => (
          <section key={r.key} className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-forest-100">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-ink-900"><r.icon className="h-5 w-5 text-forest-600" aria-hidden="true" />{r.name}</h2>
              <span className="rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-700">{count(r.key)} active</span>
            </div>
            <p className="mt-1 text-sm text-ink-500">{r.blurb}</p>
            <ul className="mt-4 space-y-2 text-sm text-ink-700">
              {r.can.map((c) => <li key={c} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-coast-600" aria-hidden="true" />{c}</li>)}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-4 text-xs text-ink-500">Anyone on a temporary password can only open My account until they choose their own password.</p>
    </div>
  )
}

function EditUserForm({ u, self, lastActiveAdmin, onCancel, onSaved, onError }) {
  const [form, setForm] = useState({ name: u.name, email: u.email, role: u.role })
  const [busy, setBusy] = useState(false)
  const roleLocked = self || lastActiveAdmin
  async function save(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api(`admin/users/${u.id}`, { method: 'PUT', body: roleLocked ? { name: form.name, email: form.email } : form })
      onSaved({ text: `Saved changes to ${form.name}.` })
    } catch (err) { onError(err); setBusy(false) }
  }
  return (
    <form onSubmit={save} className="grid gap-4 rounded-xl bg-white p-4 ring-1 ring-forest-100 md:grid-cols-3">
      <label className="block"><span className="label">Name</span><input className="input" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <label className="block"><span className="label">Email</span><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
      <label className="block">
        <span className="label">Role</span>
        <select className="input" disabled={roleLocked} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
          <option value="editor">Editor: manages content</option>
          <option value="admin">Admin: content and users</option>
        </select>
        {roleLocked && <span className="mt-1 block text-xs text-ink-500">{self ? 'You can’t change your own role.' : 'Only active admin: make someone else an admin first.'}</span>}
      </label>
      <div className="flex gap-2 md:col-span-3">
        <button className="btn-primary py-2" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onCancel} className="btn-ghost py-2">Cancel</button>
        {u.team_id && <span className="self-center text-xs text-ink-500">Renaming also updates their Team card if it used the same name.</span>}
      </div>
    </form>
  )
}

const EMPTY_USER = { name: '', email: '', password: '', role: 'editor', onTeam: false, teamRole: '' }

function AddUserForm({ onCancel, onAdded }) {
  const [form, setForm] = useState(EMPTY_USER)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function add(e) {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      const { onTeam, teamRole, ...body } = form
      const r = await api('admin/users', { method: 'POST', body: { ...body, team: onTeam ? { role: teamRole } : undefined } })
      const extra = onTeam ? ' and placed on the Team page' : ''
      onAdded(r.temp_password
        ? { text: `${form.name || form.email} was added${extra}. Their temporary password is below. Share it privately; it won't be shown again.`, password: r.temp_password }
        : { text: `${form.name || form.email} was added${extra}. They'll be asked to choose a new password when they first sign in.` })
    } catch (e2) { setErr(e2.message); setBusy(false) }
  }
  return (
    <form onSubmit={add} className="card mt-6 grid gap-4 p-6 md:grid-cols-2">
      <h2 className="flex items-center gap-2 text-lg font-semibold md:col-span-2"><UserPlus className="h-5 w-5" />Add a user</h2>
      <label className="block"><span className="label">Full name</span><input className="input" maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <label className="block"><span className="label">Email</span><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
      <label className="block">
        <span className="label">Role</span>
        <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
          <option value="editor">Editor: manages content</option>
          <option value="admin">Admin: content and users</option>
        </select>
      </label>
      <label className="block">
        <span className="label">Temporary password <span className="font-normal text-ink-500">(optional)</span></span>
        <input className="input" type="text" autoComplete="new-password" placeholder="Leave empty to generate one" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <span className="mt-1 block text-xs text-ink-500">At least 8 characters with letters and numbers. They must change it at first sign-in.</span>
      </label>
      <label className="flex items-center gap-2 text-sm font-medium text-ink-700 md:col-span-2">
        <input type="checkbox" className="h-4 w-4 accent-forest-600" checked={form.onTeam} onChange={(e) => setForm({ ...form, onTeam: e.target.checked })} />
        Also show this person on the Team page
      </label>
      {form.onTeam && <input className="input md:col-span-2" placeholder="Team role / title (e.g. Programs Officer)" aria-label="Team role" maxLength={160} value={form.teamRole} onChange={(e) => setForm({ ...form, teamRole: e.target.value })} />}
      {err && <p className="text-sm font-medium text-red-600 md:col-span-2">{err}</p>}
      <div className="flex gap-2 md:col-span-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add user'}</button>
        <button type="button" onClick={onCancel} className="btn-ghost">Cancel</button>
      </div>
    </form>
  )
}

/** Result message; shows a one-time temporary password with a copy button when there is one. */
function Notice({ notice, onClose }) {
  const [copied, setCopied] = useState(false)
  const error = notice.tone === 'error'
  async function copy() {
    try { await navigator.clipboard.writeText(notice.password); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard blocked: user can select the text */ }
  }
  return (
    <div role={error ? 'alert' : 'status'} className={`mt-6 rounded-2xl border p-4 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700' : notice.password ? 'border-sun-400 bg-sun-100 text-ink-900' : 'border-coast-100 bg-coast-50 text-coast-700'}`}>
      <div className="flex items-start gap-3">
        {error || notice.password ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <Check className="mt-0.5 h-4 w-4 shrink-0" />}
        <div className="flex-1">
          <p>{notice.text}</p>
          {notice.password && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="select-all rounded-lg bg-white px-3 py-2 font-mono text-base font-bold tracking-wider ring-1 ring-sun-400">{notice.password}</code>
              <button onClick={copy} className="btn-ghost bg-white py-2 text-xs">{copied ? <><Check className="h-3.5 w-3.5" />Copied</> : <><Copy className="h-3.5 w-3.5" />Copy</>}</button>
            </div>
          )}
        </div>
        <button onClick={onClose} className="rounded p-1 hover:bg-black/5" aria-label="Dismiss"><X className="h-4 w-4" /></button>
      </div>
    </div>
  )
}

/** "Add to Team": create a new team card for this user, or link a card that already exists. */
function ElevateForm({ user, onDone }) {
  const { data: team } = useFetch('admin/team')
  const unlinked = (team || []).filter((t) => !t.user_id)
  const [mode, setMode] = useState('new')
  const [role, setRole] = useState('')
  const [teamId, setTeamId] = useState('')
  const [err, setErr] = useState('')

  async function submit(e) {
    e.preventDefault()
    setErr('')
    try {
      await api(`admin/users/${user.id}/team`, { method: 'POST', body: mode === 'link' ? { team_id: Number(teamId) } : { role } })
      onDone(true)
    } catch (e2) {
      setErr(e2.message)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-forest-100">
      <p className="text-sm font-semibold text-ink-900">Add {user.name} to the Team</p>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="radio" className="accent-forest-600" checked={mode === 'new'} onChange={() => setMode('new')} />Create a new team card</label>
        <label className={`flex items-center gap-2 ${unlinked.length ? '' : 'opacity-50'}`}>
          <input type="radio" className="accent-forest-600" disabled={!unlinked.length} checked={mode === 'link'} onChange={() => setMode('link')} />Link an existing card{unlinked.length ? '' : ' (none available)'}
        </label>
      </div>
      {mode === 'new' ? (
        <input className="input" placeholder="Role / title on the Team page (e.g. Co-founder)" aria-label="Team role" maxLength={160} value={role} onChange={(e) => setRole(e.target.value)} />
      ) : (
        <select className="input" required aria-label="Team card" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
          <option value="">Choose a team card…</option>
          {unlinked.map((t) => <option key={t.id} value={t.id}>{t.name}{t.role ? ` — ${t.role}` : ''}</option>)}
        </select>
      )}
      {err && <p className="text-sm font-medium text-red-600">{err}</p>}
      <div className="flex gap-2">
        <button className="btn-primary py-2">Add to Team</button>
        <button type="button" onClick={() => onDone(false)} className="btn-ghost py-2">Cancel</button>
      </div>
      <p className="text-xs text-ink-500">They can then add a photo and bio under Team. The card shows on the About page while “Visible on website” is on.</p>
    </form>
  )
}
