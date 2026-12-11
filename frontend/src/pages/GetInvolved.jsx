import { TreePine, Handshake, Sprout, Smartphone, Landmark } from 'lucide-react'
import { useSite } from '../lib/site'
import ContactForm from '../components/ContactForm'
import { PageHero, Paragraphs, useTitle } from '../components/ui'
import { ct } from '../lib/colorText'

/** One way to help: numbered heading and list on the left, the form on a white leaf card on the right. */
function Way({ id, num, icon: I, title, text, points, children, tint = '' }) {
  return (
    <section id={id} className={`scroll-mt-28 py-20 lg:py-24 ${tint}`}>
      <div className="container-x grid items-start gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
        <div>
          <p className="flex items-center gap-4">
            <span className="font-display text-5xl text-sun-500">{num}</span>
            <span className="grid h-11 w-11 place-items-center rounded-full bg-forest-700 text-white"><I className="h-5 w-5" aria-hidden="true" /></span>
          </p>
          <h2 className="display-lg mt-5">{title}</h2>
          <p className="mt-5 text-lg leading-relaxed text-ink-500">{text}</p>
          {points && (
            <ul className="mt-8 border-t border-forest-900/10">
              {points.map((t) => (
                <li key={t} className="flex gap-4 border-b border-forest-900/10 py-4 text-ink-700">
                  <Sprout className="mt-0.5 h-5 w-5 shrink-0 text-forest-500" aria-hidden="true" />{t}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="leaf-r bg-white p-8 shadow-card ring-1 ring-forest-900/10 sm:p-10">{children}</div>
      </div>
    </section>
  )
}

export default function GetInvolved() {
  useTitle('Get Involved')
  const { involve, site } = useSite()
  const hasMpesa = involve.mpesa_paybill || involve.mpesa_till

  return (
    <>
      <PageHero eyebrow="Get involved" title="Every action counts." text={involve.intro} />

      <Way id="volunteer" num="01" icon={TreePine} title="Plant with us" text={involve.volunteer_text}
        points={['Join tree planting days with schools and communities', 'Help at our youth-run seedling nurseries', 'Take part in mangrove restoration on the coast', 'Share your skills in media, design, research or fundraising']}>
        <h3 className="mb-6 font-display text-2xl">Volunteer sign-up</h3>
        <ContactForm type="volunteer" compact messageLabel="How would you like to help? (skills, availability)" submitLabel="Sign me up" />
      </Way>

      <Way id="partner" num="02" icon={Handshake} title="Partner with us" text={involve.partner_text} tint="bg-paper-2/60"
        points={['Fund or co-design a restoration project', 'Supply seedlings, tools or nursery materials', 'Bring tree planting and environmental clubs to your school', 'Share expertise in forestry, agriculture or climate']}>
        <h3 className="mb-6 font-display text-2xl">Partnership enquiry</h3>
        <ContactForm type="partner" subjectLabel="Organisation" messageLabel="Tell us about your organisation and idea" submitLabel="Send enquiry" />
      </Way>

      <section id="donate" className="contours scroll-mt-28 bg-forest-900 py-20 text-white lg:py-24">
        <div className="container-x">
          <div className="max-w-2xl">
            <p className="flex items-center gap-4">
              <span className="font-display text-5xl text-sun-400">03</span>
              <span className="grid h-11 w-11 place-items-center rounded-full bg-coast-600 text-white"><Sprout className="h-5 w-5" aria-hidden="true" /></span>
            </p>
            <h2 className="display-lg mt-5 !text-white">Support the work</h2>
            <p className="mt-5 text-lg leading-relaxed text-white/75">{ct(involve.donate_text)}</p>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            <div className="leaf bg-white/[0.06] p-8 ring-1 ring-white/15">
              <p className="flex items-center gap-3 font-display text-2xl"><Smartphone className="h-6 w-6 text-sun-400" aria-hidden="true" />M-Pesa</p>
              {hasMpesa ? (
                <dl className="mt-6 divide-y divide-white/10 border-y border-white/10">
                  {involve.mpesa_paybill && <Row k="Paybill number" v={involve.mpesa_paybill} />}
                  {involve.mpesa_account && <Row k="Account number" v={involve.mpesa_account} />}
                  {involve.mpesa_till && <Row k="Till number (Buy Goods)" v={involve.mpesa_till} />}
                </dl>
              ) : (
                <p className="mt-6 text-white/70">M-Pesa details coming soon. Call us on <a href={`tel:${(site.phone || '').replace(/\s/g, '')}`} className="font-semibold text-sun-400">{site.phone || site.email}</a> to give or buy seedlings today.</p>
              )}
            </div>
            <div className="leaf-r bg-white/[0.06] p-8 ring-1 ring-white/15">
              <p className="flex items-center gap-3 font-display text-2xl"><Landmark className="h-6 w-6 text-sun-400" aria-hidden="true" />Bank transfer</p>
              <div className="mt-6 space-y-1 text-white/80">
                {involve.bank_details ? <Paragraphs text={involve.bank_details} /> : <p className="text-white/70">Bank details are available on request. Please contact us.</p>}
              </div>
            </div>
          </div>
          <p className="mt-10 text-sm text-white/60">Want a receipt, or to give in kind? <a href="/contact" className="font-semibold text-sun-400">Get in touch</a>.</p>
        </div>
      </section>
    </>
  )
}

function Row({ k, v }) {
  return (
    <div className="flex items-center justify-between py-3">
      <dt className="text-sm text-white/60">{k}</dt>
      <dd className="font-display text-xl font-semibold text-white">{v}</dd>
    </div>
  )
}
