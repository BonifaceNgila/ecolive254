import { Link } from 'react-router-dom'
import { MapPin, Phone, Mail, Clock, MessageCircle } from 'lucide-react'
import { useSite } from '../lib/site'
import { telLink, waLink } from '../lib/format'
import ContactForm from '../components/ContactForm'
import { HelpLines } from '../components/Support'
import { PageHero, useTitle } from '../components/ui'

export function Contact() {
  useTitle('Contact Us')
  const { site } = useSite()
  const items = [
    site.address && { icon: MapPin, label: 'Visit us', value: site.address },
    site.phone && { icon: Phone, label: 'Call us', value: site.phone, href: telLink(site.phone) },
    site.whatsapp && { icon: MessageCircle, label: 'WhatsApp', value: 'Chat with us', href: waLink(site.whatsapp) },
    site.email && { icon: Mail, label: 'Email us', value: site.email, href: `mailto:${site.email}` },
    site.hours && { icon: Clock, label: 'Hours', value: site.hours },
  ].filter(Boolean)

  return (
    <>
      <PageHero eyebrow="Contact" title="Let’s grow something together." text="A question, a planting day, a partnership or an order of seedlings: we’d love to hear from you." />
      <section className="pb-24">
        <div className="container-x grid gap-14 lg:grid-cols-[0.9fr_1.2fr]">
          <dl className="border-t border-forest-900/10">
            {items.map((it, i) => (
              <div key={it.label} className="grid grid-cols-[3rem_1fr] items-start gap-4 border-b border-forest-900/10 py-6">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-forest-700 text-white"><it.icon className="h-5 w-5" aria-hidden="true" /></span>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-[0.18em] text-coast-600"><span className="font-display normal-case italic tracking-normal text-forest-500">0{i + 1}</span> · {it.label}</dt>
                  <dd className="mt-1.5 font-display text-xl text-forest-950">
                    {it.href
                      ? <a href={it.href} target={it.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="underline decoration-forest-900/15 decoration-2 underline-offset-4 hover:decoration-sun-400">{it.value}</a>
                      : it.value}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
          <div className="leaf-r bg-white p-8 shadow-card ring-1 ring-forest-900/10 sm:p-12">
            <h2 className="font-display text-3xl">Send us a message</h2>
            <p className="mb-8 mt-2 text-ink-500">We usually reply within two working days.</p>
            <ContactForm />
          </div>
        </div>
      </section>
      <div className="pb-20"><div className="container-x"><HelpLines compact /></div></div>
      {site.map_embed && (
        <section className="h-[420px] w-full">
          <iframe title="Map" src={site.map_embed} className="h-full w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        </section>
      )}
    </>
  )
}

export function NotFound() {
  useTitle('Page not found')
  return (
    <section className="grid min-h-[70vh] place-items-center px-4 pt-24 text-center">
      <div>
        <p className="font-display text-9xl italic text-forest-300">404</p>
        <h1 className="mt-4 font-display text-4xl">This path has grown over.</h1>
        <p className="mt-3 text-ink-500">The page you are looking for doesn&apos;t exist or has moved.</p>
        <Link to="/" className="btn-primary mt-8">Back to home</Link>
      </div>
    </section>
  )
}
