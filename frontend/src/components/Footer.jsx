import { Link } from 'react-router-dom'
import { Facebook, Instagram, Youtube, Linkedin, Twitter, MessageCircle, Music2, ArrowUpRight } from 'lucide-react'
import { useSite } from '../lib/site'
import { telLink, waLink } from '../lib/format'
import { Logo } from './ui'
import { NAV } from './Header'
import { NewsletterForm } from './Support'
import { ct } from '../lib/colorText'

const SOCIAL_ICONS = { facebook: Facebook, instagram: Instagram, x: Twitter, youtube: Youtube, linkedin: Linkedin, tiktok: Music2 }

export default function Footer() {
  const { site, support } = useSite()
  const help = (support.enabled && support.lines?.filter((l) => l.number)) || []
  const socials = Object.entries(site.socials || {}).filter(([, url]) => url)
  return (
    <footer className="contours relative overflow-hidden bg-forest-950 text-white/70">
      {/* Call to action band */}
      <div className="container-x relative border-b border-white/10 py-16 lg:py-20">
        <div className="grid items-end gap-8 lg:grid-cols-[1.4fr_1fr]">
          <h2 className="display-lg !text-white">The rains are here, <span className="accent !text-sun-400">and so is our responsibility.</span></h2>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link to="/get-involved" className="btn-sun group">Plant with us <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>
            <Link to="/contact" className="btn-outline">Talk to us</Link>
          </div>
        </div>
      </div>

      <div className="container-x relative grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.3fr_0.8fr_1fr_1.1fr]">
        <div>
          <Logo site={site} light />
          <p className="mt-6 max-w-sm text-sm leading-relaxed">{ct(site.tagline)}</p>
          {socials.length > 0 && (
            <div className="mt-6 flex gap-2">
              {socials.map(([k, url]) => {
                const I = SOCIAL_ICONS[k] || MessageCircle
                return (
                  <a key={k} href={url} target="_blank" rel="noreferrer" aria-label={k} className="grid h-10 w-10 place-items-center rounded-full border border-white/15 transition hover:border-sun-400 hover:text-sun-400">
                    <I className="h-4 w-4" />
                  </a>
                )
              })}
            </div>
          )}
        </div>
        <div>
          <p className="kicker !text-sun-400">Explore</p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {NAV.map((n) => <li key={n.to}><Link to={n.to} className="hover:text-white">{n.label}</Link></li>)}
            <li><Link to="/get-involved" className="hover:text-white">Get Involved</Link></li>
          </ul>
        </div>
        <div>
          <p className="kicker !text-sun-400">Find us</p>
          <ul className="mt-5 space-y-3 text-sm">
            {site.address && <li>{ct(site.address)}</li>}
            {site.phone && <li><a href={telLink(site.phone)} className="font-semibold text-white hover:text-sun-400">{site.phone}</a></li>}
            {site.email && <li><a href={`mailto:${site.email}`} className="hover:text-white">{site.email}</a></li>}
            {site.whatsapp && <li><a href={waLink(site.whatsapp)} target="_blank" rel="noreferrer" className="hover:text-white">Chat on WhatsApp</a></li>}
            {site.hours && <li className="text-white/50">{ct(site.hours)}</li>}
          </ul>
        </div>
        <div>
          <p className="kicker !text-sun-400">Field notes by email</p>
          <p className="mb-4 mt-5 text-sm">Planting days, events and stories from the field, now and then.</p>
          <NewsletterForm />
        </div>
      </div>

      {/* Oversized wordmark */}
      <div className="container-x relative select-none" aria-hidden="true">
        <p className="whitespace-nowrap text-center font-sans text-[17vw] font-extrabold uppercase leading-[0.8] tracking-tighter text-white/[0.05] lg:text-[13.5rem]">Ecolive</p>
      </div>

      <div className="relative border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-6 text-xs sm:flex-row">
          <p>© {new Date().getFullYear()} {site.name || 'Ecolive Kenya'} · Kenya</p>
          {help.length > 0 && (
            <p className="text-center">Need help now? {help.slice(0, 2).map((l, i) => <span key={l.number}>{i ? ' · ' : ''}{l.name} <a href={telLink(l.number)} className="font-semibold text-white hover:text-sun-400">{l.number}</a></span>)}</p>
          )}
          <nav aria-label="Legal" className="flex gap-4">
            <Link to="/privacy" className="hover:text-white">Privacy</Link>
            <Link to="/safeguarding" className="hover:text-white">Safeguarding</Link>
            <Link to="/admin" className="text-white/40 hover:text-white/80">Staff login</Link>
          </nav>
        </div>
      </div>
    </footer>
  )
}
