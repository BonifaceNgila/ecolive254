import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Newspaper, Layers, Users, Image, Quote, Handshake, Settings, Inbox, UserCog, LogOut, Menu, X, ExternalLink, KeyRound, AlertTriangle, ScrollText, MailPlus,
} from 'lucide-react'
import { api, auth } from '../lib/api'
import { useSite } from '../lib/site'
import { Loading, Wordmark, LOGO_MARK, logoFallback } from '../components/ui'

const DEFAULT_LOGO = LOGO_MARK

/** Same lockup as the public site: leaf-and-wave mark + "EcoLive 254" wordmark. */
function BrandMark({ light = false, sub = 'Website · CMS', size = 'h-10 w-10' }) {
  const { site } = useSite()
  return (
    <span className="flex items-center gap-2.5">
      <img src={site.logo || DEFAULT_LOGO} onError={logoFallback} alt="" className={`${size} shrink-0 rounded-full bg-white object-contain p-0.5 ring-2 ${light ? 'ring-white/20' : 'ring-forest-100'}`} />
      <Wordmark light={light} sub={sub} small />
    </span>
  )
}
import Dashboard, { Messages } from './Dashboard'
import { UsersPage } from './Users'
import { AuditLogPage } from './AuditLog'
import ResourceManager from './ResourceManager'
import SettingsPage from './SettingsPage'
import SubscribersPage from './Subscribers'

const MENU = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/messages', label: 'Inbox', icon: Inbox, badge: 'unread' },
  { to: '/admin/subscribers', label: 'Subscribers', icon: MailPlus },
  { section: 'Content' },
  { to: '/admin/posts', label: 'Stories & News', icon: Newspaper },
  { to: '/admin/programs', label: 'Programs', icon: Layers },
  { to: '/admin/gallery', label: 'Gallery', icon: Image },
  { to: '/admin/team', label: 'Team', icon: Users },
  { to: '/admin/testimonials', label: 'Testimonials', icon: Quote },
  { to: '/admin/partners', label: 'Partners', icon: Handshake },
  { section: 'Site' },
  { to: '/admin/settings', label: 'Pages & Settings', icon: Settings },
  { to: '/admin/users', label: 'Users & Access', icon: UserCog, admin: true },
  { to: '/admin/audit', label: 'Audit log', icon: ScrollText, admin: true },
  { to: '/admin/account', label: 'My account', icon: KeyRound },
]

export default function AdminApp() {
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    document.title = 'Admin | EcoLive 254'
    // Only forget the token when the server says it's invalid, not when the site is briefly unavailable.
    // Always ask: the session may live only in the HttpOnly cookie (e.g. if browser storage is blocked).
    api('auth/me').then(setUser).catch((e) => { if (e.status === 401) auth.set(null); setUser(null) })
    const onLogout = () => setUser(null)
    window.addEventListener('wfs:logout', onLogout)
    return () => window.removeEventListener('wfs:logout', onLogout)
  }, [])

  if (user === undefined) return <Loading className="min-h-screen" />
  if (!user) return <Login onLogin={setUser} />
  return <Shell user={user} setUser={setUser} />
}

function Login({ onLogin }) {
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { token, user } = await api('auth/login', { method: 'POST', body: form })
      auth.set(token)
      onLogin(user)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-forest-950 via-forest-800 to-forest-600 px-4">
      <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/25 blur-3xl" aria-hidden="true" />
      <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-forest-400/20 blur-3xl" aria-hidden="true" />
      <form onSubmit={submit} className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white p-8 shadow-2xl sm:p-10">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-forest-600 via-forest-500 to-brand-500" aria-hidden="true" />
        <BrandMark sub="Kwale · Kenya" size="h-12 w-12" />
        <h1 className="mt-8 text-2xl font-bold">Website admin</h1>
        <p className="mt-1 text-sm text-ink-500">Sign in to manage the EcoLive 254 website.</p>
        <div className="mt-8 space-y-4">
          <div>
            <label className="label" htmlFor="login-email">Email</label>
            <input id="login-email" className="input" type="email" required autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="login-password">Password</label>
            <input id="login-password" className="input" type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </div>
        <a href="/" className="mt-6 block text-center text-sm text-ink-500 hover:text-brand-600">← Back to website</a>
      </form>
    </div>
  )
}

function Shell({ user, setUser }) {
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const navigate = useNavigate()
  // On a temporary password the server refuses everything else, so only "My account" is offered.
  const mustChange = !!Number(user.must_change_password)

  const refreshUnread = () => api('admin/overview').then((d) => setUnread(d.counts.unread)).catch(() => {})
  useEffect(() => { if (!mustChange) refreshUnread() }, [mustChange])

  async function logout() {
    await api('auth/logout', { method: 'POST' }).catch(() => {})
    auth.set(null)
    setUser(null)
    navigate('/admin')
  }

  return (
    <div className="min-h-screen bg-forest-50">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-gradient-to-b from-forest-950 to-forest-900 text-white/80 transition lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <BrandMark light />
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button>
        </div>
        <nav className="h-[calc(100vh-8rem)] space-y-0.5 overflow-y-auto px-3 py-2">
          {MENU.filter((m) => (mustChange ? m.to === '/admin/account' : !m.admin || user.role === 'admin')).map((m, i) =>
            m.section ? (
              <p key={i} className="px-3 pb-1 pt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-white/40">{m.section}</p>
            ) : (
              <NavLink
                key={m.to}
                to={m.to}
                end={m.end}
                onClick={() => setOpen(false)}
                className={({ isActive }) => `flex items-center gap-3 rounded-xl border-l-4 px-3 py-2.5 text-sm font-medium transition ${isActive ? 'border-brand-500 bg-white/10 text-white' : 'border-transparent hover:bg-white/5 hover:text-white'}`}
              >
                <m.icon className="h-4 w-4" />
                <span className="flex-1">{m.label}</span>
                {m.badge && unread > 0 && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-bold text-white">{unread}</span>}
              </NavLink>
            ),
          )}
        </nav>
        <div className="absolute inset-x-0 bottom-0 border-t border-white/10 p-3">
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-white/5 hover:text-white">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-forest-100 bg-white/90 px-4 backdrop-blur sm:px-8">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <a href="/" target="_blank" rel="noreferrer" className="hidden items-center gap-1.5 text-sm font-semibold text-brand-600 sm:flex">
            View website <ExternalLink className="h-4 w-4" />
          </a>
          <div className="text-right text-sm">
            <p className="font-semibold text-ink-900">{user.name}</p>
            <p className="text-xs capitalize text-ink-500">{user.role}</p>
          </div>
        </header>
        <main className="p-4 sm:p-8">
          {mustChange && (
            <div role="status" className="mb-6 flex items-start gap-3 rounded-2xl border border-sun-400 bg-sun-100 p-4 text-sm text-ink-900">
              <AlertTriangle className="h-5 w-5 shrink-0 text-sun-500" />
              <p>
                You are signed in with a temporary password. Please choose your own password below. The rest of the CMS opens as soon as you do.
              </p>
            </div>
          )}
          {mustChange ? (
            <Routes>
              <Route path="account" element={<Account user={user} onChanged={() => setUser({ ...user, must_change_password: 0 })} onProfile={(u) => setUser({ ...user, ...u })} />} />
              <Route path="*" element={<Navigate to="/admin/account" replace />} />
            </Routes>
          ) : (
          <Routes>
            <Route index element={<Dashboard user={user} />} />
            <Route path="messages" element={<Messages onChange={refreshUnread} />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="subscribers" element={<SubscribersPage />} />
            <Route path="users" element={user.role === 'admin' ? <UsersPage me={user} /> : <Navigate to="/admin" />} />
            <Route path="audit" element={user.role === 'admin' ? <AuditLogPage /> : <Navigate to="/admin" />} />
            <Route path="account" element={<Account user={user} onChanged={() => setUser({ ...user, must_change_password: 0 })} onProfile={(u) => setUser({ ...user, ...u })} />} />
            <Route path=":resource" element={<ResourceManager />} />
          </Routes>
          )}
        </main>
      </div>
    </div>
  )
}

function Account({ user, onChanged, onProfile }) {
  const [form, setForm] = useState({ current: '', new: '', confirm: '' })
  const [msg, setMsg] = useState({ ok: '', err: '' })
  const [profile, setProfile] = useState({ name: user.name, email: user.email })
  const [pmsg, setPmsg] = useState({ ok: '', err: '' })

  async function submit(e) {
    e.preventDefault()
    if (form.new !== form.confirm) return setMsg({ ok: '', err: 'The new passwords do not match.' })
    try {
      await api('auth/password', { method: 'POST', body: { current: form.current, new: form.new } })
      setForm({ current: '', new: '', confirm: '' })
      setMsg({ ok: 'Password updated. Any other devices you were signed in on have been signed out.', err: '' })
      onChanged()
    } catch (err) {
      setMsg({ ok: '', err: err.message })
    }
  }

  async function saveProfile(e) {
    e.preventDefault()
    try {
      const u = await api('auth/profile', { method: 'POST', body: profile })
      onProfile(u)
      setPmsg({ ok: 'Your details were saved.', err: '' })
    } catch (err) {
      setPmsg({ ok: '', err: err.message })
    }
  }

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-bold">My account</h1>
      <p className="mt-1 text-sm text-ink-500">Signed in as {user.email}</p>
      {user.team_id && (
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm text-ink-700"><span className="font-semibold text-ink-900">You’re on the Team.</span> Your card appears in “Meet our team” on the About page.</p>
          <NavLink to={`/admin/team?edit=${user.team_id}`} className="btn-ghost py-2 text-sm">Edit my team profile</NavLink>
        </div>
      )}
      <form onSubmit={saveProfile} className="card mt-6 space-y-4 p-6">
        <h2 className="text-lg font-semibold">Your details</h2>
        <label className="block"><span className="label">Name</span><input className="input" required maxLength={120} autoComplete="name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label>
        <label className="block"><span className="label">Email (used to sign in)</span><input className="input" type="email" required autoComplete="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} /></label>
        {pmsg.err && <p className="text-sm font-medium text-red-600">{pmsg.err}</p>}
        {pmsg.ok && <p className="text-sm font-medium text-coast-600">{pmsg.ok}</p>}
        <button className="btn-primary">Save details</button>
      </form>
      <form onSubmit={submit} className="card mt-6 space-y-4 p-6">
        <h2 className="text-lg font-semibold">Change password</h2>
        <input className="input" type="password" aria-label="Current password" placeholder="Current password" autoComplete="current-password" required value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
        <input className="input" type="password" aria-label="New password" placeholder="New password (8+ characters, letters and numbers)" autoComplete="new-password" required minLength={8} value={form.new} onChange={(e) => setForm({ ...form, new: e.target.value })} />
        <input className="input" type="password" aria-label="Confirm new password" placeholder="Confirm new password" autoComplete="new-password" required value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        {msg.err && <p className="text-sm font-medium text-red-600">{msg.err}</p>}
        {msg.ok && <p className="text-sm font-medium text-coast-600">{msg.ok}</p>}
        <button className="btn-primary">Update password</button>
      </form>
    </div>
  )
}
