import { Link } from 'react-router-dom'
import { ArrowUpRight, UserRound, Mountain, Sprout, Waves, Fish } from 'lucide-react'
import { useSite } from '../lib/site'
import { useFetch } from '../lib/useFetch'
import { Img, PageHero, Paragraphs, SectionHeading, useTitle } from '../components/ui'
import { ct, plain } from '../lib/colorText'

// The Source-to-Sea chain, drawn as a simple journey from the hills to the ocean
const S2S = [
  { icon: Mountain, label: 'Hilltop forests' },
  { icon: Sprout, label: 'Farms & nurseries' },
  { icon: Waves, label: 'Rivers' },
  { icon: Fish, label: 'Mangroves & sea' },
]

export default function About() {
  useTitle('About Us')
  const { about, stats } = useSite()
  const { data: team } = useFetch('team')
  const [lead, ...rest] = (about.story || '').split(/\n{2,}/).filter(Boolean)

  return (
    <>
      <PageHero eyebrow="About us" title="Stewards of the earth, rooted in community." text={about.intro} image={about.image} />

      {/* Story: lead paragraph as a pull quote, the rest as columns */}
      <section className="py-24">
        <div className="container-x grid gap-14 lg:grid-cols-[0.9fr_1.4fr]">
          <div>
            <p className="kicker"><span className="kicker-num">01</span><span className="kicker-line" aria-hidden="true" />Our story</p>
            <p className="mt-6 font-sans text-2xl font-semibold !leading-snug text-coast-600 sm:text-3xl">
              <span className="accent">“</span>{ct(lead)}<span className="accent">”</span>
            </p>
          </div>
          <div className="space-y-5 text-lg leading-relaxed text-ink-700 lg:columns-2 lg:gap-10 lg:space-y-0 [&>p]:mb-5 [&>p]:break-inside-avoid">
            <Paragraphs text={rest.join('\n\n')} />
          </div>
        </div>
      </section>

      {/* Source to sea */}
      <section className="contours bg-forest-900 py-20 text-white">
        <div className="container-x">
          <SectionHeading light num="02" eyebrow="How we think" title="Source" accent="to sea." text="The health of our hilltop forests and inland farms decides the health of our rivers and coastal mangroves. So we work across the whole chain." />
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {S2S.map((s, i) => (
              <li key={s.label} data-reveal="up" style={{ '--d': `${i * 100}ms` }} className="relative flex items-center gap-4 rounded-full border border-white/15 px-5 py-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-coast-600 text-white"><s.icon className="h-5 w-5" aria-hidden="true" /></span>
                <span><span className="block font-display text-sm text-white/50">0{i + 1}</span><span className="font-semibold">{ct(s.label)}</span></span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Mission & vision */}
      <section className="py-24">
        <div className="container-x">
        <div className="grid gap-px overflow-hidden rounded-[2rem] bg-forest-900/10 ring-1 ring-forest-900/10 md:grid-cols-2">
          {[['Our mission', about.mission], ['Our vision', about.vision]].map(([k, t], i) => (
            <div key={k} className="bg-paper p-10 lg:p-14">
              <p className="font-display text-lg text-forest-500">0{i + 1}</p>
              <h2 className="mt-3 font-display text-3xl">{k}</h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-700">{ct(t)}</p>
            </div>
          ))}
        </div>
        </div>
      </section>

      {about.values?.length > 0 && (
        <section className="pb-24">
          <div className="container-x">
            <SectionHeading num="03" eyebrow="What guides us" title="Our" accent="values." />
            <ol className="border-t border-forest-900/10">
              {about.values.map((v, i) => (
                <li key={i} data-reveal="up" className="grid gap-3 border-b border-forest-900/10 py-8 md:grid-cols-[5rem_1fr_1.4fr] md:items-baseline">
                  <span className="font-display text-3xl text-sun-500">0{i + 1}</span>
                  <h3 className="font-display text-2xl">{ct(v.title)}</h3>
                  <p className="text-lg text-ink-500">{ct(v.text)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {stats.length > 0 && (
        <section className="border-y border-forest-900/10 bg-paper-2/60">
          <div className="container-x grid grid-cols-2 lg:grid-cols-4">
            {stats.map((s, i) => (
              <div key={i} className={`border-forest-900/10 px-4 py-10 sm:px-8 ${i % 2 ? 'border-l' : ''} ${i > 1 ? 'border-t lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}>
                <p className="font-display text-5xl font-semibold text-forest-800">{ct(s.value)}</p>
                <p className="mt-3 text-sm text-ink-500">{ct(s.label)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {team?.length > 0 && (
        <section className="py-24">
          <div className="container-x">
            <SectionHeading num="04" eyebrow="The people" title="Meet" accent="the team." />
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
              {team.map((m, i) => (
                <div key={m.id}>
                  {m.photo
                    ? <Img src={m.photo} alt={plain(m.name)} icon={UserRound} className={`${i % 2 ? 'leaf-r' : 'leaf'} aspect-[4/5] w-full`} />
                    : <span aria-hidden="true" className={`${i % 2 ? 'leaf-r' : 'leaf'} contours grid aspect-[4/5] w-full place-items-center bg-forest-800 font-display text-5xl text-white`}>{m.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>}
                  <h3 className="mt-5 font-display text-xl">{ct(m.name)}</h3>
                  <p className="text-sm font-bold uppercase tracking-[0.14em] text-coast-600">{ct(m.role)}</p>
                  {m.bio && <p className="mt-2 text-sm text-ink-500">{ct(m.bio)}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="py-20">
        <div className="container-x flex flex-col items-start justify-between gap-6 border-t border-forest-900/10 pt-12 md:flex-row md:items-center">
          <p className="font-display text-3xl">Ready to get your hands in the soil?</p>
          <Link to="/get-involved" className="btn-primary group">Join us <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>
        </div>
      </section>
    </>
  )
}
