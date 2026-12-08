import { useEffect, useMemo, useState } from 'react'
import { Download, Mail, Search, Trash2 } from 'lucide-react'
import { api, auth } from '../lib/api'
import { Loading } from '../components/ui'

const when = (d) => {
  const t = d ? new Date(`${String(d).replace(' ', 'T')}Z`) : null
  return t && !isNaN(t) ? t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
}

export default function SubscribersPage() {
  const [rows, setRows] = useState(null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const load = () => api('admin/subscribers').then(setRows).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  const shown = useMemo(() => {
    const t = query.trim().toLowerCase()
    return (rows || []).filter((r) => !t || r.email.toLowerCase().includes(t) || (r.name || '').toLowerCase().includes(t))
  }, [rows, query])

  async function remove(r) {
    if (!confirm(`Remove ${r.email} from the newsletter list?`)) return
    try { await api(`admin/subscribers/${r.id}`, { method: 'DELETE' }); load() } catch (e) { setError(e.message) }
  }

  async function exportCsv() {
    setError('')
    try {
      const token = auth.token
      const res = await fetch('/api/admin/subscribers/export', { credentials: 'same-origin', headers: token ? { 'X-Auth-Token': token } : {} })
      if (!res.ok) throw new Error('Could not export the list.')
      const url = URL.createObjectURL(await res.blob())
      const a = Object.assign(document.createElement('a'), { href: url, download: `newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv` })
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) { setError(e.message) }
  }

  const copyAll = () => navigator.clipboard?.writeText(shown.map((r) => r.email).join(', '))

  if (!rows && !error) return <Loading />
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Newsletter subscribers</h1>
          <p className="mt-1 text-sm text-ink-500">People who signed up in the website footer. {rows?.length || 0} in total.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={copyAll} className="btn-ghost" disabled={!shown.length}><Mail className="h-4 w-4" />Copy emails</button>
          <button onClick={exportCsv} className="btn-primary" disabled={!rows?.length}><Download className="h-4 w-4" />Export CSV</button>
        </div>
      </div>
      {error && <p className="mt-4 text-sm font-medium text-red-600" role="alert">{error}</p>}
      <div className="card mt-6 overflow-hidden">
        <div className="border-b border-forest-100 p-4">
          <label className="relative block max-w-sm">
            <span className="sr-only">Search subscribers</span>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden="true" />
            <input className="input pl-9" placeholder="Search by email or name" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>
        {shown.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-forest-50/60 text-xs uppercase tracking-wide text-ink-500">
                <tr><th className="px-4 py-3">Email</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Signed up</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-forest-100">
                {shown.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium"><a href={`mailto:${r.email}`} className="hover:text-brand-600">{r.email}</a></td>
                    <td className="px-4 py-3 text-ink-700">{r.name || '—'}</td>
                    <td className="px-4 py-3 text-ink-500">{when(r.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => remove(r)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" title={`Remove ${r.email}`} aria-label={`Remove ${r.email}`}><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-10 text-center text-ink-500">{rows?.length ? 'No subscribers match your search.' : 'No one has subscribed yet. The sign-up form is in the website footer.'}</p>
        )}
      </div>
    </div>
  )
}
