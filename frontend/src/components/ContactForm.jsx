import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { Send, CheckCircle2 } from 'lucide-react'
import { api } from '../lib/api'

const EMPTY = { name: '', email: '', phone: '', subject: '', message: '', website: '' }

export default function ContactForm({ type = 'contact', subjectLabel = 'Subject', messageLabel = 'Message', submitLabel = 'Send Message', compact = false }) {
  const [form, setForm] = useState(EMPTY)
  const [status, setStatus] = useState({ state: 'idle', error: '' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const uid = useId()
  const id = (k) => `${uid}-${k}`

  async function submit(e) {
    e.preventDefault()
    setStatus({ state: 'sending', error: '' })
    try {
      await api('messages', { method: 'POST', body: { ...form, type } })
      setForm(EMPTY)
      setStatus({ state: 'sent', error: '' })
    } catch (err) {
      setStatus({ state: 'idle', error: err.message })
    }
  }

  if (status.state === 'sent') {
    return (
      <div className="rounded-2xl bg-coast-50 p-8 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-coast-600" />
        <h3 className="mt-4 text-xl font-semibold">Thank you!</h3>
        <p className="mt-2 text-ink-500">We have received your message and will get back to you soon.</p>
        <button onClick={() => setStatus({ state: 'idle', error: '' })} className="btn-ghost mt-6">Send another</button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {/* Honeypot field: hidden from people, filled in by spam bots */}
      <input type="text" name="website" value={form.website} onChange={set('website')} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="sm:col-span-2">
        <label className="label" htmlFor={id('name')}>Full name *</label>
        <input id={id('name')} autoComplete="name" className="input" required value={form.name} onChange={set('name')} placeholder="Your name" />
      </div>
      <div>
        <label className="label" htmlFor={id('email')}>Email</label>
        <input id={id('email')} autoComplete="email" className="input" type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" />
      </div>
      <div>
        <label className="label" htmlFor={id('phone')}>Phone</label>
        <input id={id('phone')} autoComplete="tel" className="input" type="tel" value={form.phone} onChange={set('phone')} placeholder="07xx xxx xxx" />
      </div>
      {!compact && (
        <div className="sm:col-span-2">
          <label className="label" htmlFor={id('subject')}>{subjectLabel}</label>
          <input id={id('subject')} className="input" value={form.subject} onChange={set('subject')} />
        </div>
      )}
      <div className="sm:col-span-2">
        <label className="label" htmlFor={id('message')}>{messageLabel}</label>
        <textarea id={id('message')} className="input min-h-[130px]" value={form.message} onChange={set('message')} />
      </div>
      {status.error && <p className="text-sm font-medium text-red-600 sm:col-span-2" role="alert">{status.error}</p>}
      <p className="text-xs text-ink-500 sm:col-span-2">We use your details only to reply to you. See our <Link to="/privacy" className="font-semibold text-brand-600 hover:underline">privacy policy</Link>.</p>
      <div className="sm:col-span-2">
        <button className="btn-primary w-full sm:w-auto" disabled={status.state === 'sending'}>
          <Send className="h-4 w-4" />
          {status.state === 'sending' ? 'Sending…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
