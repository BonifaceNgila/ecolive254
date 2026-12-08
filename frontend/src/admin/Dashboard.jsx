import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Newspaper, Image, Inbox, Plus, Mail, Phone, Trash2, MailOpen, Settings, MailPlus, ExternalLink, ArrowUpRight, ArrowDownRight,
  CheckCircle2, Circle, ScrollText, FileClock, Sparkles, ChevronRight,
} from 'lucide-react'
import { useSite } from '../lib/site'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import { formatDate, categoryLabel, telLink, timeAgo } from '../lib/format'
import { Loading } from '../components/ui'
import { CATEGORIES } from './AuditLog'

const sum = (series = []) => series.reduce((t, d) => t + d.count, 0)

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

/** Change against the previous 30 days, as a small pill */
function Delta({ now, before }) {
  if (!now && !before) return null
  if (!before) return <span className="inline-flex items-center gap-0.5 rounded-full bg-coast-50 px-2 py-0.5 text-xs font-semibold text-coast-700"><ArrowUpRight className="h-3 w-3" aria-hidden="true" />New</span>
  const pct = Math.round(((now - before) / before) * 100)
  const up = pct >= 0
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${up ? 'bg-coast-50 text-coast-700' : 'bg-brand-50 text-brand-700'}`}>
      {up ? <ArrowUpRight className="h-3 w-3" aria-hidden="true" /> : <ArrowDownRight className="h-3 w-3" aria-hidden="true" />}
      {up ? '+' : ''}{pct}%<span className="sr-only"> compared with the previous 30 days</span>
    </span>
  )
}

function Sparkline({ series = [], className = 'text-forest-500' }) {
  if (!series.some((d) => d.count)) return null
  const max = Math.max(1, ...series.map((d) => d.count))
  const w = 120, h = 36
  const pts = series.map((d, i) => [(i / (series.length - 1)) * w, h - 3 - (d.count / max) * (h - 6)])
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={`h-9 w-28 ${className}`} aria-hidden="true" preserveAspectRatio="none">
      <path d={`${line} L${w},${h} L0,${h} Z`} fill="currentColor" opacity="0.12" />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function KpiCard({ to, icon: I, tone, label, value, foot, trend }) {
  return (
    <Link to={to} className="group card flex flex-col gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-start justify-between">
        <span className={`grid h-11 w-11 place-items-center rounded-xl ${tone}`}><I className="h-5 w-5" aria-hidden="true" /></span>
        {trend && <Sparkline series={trend} />}
      </div>
      <div>
        <p className="font-display text-3xl font-bold tabular-nums text-forest-900">{value}</p>
        <p className="text-sm font-medium text-ink-700">{label}</p>
      </div>
      <div className="flex items-center justify-between border-t border-forest-100 pt-3 text-xs text-ink-500">
        <span className="flex items-center gap-2">{foot}</span>
        <ChevronRight className="h-4 w-4 text-forest-300 transition group-hover:translate-x-0.5 group-hover:text-forest-600" aria-hidden="true" />
      </div>
    </Link>
  )
}

/** Daily bars for the last 30 days, with a switch between messages, sign-ups and stories */
function ActivityChart({ trends }) {
  const OPTIONS = [
    { key: 'messages', label: 'Messages', color: 'fill-forest-500' },
    { key: 'subscribers', label: 'Sign-ups', color: 'fill-coast-500' },
    { key: 'stories', label: 'Stories', color: 'fill-brand-500' },
  ]
  const [key, setKey] = useState('messages')
  const opt = OPTIONS.find((o) => o.key === key)
  const series = trends?.[key]?.series || []
  const total = sum(series)
  const max = Math.max(1, ...series.map((d) => d.count))
  const W = 600, H = 160, gap = 4
  const bw = series.length ? (W - gap * (series.length - 1)) / series.length : 0
  const day = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  return (
    <div className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Website activity</h2>
          <p className="text-sm text-ink-500"><span className="font-semibold text-forest-900">{total}</span> {opt.label.toLowerCase()} in the last 30 days</p>
        </div>
        <div role="tablist" aria-label="Choose what to show" className="inline-flex rounded-full bg-forest-50 p-1">
          {OPTIONS.map((o) => (
            <button key={o.key} role="tab" aria-selected={key === o.key} onClick={() => setKey(o.key)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${key === o.key ? 'bg-white text-forest-900 shadow-sm' : 'text-ink-500 hover:text-forest-700'}`}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <figure className="relative mt-6">
        {total === 0 && <figcaption className="absolute inset-x-0 top-1/3 text-center text-sm text-ink-500">No {opt.label.toLowerCase()} in the last 30 days yet.</figcaption>}
        <svg viewBox={`0 0 ${W} ${H + 22}`} className="h-48 w-full" role="img" aria-label={`${opt.label} per day for the last 30 days, ${total} in total`}>
          {[0.5, 1].map((f) => <line key={f} x1="0" x2={W} y1={H - f * H} y2={H - f * H} className="stroke-forest-100" strokeDasharray="3 4" />)}
          <line x1="0" x2={W} y1={H} y2={H} className="stroke-forest-200" />
          <text x={W} y={10} textAnchor="end" className="fill-ink-500 text-[10px]">{max}</text>
          {series.map((d, i) => {
            const bh = d.count ? Math.max(3, (d.count / max) * (H - 14)) : 0
            return (
              <g key={d.date}>
                <rect x={i * (bw + gap)} y={0} width={bw} height={H} className="fill-transparent hover:fill-forest-50"><title>{`${day(d.date)}: ${d.count}`}</title></rect>
                {bh > 0 && <rect x={i * (bw + gap)} y={H - bh} width={bw} height={bh} rx="3" className={`${opt.color} pointer-events-none`} />}
              </g>
            )
          })}
          {series.length > 0 && [0, Math.floor(series.length / 2), series.length - 1].map((i) => (
            <text key={i} x={i * (bw + gap) + bw / 2} y={H + 16} textAnchor={i === 0 ? 'start' : i === series.length - 1 ? 'end' : 'middle'} className="fill-ink-500 text-[10px]">{day(series[i].date)}</text>
          ))}
        </svg>
      </figure>
    </div>
  )
}

/** Audit trail: the latest things that happened on the website and in the CMS */
function RecentActivity({ items = [], isAdmin }) {
  return (
    <div className="card p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Recent activity</h2>
        {isAdmin && <Link to="/admin/audit" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600"><ScrollText className="h-4 w-4" aria-hidden="true" />Audit log</Link>}
      </div>
      {items.length === 0 ? (
        <p className="py-6 text-sm text-ink-500">Nothing recorded yet. Changes made in the CMS and messages from the website will appear here.</p>
      ) : (
        <ol className="relative mt-4 space-y-4 border-l border-forest-100 pl-5">
          {items.map((e) => {
            const c = CATEGORIES[e.category] || CATEGORIES.system
            const bad = e.outcome !== 'success'
            return (
              <li key={e.id} className="relative">
                <span className={`absolute -left-[31px] grid h-5 w-5 place-items-center rounded-full ring-4 ring-white ${bad ? 'bg-red-50 text-red-600' : c.tone}`}><c.icon className="h-3 w-3" aria-hidden="true" /></span>
                <p className="text-sm text-ink-900">{e.summary}</p>
                <p className="mt-0.5 text-xs text-ink-500">{e.actor_name || 'System'} · <time dateTime={e.created_at}>{timeAgo(String(e.created_at).slice(0, 19))}</time></p>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

export default function Dashboard({ user = {} }) {
  const { data, loading } = useFetch('admin/overview')
  if (loading || !data) return <Loading />
  const c = data.counts
  const t = data.trends || {}
  const d = data.drafts || {}
  const msg30 = sum(t.messages?.series)
  const sub30 = sum(t.subscribers?.series)
  const first = String(user.name || '').split(' ')[0]
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-forest-800 via-forest-700 to-forest-600 p-6 text-white sm:p-8">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-500/25 blur-2xl" aria-hidden="true" />
        <div className="absolute -bottom-20 right-24 h-48 w-48 rounded-full bg-sun-400/20 blur-2xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm text-white/70">{today}</p>
            <h1 className="mt-1 text-2xl font-bold !text-white sm:text-3xl">{greeting()}{first ? `, ${first}` : ''}</h1>
            <p className="mt-2 max-w-xl text-white/80">
              {c.unread ? `You have ${c.unread} unread message${c.unread === 1 ? '' : 's'}` : 'Your inbox is clear'}
              {d.posts + d.gallery ? ` and ${d.posts + d.gallery} draft${d.posts + d.gallery === 1 ? '' : 's'} waiting for review.` : '.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/posts?new=1" className="btn bg-white text-forest-800 hover:bg-sun-100"><Plus className="h-4 w-4" />Write a story</Link>
            <Link to="/admin/gallery" className="btn border border-white/30 text-white hover:bg-white/10"><Image className="h-4 w-4" />Add photos</Link>
            <a href="/" target="_blank" rel="noreferrer" className="btn border border-white/30 text-white hover:bg-white/10"><ExternalLink className="h-4 w-4" />View website</a>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard to="/admin/messages" icon={Inbox} tone="bg-forest-50 text-forest-600" label="Unread messages" value={c.unread}
          trend={t.messages?.series} foot={<><Delta now={msg30} before={t.messages?.previous} />{msg30 ? `${msg30} received in 30 days` : 'None in the last 30 days'}</>} />
        <KpiCard to="/admin/subscribers" icon={MailPlus} tone="bg-coast-50 text-coast-600" label="Newsletter subscribers" value={c.subscribers ?? 0}
          trend={t.subscribers?.series} foot={<><Delta now={sub30} before={t.subscribers?.previous} />{sub30 ? `+${sub30} in 30 days` : 'None in the last 30 days'}</>} />
        <KpiCard to="/admin/posts" icon={Newspaper} tone="bg-brand-50 text-brand-600" label="Stories & news" value={c.posts}
          foot={d.posts ? `${d.posts} draft${d.posts === 1 ? '' : 's'} not yet published` : 'All published'} />
        <KpiCard to="/admin/gallery" icon={Image} tone="bg-sun-100 text-sun-500" label="Gallery photos" value={c.gallery}
          foot={d.gallery ? `${d.gallery} waiting for review` : `${c.programs} programs · ${c.team} team cards`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <ActivityChart trends={t} />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card min-w-0 p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Latest messages</h2>
                <Link to="/admin/messages" className="text-sm font-semibold text-brand-600">View all</Link>
              </div>
              <ul className="mt-4 space-y-1">
                {data.recent_messages.length === 0 && <li className="py-6 text-sm text-ink-500">No messages yet.</li>}
                {data.recent_messages.map((m) => (
                  <li key={m.id}>
                    <Link to="/admin/messages" className="flex items-start gap-3 rounded-xl p-2 transition hover:bg-forest-50/70">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-forest-100 text-sm font-bold uppercase text-forest-700">{(m.name || '?').slice(0, 1)}</span>
                      <span className="min-w-0 flex-1">
                        <span className={`flex items-center gap-1 text-sm ${Number(m.is_read) ? 'text-ink-700' : 'font-bold text-ink-900'}`}>
                          <span className="truncate">{m.name}</span>{!Number(m.is_read) && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />}
                        </span>
                        <span className="block truncate text-xs text-ink-500">{m.message || m.subject || '—'}</span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <TypeBadge type={m.type} />
                        <span className="whitespace-nowrap text-[11px] text-ink-500">{timeAgo(m.created_at)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card min-w-0 p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Recent stories</h2>
                <Link to="/admin/posts" className="text-sm font-semibold text-brand-600">Manage</Link>
              </div>
              <ul className="mt-4 space-y-1">
                {data.recent_posts.length === 0 && <li className="py-6 text-sm text-ink-500">No stories yet.</li>}
                {data.recent_posts.map((p) => (
                  <li key={p.id}>
                    <Link to={`/admin/posts?edit=${p.id}`} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-forest-50/70">
                      {p.image
                        ? <img src={p.image} alt="" className="h-11 w-14 shrink-0 rounded-lg object-cover" loading="lazy" />
                        : <span className="grid h-11 w-14 shrink-0 place-items-center rounded-lg bg-forest-50 text-forest-300"><Newspaper className="h-5 w-5" aria-hidden="true" /></span>}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink-900">{p.title}</span>
                        <span className="block text-xs text-ink-500">{categoryLabel(p.category)} · {formatDate(p.published_at)}</span>
                      </span>
                      {Number(p.published)
                        ? <span className="rounded-full bg-coast-50 px-2 py-0.5 text-[11px] font-semibold text-coast-700">Live</span>
                        : <span className="rounded-full bg-forest-50 px-2 py-0.5 text-[11px] font-semibold text-ink-500">Draft</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-6">
          <SetupChecklist />
          {(d.posts > 0 || d.gallery > 0 || d.programs > 0) && (
            <div className="card p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><FileClock className="h-5 w-5 text-brand-600" aria-hidden="true" />Waiting for review</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {[['posts', 'stories', d.posts], ['gallery', 'gallery photos', d.gallery], ['programs', 'programs', d.programs]].filter(([, , n]) => n > 0).map(([to, label, n]) => (
                  <li key={to}>
                    <Link to={`/admin/${to}`} className="flex items-center justify-between rounded-xl bg-forest-50/60 px-4 py-3 transition hover:bg-forest-50">
                      <span><span className="font-semibold text-forest-900">{n}</span> {label} not published</span>
                      <ChevronRight className="h-4 w-4 text-forest-400" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <RecentActivity items={data.recent_activity} isAdmin={user.role === 'admin'} />
          <Link to="/admin/settings" className="card flex items-center gap-3 p-5 transition hover:shadow-lg">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-600"><Settings className="h-5 w-5" aria-hidden="true" /></span>
            <span className="flex-1"><span className="block font-semibold text-forest-900">Pages & Settings</span><span className="text-xs text-ink-500">Contacts, banner, donations, helplines, policies</span></span>
            <ChevronRight className="h-4 w-4 text-forest-300" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  )
}

/** Details the website still needs from the organisation. Disappears once everything is filled in. */
function SetupChecklist() {
  const { loaded, site, involve, support } = useSite()
  if (!loaded) return null
  const digits = (v) => String(v || '').replace(/\D/g, '')
  const sample = (v) => !digits(v) || /0{6,}$/.test(digits(v))
  const items = [
    ['Real phone number', !sample(site.phone), 'Organisation & Contacts'],
    ['WhatsApp number', !sample(site.whatsapp), 'Organisation & Contacts'],
    ['M-Pesa donation details', !!(involve.mpesa_paybill || involve.mpesa_till), 'Get Involved & Donate'],
    ['Bank details', !!involve.bank_details, 'Get Involved & Donate'],
    ['Google Map on Contact page', !!site.map_embed, 'Organisation & Contacts'],
    ['Helplines', !!(support.lines || []).length, 'Help & Safety'],
  ]
  const done = items.filter((i) => i[1]).length
  if (done === items.length) return null
  const pct = Math.round((done / items.length) * 100)
  return (
    <div className="card p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="h-5 w-5 text-sun-500" aria-hidden="true" />Finish setting up</h2>
        <span className="text-sm font-semibold text-forest-700">{done}/{items.length}</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-forest-50" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Setup progress">
        <div className="h-full rounded-full bg-gradient-to-r from-forest-500 to-brand-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <ul className="mt-4 space-y-1">
        {items.map(([label, ok, tab]) => (
          <li key={label}>
            <Link to="/admin/settings" className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm transition hover:bg-forest-50/70" title={`Pages & Settings → ${tab}`}>
              {ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-coast-600" aria-hidden="true" /> : <Circle className="h-4 w-4 shrink-0 text-forest-300" aria-hidden="true" />}
              <span className={ok ? 'text-ink-500 line-through' : 'font-medium text-ink-900'}>{label}</span>
              <span className="sr-only">{ok ? '(done)' : '(to do)'}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

const TYPE_STYLE = { contact: 'bg-forest-50 text-forest-700', volunteer: 'bg-brand-50 text-brand-700', partner: 'bg-coast-50 text-coast-700', donate: 'bg-sun-100 text-sun-500' }
function TypeBadge({ type }) {
  return <span className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${TYPE_STYLE[type] || TYPE_STYLE.contact}`}>{type}</span>
}

export function Messages({ onChange }) {
  const [type, setType] = useState('')
  const { data, loading, reload } = useFetch(`admin/messages${type ? `?type=${type}` : ''}`)
  const [openId, setOpenId] = useState(null)

  async function toggleRead(m, value) {
    await api(`admin/messages/${m.id}`, { method: 'PUT', body: { is_read: value } })
    reload()
    onChange?.()
  }
  async function remove(m) {
    if (!window.confirm('Delete this message?')) return
    await api(`admin/messages/${m.id}`, { method: 'DELETE' })
    reload()
    onChange?.()
  }
  function open(m) {
    setOpenId(openId === m.id ? null : m.id)
    if (!Number(m.is_read)) toggleRead(m, 1)
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Inbox</h1>
      <p className="mt-1 text-sm text-ink-500">Messages from the contact, volunteer and partnership forms.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {['', 'contact', 'volunteer', 'partner'].map((t) => (
          <button key={t} onClick={() => setType(t)} className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${type === t ? 'bg-forest-700 text-white' : 'bg-white text-forest-700 ring-1 ring-forest-100'}`}>
            {t || 'All'}
          </button>
        ))}
      </div>
      <div className="card mt-6 divide-y divide-forest-100">
        {loading ? (
          <Loading className="py-16" />
        ) : data?.length === 0 ? (
          <p className="p-12 text-center text-ink-500">No messages yet.</p>
        ) : (
          data.map((m) => (
            <div key={m.id} className={Number(m.is_read) ? '' : 'bg-brand-50/40'}>
              <button onClick={() => open(m)} className="flex w-full items-start gap-3 px-5 py-4 text-left">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${Number(m.is_read) ? 'bg-forest-100' : 'bg-brand-500'}`} />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${Number(m.is_read) ? 'text-ink-700' : 'font-bold text-ink-900'}`}>{m.name} <TypeBadge type={m.type} /></p>
                  <p className="truncate text-sm text-ink-500">{m.subject ? `${m.subject} — ` : ''}{m.message}</p>
                </div>
                <span className="whitespace-nowrap text-xs text-ink-500">{formatDate(m.created_at)}</span>
              </button>
              {openId === m.id && (
                <div className="space-y-4 px-10 pb-6">
                  <div className="flex flex-wrap gap-4 text-sm">
                    {m.email && <a href={`mailto:${m.email}`} className="flex items-center gap-1.5 font-semibold text-brand-600"><Mail className="h-4 w-4" />{m.email}</a>}
                    {m.phone && <a href={telLink(m.phone)} className="flex items-center gap-1.5 font-semibold text-brand-600"><Phone className="h-4 w-4" />{m.phone}</a>}
                  </div>
                  {m.subject && <p className="text-sm"><span className="font-semibold">Subject / organisation:</span> {m.subject}</p>}
                  <p className="whitespace-pre-wrap rounded-xl bg-forest-50/60 p-4 text-sm text-ink-700">{m.message || '(no message)'}</p>
                  <div className="flex gap-2">
                    <button onClick={() => toggleRead(m, 0)} className="btn-ghost py-2"><MailOpen className="h-4 w-4" />Mark unread</button>
                    <button onClick={() => remove(m)} className="btn py-2 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" />Delete</button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
