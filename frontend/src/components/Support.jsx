import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LifeBuoy, Phone, LogOut, Send, CheckCircle2 } from 'lucide-react'
import { useSite } from '../lib/site'
import { telLink } from '../lib/format'
import { api } from '../lib/api'
import { ct } from '../lib/colorText'

/** "Need help now?" band with free helplines. Edited in CMS → Pages & Settings → Help & Safety. */
export function HelpLines({ compact = false }) {
  const { support } = useSite()
  const lines = (support.lines || []).filter((l) => l.number)
  if (!support.enabled || !lines.length) return null
  return (
    <section aria-labelledby="help-now" className={compact ? '' : 'bg-forest-50/70 py-16'}>
      <div className={compact ? '' : 'container-x'}>
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-forest-100 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
            <div className="flex gap-4 lg:max-w-sm">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600"><LifeBuoy className="h-6 w-6" aria-hidden="true" /></span>
              <div>
                <h2 id="help-now" className="text-xl font-bold">{support.title || 'Need help now?'}</h2>
                {support.text && <p className="mt-1 text-sm text-ink-500">{ct(support.text)}</p>}
              </div>
            </div>
            <ul className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {lines.map((l) => (
                <li key={`${ct(l.name)}-${l.number}`}>
                  <a href={telLink(l.number)} className="flex h-full items-start gap-3 rounded-2xl bg-forest-50/70 p-4 transition hover:bg-brand-50">
                    <Phone className="mt-1 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                    <span>
                      <span className="block text-sm font-semibold text-forest-900">{ct(l.name)}</span>
                      <span className="block font-display text-2xl font-bold text-brand-600">{l.number}</span>
                      {l.note && <span className="mt-0.5 block text-xs text-ink-500">{ct(l.note)}</span>}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Leaves the site at once and replaces this page in the browser history, for someone who may be watched. */
export function QuickExit() {
  const { support } = useSite()
  if (!support.quick_exit) return null
  const leave = () => {
    try { document.body.style.display = 'none' } catch { /* ignore */ }
    window.open('https://www.google.com', '_blank', 'noopener')
    window.location.replace('https://www.google.com/search?q=weather')
  }
  return (
    <button
      type="button"
      onClick={leave}
      className="fixed bottom-24 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg ring-2 ring-white/80 transition hover:bg-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
      title="Leave this website quickly"
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />Quick exit
    </button>
  )
}

/** Footer newsletter sign-up */
export function NewsletterForm() {
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')
  const [state, setState] = useState({ status: 'idle', error: '' })
  async function submit(e) {
    e.preventDefault()
    setState({ status: 'sending', error: '' })
    try {
      await api('subscribe', { method: 'POST', body: { email, website, source: 'footer' } })
      setEmail('')
      setState({ status: 'done', error: '' })
    } catch (err) {
      setState({ status: 'idle', error: err.message })
    }
  }
  if (state.status === 'done') {
    return <p className="flex items-center gap-2 text-sm font-medium text-sun-400" role="status"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />Thank you for subscribing!</p>
  }
  return (
    <form onSubmit={submit} className="space-y-2">
      <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <label htmlFor="newsletter-email" className="block text-sm">Get our news and campaign updates by email.</label>
      <div className="flex gap-2">
        <input id="newsletter-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
          className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/10 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sun-400 focus:outline-none" />
        <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-coast-600 text-white transition hover:bg-coast-700 disabled:opacity-60" disabled={state.status === 'sending'} aria-label="Subscribe">
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {state.error && <p className="text-xs font-medium text-red-300" role="alert">{state.error}</p>}
      <p className="text-xs text-white/50">We never share your email. <Link to="/privacy" className="underline hover:text-white">Privacy policy</Link></p>
    </form>
  )
}
