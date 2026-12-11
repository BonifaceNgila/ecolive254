import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Save, Trash2, CheckCircle2 } from 'lucide-react'
import { api } from '../lib/api'
import { useSite } from '../lib/site'
import { Loading } from '../components/ui'
import { ICONS, Icon } from '../lib/icons'
import { ColorText, Field, ImageField, Toggle } from './fields'

// Fields that hold links, contact details or payment numbers: no colour formatting (it would break them).
const NO_COLOR = new Set(['email', 'phone', 'whatsapp', 'map_embed', 'cta_link', 'mpesa_paybill', 'mpesa_account', 'mpesa_till'])

const TABS = [
  { key: 'site', label: 'Organisation & Contacts' },
  { key: 'hero', label: 'Homepage Banner' },
  { key: 'stats', label: 'Impact Numbers' },
  { key: 'campaign', label: 'Campaign' },
  { key: 'about', label: 'About Page' },
  { key: 'involve', label: 'Get Involved & Donate' },
  { key: 'support', label: 'Help & Safety' },
  { key: 'policies', label: 'Privacy & Safeguarding' },
]

export default function SettingsPage() {
  const [data, setData] = useState(null)
  const [tab, setTab] = useState('site')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState({ ok: '', err: '' })
  const { refresh } = useSite()

  useEffect(() => { api('admin/settings').then(setData) }, [])
  if (!data) return <Loading />

  const sec = data[tab] ?? (tab === 'stats' ? [] : {})
  const setSec = (value) => setData({ ...data, [tab]: value })
  const setKey = (k) => (v) => setSec({ ...sec, [k]: v })
  const text = (k, label, hint) => <Field label={label} hint={hint}>{NO_COLOR.has(k) ? <input className="input" value={sec[k] || ''} onChange={(e) => setKey(k)(e.target.value)} /> : <ColorText value={sec[k]} onChange={setKey(k)} />}</Field>
  const area = (k, label, hint, rows = 4) => <Field label={label} hint={hint}>{NO_COLOR.has(k) ? <textarea className="input" rows={rows} value={sec[k] || ''} onChange={(e) => setKey(k)(e.target.value)} /> : <ColorText multiline rows={rows} value={sec[k]} onChange={setKey(k)} />}</Field>

  async function save() {
    setSaving(true)
    setNotice({ ok: '', err: '' })
    try {
      const saved = await api('admin/settings', { method: 'PUT', body: { [tab]: data[tab] } })
      setData(saved)
      refresh()
      setNotice({ ok: 'Saved! Changes are live on the website.', err: '' })
      setTimeout(() => setNotice({ ok: '', err: '' }), 3000)
    } catch (err) {
      setNotice({ ok: '', err: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Pages & Settings</h1>
      <p className="mt-1 text-sm text-ink-500">Edit the text, images and contact details used across the website.</p>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => { setTab(t.key); setNotice({ ok: '', err: '' }) }} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t.key ? 'bg-forest-700 text-white' : 'bg-white text-forest-700 ring-1 ring-forest-100 hover:bg-forest-50'}`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="card mt-6 space-y-6 p-6 sm:p-8">
        {tab === 'site' && (
          <>
            <div className="grid gap-6 md:grid-cols-2">
              {text('name', 'Organisation name')}
              {text('tagline', 'Tagline', 'Short line shown in the footer.')}
            </div>
            <ImageField label="Logo" value={sec.logo} onChange={setKey('logo')} hint="Optional. PNG with transparent background works best. Leave empty to use the default heart logo." />
            <div className="grid gap-6 md:grid-cols-2">
              {text('email', 'Email')}
              {text('phone', 'Phone')}
              {text('whatsapp', 'WhatsApp number', 'Include country code, e.g. +254712345678. Shows a WhatsApp chat button.')}
              {text('hours', 'Office hours')}
            </div>
            {text('address', 'Physical address')}
            {text('map_embed', 'Google Maps embed link', 'Optional. In Google Maps: Share → Embed a map → copy only the src="…" link.')}
            <h3 className="pt-2 text-lg font-semibold">Social media links</h3>
            <div className="grid gap-6 md:grid-cols-2">
              {['facebook', 'instagram', 'x', 'tiktok', 'youtube', 'linkedin'].map((k) => (
                <Field key={k} label={k === 'x' ? 'X (Twitter)' : k[0].toUpperCase() + k.slice(1)}>
                  <input className="input" placeholder="https://" value={sec.socials?.[k] || ''} onChange={(e) => setKey('socials')({ ...(sec.socials || {}), [k]: e.target.value })} />
                </Field>
              ))}
            </div>
          </>
        )}

        {tab === 'hero' && (
          <>
            {text('eyebrow', 'Small label above the title')}
            {area('title', 'Main headline', null, 2)}
            {area('subtitle', 'Supporting text', null, 3)}
            <ImageField label="Banner photo" value={sec.image} onChange={setKey('image')} hint="A bright, high-quality photo of your community work (landscape)." />
            <div className="grid gap-6 md:grid-cols-2">
              {text('primary_cta', 'Main button label')}
              {text('secondary_cta', 'Second button label')}
            </div>
          </>
        )}

        {tab === 'stats' && (
          <>
            <p className="text-sm text-ink-500">These numbers appear in the band under the homepage banner and on the About page.</p>
            {sec.map((s, i) => (
              <div key={i} className="flex items-end gap-3">
                <Field label="Number"><ColorText className="input w-32" value={s.value} onChange={(v) => setSec(sec.map((x, j) => (j === i ? { ...x, value: v } : x)))} /></Field>
                <div className="flex-1"><Field label="Label"><ColorText value={s.label} onChange={(v) => setSec(sec.map((x, j) => (j === i ? { ...x, label: v } : x)))} /></Field></div>
                <button type="button" onClick={() => setSec(sec.filter((_, j) => j !== i))} className="mb-1 rounded-lg p-3 text-red-600 hover:bg-red-50" title="Remove"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            <button type="button" onClick={() => setSec([...sec, { value: '', label: '' }])} className="btn-ghost"><Plus className="h-4 w-4" />Add number</button>
          </>
        )}

        {tab === 'campaign' && (
          <>
            <p className="text-sm text-ink-500">A highlighted campaign section on the homepage, below “Who we are”. Turn it off when the campaign ends.</p>
            <Toggle label="Show the campaign on the homepage" checked={!!sec.enabled} onChange={setKey('enabled')} />
            {text('eyebrow', 'Small label above the title', 'e.g. Our campaign')}
            {text('hashtag', 'Badge on the photo (optional)', 'e.g. #366TreeChallenge')}
            {area('title', 'Campaign title', null, 2)}
            {area('goal', 'Goal', null, 3)}
            <div className="grid gap-6 md:grid-cols-2">
              <ImageField label="Campaign photo" value={sec.image} onChange={setKey('image')} />
              {area('image_alt', 'Photo description', 'Describe the photo for people using screen readers.', 3)}
            </div>
            <h3 className="pt-2 text-lg font-semibold">Commitments</h3>
            {text('commitment_title', 'Heading above the commitments', 'e.g. Our Collective Commitment')}
            {(sec.pillars || []).map((p, i) => {
              const setPillar = (k, v) => setKey('pillars')(sec.pillars.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
              return (
                <div key={i} className="grid gap-3 rounded-xl bg-forest-50/50 p-4 md:grid-cols-[170px_200px_1fr_auto]">
                  <div className="flex items-center gap-2">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-forest-600 text-white"><Icon name={p.icon} className="h-5 w-5" /></span>
                    <select className="input" aria-label="Icon" value={p.icon || ''} onChange={(e) => setPillar('icon', e.target.value)}>
                      {Object.keys(ICONS).map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                  <ColorText placeholder="Title" aria-label="Title" value={p.title} onChange={(v) => setPillar('title', v)} />
                  <ColorText placeholder="Description" aria-label="Description" value={p.text} onChange={(v) => setPillar('text', v)} />
                  <button type="button" onClick={() => setKey('pillars')(sec.pillars.filter((_, j) => j !== i))} className="rounded-lg p-3 text-red-600 hover:bg-red-50" title="Remove"><Trash2 className="h-4 w-4" /></button>
                </div>
              )
            })}
            <button type="button" onClick={() => setKey('pillars')([...(sec.pillars || []), { icon: 'Heart', title: '', text: '' }])} className="btn-ghost"><Plus className="h-4 w-4" />Add commitment</button>
            <h3 className="pt-2 text-lg font-semibold">Button</h3>
            <div className="grid gap-6 md:grid-cols-2">
              {text('cta_label', 'Button label', 'Leave empty to hide the button.')}
              {text('cta_link', 'Button link', 'A page on this site such as /get-involved, or a full https:// link.')}
            </div>
          </>
        )}

        {tab === 'about' && (
          <>
            {area('intro', 'Introduction', 'Shown on the homepage and at the top of the About page.', 3)}
            {area('story', 'Our story', 'Leave an empty line between paragraphs.', 8)}
            <div className="grid gap-6 md:grid-cols-2">
              {area('mission', 'Mission', null, 3)}
              {area('vision', 'Vision', null, 3)}
            </div>
            <ImageField label="About photo" value={sec.image} onChange={setKey('image')} />
            <h3 className="pt-2 text-lg font-semibold">Core values</h3>
            {(sec.values || []).map((v, i) => (
              <div key={i} className="grid gap-3 rounded-xl bg-forest-50/50 p-4 md:grid-cols-[200px_1fr_auto]">
                <ColorText placeholder="Value" aria-label="Value" value={v.title} onChange={(val) => setKey('values')(sec.values.map((x, j) => (j === i ? { ...x, title: val } : x)))} />
                <ColorText placeholder="Description" aria-label="Description" value={v.text} onChange={(val) => setKey('values')(sec.values.map((x, j) => (j === i ? { ...x, text: val } : x)))} />
                <button type="button" onClick={() => setKey('values')(sec.values.filter((_, j) => j !== i))} className="rounded-lg p-3 text-red-600 hover:bg-red-50" title="Remove"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            <button type="button" onClick={() => setKey('values')([...(sec.values || []), { title: '', text: '' }])} className="btn-ghost"><Plus className="h-4 w-4" />Add value</button>
          </>
        )}

        {tab === 'involve' && (
          <>
            {area('intro', 'Introduction', null, 2)}
            {area('volunteer_text', 'Volunteer text', null, 2)}
            {area('partner_text', 'Partner text', null, 2)}
            {area('donate_text', 'Donate text', null, 2)}
            <h3 className="pt-2 text-lg font-semibold">Donation details</h3>
            <div className="grid gap-6 md:grid-cols-3">
              {text('mpesa_paybill', 'M-Pesa Paybill')}
              {text('mpesa_account', 'Paybill account number')}
              {text('mpesa_till', 'M-Pesa Till number')}
            </div>
            {area('bank_details', 'Bank details', 'e.g. Bank name, branch, account name, account number.', 4)}
          </>
        )}

        {tab === 'support' && (
          <>
            <p className="text-sm text-ink-500">The “Need help now?” helplines appear on the homepage, the Contact and Safeguarding pages and in the footer. Check the numbers from time to time.</p>
            <Toggle label="Show the helplines on the website" checked={!!sec.enabled} onChange={setKey('enabled')} />
            <Toggle label="Show a “Quick exit” button (lets someone leave the site at once if they are being watched)" checked={!!sec.quick_exit} onChange={setKey('quick_exit')} />
            {text('title', 'Heading', 'e.g. Need help now?')}
            {area('text', 'Short message', null, 2)}
            <h3 className="pt-2 text-lg font-semibold">Helplines</h3>
            {(sec.lines || []).map((l, i) => {
              const setLine = (k, v) => setKey('lines')(sec.lines.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
              return (
                <div key={i} className="grid gap-3 rounded-xl bg-forest-50/50 p-4 md:grid-cols-[220px_140px_1fr_auto]">
                  <input className="input" aria-label="Name" placeholder="Name, e.g. Childline Kenya" value={l.name || ''} onChange={(e) => setLine('name', e.target.value)} />
                  <input className="input" aria-label="Number" placeholder="Number" value={l.number || ''} onChange={(e) => setLine('number', e.target.value)} />
                  <input className="input" aria-label="Note" placeholder="Note, e.g. Free, 24/7" value={l.note || ''} onChange={(e) => setLine('note', e.target.value)} />
                  <button type="button" onClick={() => setKey('lines')(sec.lines.filter((_, j) => j !== i))} className="rounded-lg p-3 text-red-600 hover:bg-red-50" title="Remove"><Trash2 className="h-4 w-4" /></button>
                </div>
              )
            })}
            <button type="button" onClick={() => setKey('lines')([...(sec.lines || []), { name: '', number: '', note: '' }])} className="btn-ghost"><Plus className="h-4 w-4" />Add helpline</button>
          </>
        )}

        {tab === 'policies' && (
          <>
            <p className="text-sm text-ink-500">
              Shown on the <Link to="/privacy" target="_blank" className="font-semibold text-brand-600">Privacy</Link> and <Link to="/safeguarding" target="_blank" className="font-semibold text-brand-600">Safeguarding</Link> pages, linked in the footer.
              Leave an empty line between paragraphs. A paragraph that starts with a short phrase and a full stop (e.g. “Your rights. You have…”) shows that phrase as a heading.
              The starter text is a template: please have it reviewed so it matches how Ecolive Kenya actually works.
            </p>
            {area('privacy', 'Privacy policy', null, 14)}
            {area('safeguarding', 'Safeguarding statement', null, 12)}
            <Field label="Last updated" hint="Shown at the bottom of both pages.">
              <input type="date" className="input w-48" value={sec.updated || ''} onChange={(e) => setKey('updated')(e.target.value)} />
            </Field>
          </>
        )}
      </div>

      <div className="sticky bottom-0 mt-6 flex items-center justify-end gap-3 border-t border-forest-100 bg-forest-50/95 py-4 backdrop-blur">
        {notice.ok && <p className="mr-auto flex items-center gap-2 text-sm font-medium text-coast-600"><CheckCircle2 className="h-4 w-4" />{notice.ok}</p>}
        {notice.err && <p className="mr-auto text-sm font-medium text-red-600">{notice.err}</p>}
        <button onClick={save} className="btn-primary" disabled={saving}><Save className="h-4 w-4" />{saving ? 'Saving…' : 'Save changes'}</button>
      </div>
    </div>
  )
}
