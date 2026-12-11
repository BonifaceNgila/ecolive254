import { Link } from 'react-router-dom'
import { useSite } from '../lib/site'
import { Loading, PageHero, Paragraphs, useTitle } from '../components/ui'
import { HelpLines } from '../components/Support'
import { ct, plain } from '../lib/colorText'

const PAGES = {
  privacy: { title: 'Privacy Policy', eyebrow: 'Your information', text: 'How we collect, use and protect your personal information.' },
  safeguarding: { title: 'Safeguarding', eyebrow: 'Keeping people safe', text: 'Our commitment to the safety and wellbeing of every child, young person and community member we work with.' },
}

// Paragraphs that start with "Heading. text" show the heading in bold
function Section({ text }) {
  return text.split(/\n{2,}/).filter(Boolean).map((p, i) => {
    const m = p.match(/^([A-Z][A-Za-z' -]{2,50})\.\s+(.+)$/s)
    if (!m || m[1].trim().split(/\s+/).length > 6) return <p key={i}>{ct(p)}</p>
    return <div key={i}><h2 className="!mb-2 !mt-8 text-xl">{ct(m[1])}</h2><Paragraphs text={m[2]} /></div>
  })
}

export default function PolicyPage({ kind }) {
  const page = PAGES[kind]
  useTitle(page.title)
  const { loaded, policies } = useSite()
  const text = policies[kind] || ''
  const updated = policies.updated ? new Date(`${policies.updated}T00:00:00`) : null
  return (
    <>
      <PageHero eyebrow={page.eyebrow} title={plain(page.title)} text={page.text} />
      <section className="pb-24">
        <div className="container-x max-w-3xl">
          {!loaded ? <Loading className="py-10" /> : text ? (
            <article className="prose prose-lg max-w-none prose-headings:font-display prose-headings:font-extrabold prose-headings:text-ink-900 prose-p:text-ink-700 prose-li:text-ink-700 prose-strong:text-coast-600">
              <Section text={text} />
              {updated && !isNaN(updated) && <p className="text-sm text-ink-500">Last updated: {updated.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
            </article>
          ) : (
            <p className="text-ink-500">This page is being prepared. Please <Link to="/contact" className="font-semibold text-brand-600">contact us</Link> with any questions.</p>
          )}
          {kind === 'safeguarding' && <div className="mt-12"><HelpLines compact /></div>}
        </div>
      </section>
    </>
  )
}
