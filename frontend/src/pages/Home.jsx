import { Link } from 'react-router-dom'
import { ArrowUpRight, ArrowRight, MapPin, Quote, Users, Handshake, Sprout, TreePine } from 'lucide-react'
import { useFetch } from '../lib/useFetch'
import { useSite } from '../lib/site'
import { Icon } from '../lib/icons'
import { CountUp } from '../lib/motion'
import { ProgramCard, PostCard, PostRow } from '../components/Cards'
import { Img, SectionHeading, Loading, useTitle } from '../components/ui'
import { HelpLines } from '../components/Support'
import { ct, plain, hasColor } from '../lib/colorText'

/** "From hilltop forests to coastal mangroves, everything is connected." → the part after the comma in the highlight colour.
 *  If the editor has coloured words themselves (CMS colour tools), their colours are used instead. */
function HeroTitle({ text = '' }) {
  if (hasColor(text)) return <h1 className="fade-up font-display text-[2.6rem] font-semibold leading-[1.02] tracking-tight !text-white sm:text-6xl lg:text-[5.2rem]" style={{ '--d': '150ms' }}>{ct(text)}</h1>
  const i = text.indexOf(',')
  const [a, b] = i > 0 ? [text.slice(0, i + 1), text.slice(i + 1)] : [text, '']
  return (
    <h1 className="fade-up font-display text-[2.6rem] font-semibold leading-[1.02] tracking-tight !text-white sm:text-6xl lg:text-[5.2rem]" style={{ '--d': '150ms' }}>
      {a}{b && <span className="font-normal text-sun-400">{b}</span>}
    </h1>
  )
}

export default function Home() {
  useTitle()
  const { site, hero, stats, about, involve, campaign } = useSite()
  const { data, loading } = useFetch('home')
  const posts = data?.posts || []
  const gallery = data?.gallery || []

  return (
    <>
      {/* HERO: full-bleed photo */}
      <section className="relative isolate flex min-h-[100svh] items-end overflow-hidden bg-forest-950">
        {hero.image
          ? <img src={hero.image} alt="" className="hero-zoom absolute inset-0 -z-10 h-full w-full object-cover" />
          : <div className="contours absolute inset-0 -z-10" aria-hidden="true" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-forest-950 via-forest-950/55 to-forest-950/30" aria-hidden="true" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-forest-950/70 to-transparent" aria-hidden="true" />

        <div className="container-x grid w-full items-end gap-10 pb-16 pt-40 lg:grid-cols-[1.5fr_1fr] lg:pb-24">
          <div>
            {hero.eyebrow && (
              <p className="fade-up kicker !text-sun-400"><span className="kicker-line" aria-hidden="true" />{ct(hero.eyebrow)}</p>
            )}
            <div className="mt-6"><HeroTitle text={hero.title} /></div>
            <p className="fade-up mt-7 max-w-xl text-lg leading-relaxed text-white/80" style={{ '--d': '350ms' }}>{ct(hero.subtitle)}</p>
            <div className="fade-up mt-9 flex flex-wrap items-center gap-4" style={{ '--d': '500ms' }}>
              <Link to="/get-involved" className="btn-sun group px-7 py-3.5 text-base">
                {hero.primary_cta || 'Get Involved'} <ArrowUpRight className="h-5 w-5 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
              <Link to="/programs" className="group inline-flex items-center gap-2 font-bold text-white underline decoration-white/30 decoration-2 underline-offset-8 hover:decoration-sun-400">
                {hero.secondary_cta || 'Our work'} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </Link>
            </div>
          </div>

          {/* Field note card */}
          <aside className="fade-up hidden justify-self-end lg:block" style={{ '--d': '650ms' }} aria-label="Field note">
            <div className="leaf-r w-80 bg-paper/95 p-6 shadow-2xl backdrop-blur">
              <p className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[0.24em] text-coast-600">
                Field note <span className="flex items-center gap-1 font-semibold normal-case tracking-normal text-ink-500"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{plain(site.address || 'Kenya').split(',').slice(0, 2).join(',')}</span>
              </p>
              {stats[0] && (
                <p className="mt-4 font-display text-6xl font-semibold leading-none text-forest-800"><CountUp value={stats[0].value} /></p>
              )}
              {stats[0] && <p className="mt-2 text-sm text-ink-700">{stats[0].label}</p>}
              <div className="rule my-5" />
              <p className="flex items-center gap-3 text-sm text-ink-500">
                <Sprout className="h-5 w-5 shrink-0 text-forest-500" aria-hidden="true" /> Tree nurseries · school planting · mangroves
              </p>
            </div>
          </aside>
        </div>
      </section>

      {/* 01 WHO WE ARE */}
      <section className="grain relative py-24 lg:py-32">
        <div className="container-x">
          <p className="kicker" data-reveal><span className="kicker-num">01</span><span className="kicker-line" aria-hidden="true" />Who we are</p>
          <p data-reveal className="mt-8 max-w-5xl font-sans text-[1.75rem] font-medium !leading-[1.35] text-forest-700 sm:text-[2.1rem] lg:text-[2.5rem]">
            {ct(about.intro)}
          </p>
          <div className="mt-16 grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
            <div className="relative" data-reveal="left">
              <Img src={about.image} alt="Ecolive Kenya meeting with community members" icon={Users} className="leaf aspect-[5/4] w-full shadow-xl" />
              <span className="absolute -right-5 -top-5 hidden h-24 w-24 place-items-center rounded-full bg-coast-600 text-center font-display text-sm font-semibold leading-tight text-white sm:grid">Source<br />to sea</span>
            </div>
            <div data-reveal="right">
              <dl className="divide-y divide-forest-900/10 border-y border-forest-900/10">
                {[['Our mission', about.mission], ['Our vision', about.vision]].filter(([, t]) => t).map(([k, t], i) => (
                  <div key={k} className="grid gap-2 py-7 sm:grid-cols-[9rem_1fr]">
                    <dt className="font-display text-lg text-forest-500">0{i + 1}. {k}</dt>
                    <dd className="text-lg leading-relaxed text-ink-700">{ct(t)}</dd>
                  </div>
                ))}
              </dl>
              <Link to="/about" className="link-arrow mt-8">Read our story <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>
      </section>

      {/* LEDGER */}
      {stats.length > 0 && (
        <section className="border-y border-forest-900/10 bg-paper-2/60">
          <div className="container-x grid grid-cols-2 lg:grid-cols-4">
            {stats.map((s, i) => (
              <div key={i} data-reveal="up" style={{ '--d': `${i * 100}ms` }} className={`border-forest-900/10 px-4 py-10 sm:px-8 ${i % 2 ? 'border-l' : ''} ${i > 1 ? 'border-t lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}>
                <p className="font-display text-5xl font-semibold text-forest-800 sm:text-6xl">{hasColor(s.value) ? ct(s.value) : <CountUp value={s.value} />}</p>
                <p className="mt-3 max-w-[16rem] text-sm leading-snug text-ink-500">{ct(s.label)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? <Loading className="py-24" /> : (
        <>
          {/* 02 OUR WORK */}
          {data?.programs?.length > 0 && (
            <section className="py-24 lg:py-32">
              <div className="container-x">
                <div className="flex flex-wrap items-end justify-between gap-6" data-reveal>
                  <SectionHeading num="02" eyebrow="Our work" title="From seed" accent="to forest, farm and shore." className="mb-0" />
                  <Link to="/programs" className="link-arrow">All our work <ArrowRight className="h-4 w-4" /></Link>
                </div>
              </div>
              <div className="mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-6 sm:px-6 lg:px-[max(2rem,calc((100vw-80rem)/2+2rem))] [scrollbar-width:thin]">
                {data.programs.map((p, i) => (
                  <div key={p.id} className="w-[82%] shrink-0 snap-start sm:w-[46%] lg:w-[31%]" data-reveal="up" style={{ '--d': `${(i % 3) * 100}ms` }}>
                    <ProgramCard p={p} index={i} />
                  </div>
                ))}
              </div>
            </section>
          )}

          <CampaignSection campaign={campaign} />

          {/* 03 JOURNAL */}
          {posts.length > 0 && (
            <section className="py-24 lg:py-32">
              <div className="container-x">
                <div className="flex flex-wrap items-end justify-between gap-6" data-reveal>
                  <SectionHeading num="03" eyebrow="Journal" title="Notes" accent="from the field." className="mb-0" />
                  <Link to="/stories" className="link-arrow">Read the journal <ArrowRight className="h-4 w-4" /></Link>
                </div>
                <div className="mt-12 grid gap-12 lg:grid-cols-[1.15fr_1fr]">
                  <div data-reveal="left"><PostCard post={posts[0]} /></div>
                  <div data-reveal="right" className="border-t border-forest-900/10">
                    {posts.slice(1, 5).map((p) => <PostRow key={p.id} post={p} />)}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* TESTIMONIALS (only when added in the CMS) */}
          {data?.testimonials?.length > 0 && (
            <section className="bg-paper-2/60 py-24">
              <div className="container-x grid gap-10 md:grid-cols-2">
                {data.testimonials.map((t) => (
                  <figure key={t.id} data-reveal="up" className="leaf bg-white/70 p-8 ring-1 ring-forest-900/10">
                    <Quote className="h-8 w-8 text-sun-500" aria-hidden="true" />
                    <blockquote className="mt-4 font-display text-xl leading-relaxed text-forest-950">“{ct(t.quote)}”</blockquote>
                    <figcaption className="mt-5 text-sm"><span className="font-bold text-forest-900">{ct(t.name)}</span>{t.role && <span className="text-ink-500"> · {ct(t.role)}</span>}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {/* 04 IN PICTURES (photo mosaic) */}
          {gallery.length >= 5 && (
            <section className="bg-forest-950 py-24 lg:py-32">
              <div className="container-x">
                <div className="flex flex-wrap items-end justify-between gap-6" data-reveal>
                  <SectionHeading light num="04" eyebrow="In pictures" title="Hands" accent="in the soil." className="mb-0" />
                  <Link to="/gallery" className="inline-flex items-center gap-2 text-sm font-bold text-white underline decoration-white/30 decoration-2 underline-offset-[6px] hover:decoration-sun-400">Open the gallery <ArrowRight className="h-4 w-4" /></Link>
                </div>
                <div className="mt-12 grid auto-rows-[9rem] grid-cols-2 gap-3 sm:auto-rows-[11rem] md:grid-cols-4">
                  {gallery.slice(0, 7).map((g, i) => (
                    <Link key={g.id} to="/gallery" data-reveal="zoom" style={{ '--d': `${(i % 4) * 80}ms` }}
                      className={`group relative overflow-hidden ${['leaf md:col-span-2 md:row-span-2', 'leaf-sm', 'leaf-sm', 'leaf-sm md:row-span-2', 'leaf-sm', 'leaf-sm md:col-span-2', 'leaf-sm'][i]}`}>
                      <img src={g.image} alt={plain(g.title)} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-950/90 to-transparent p-4 pt-10 text-sm font-semibold text-white opacity-0 transition group-hover:opacity-100">{ct(g.title)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 05 GET INVOLVED */}
          <section className="py-24 lg:py-32">
            <div className="container-x">
              <div data-reveal><SectionHeading num="05" eyebrow="Get involved" title="Every action" accent="counts." text={involve.intro} /></div>
              <div className="grid gap-px overflow-hidden rounded-[2rem] bg-forest-900/10 ring-1 ring-forest-900/10 md:grid-cols-3">
                {[
                  { icon: TreePine, title: 'Volunteer', text: involve.volunteer_text, to: '/get-involved#volunteer', cta: 'Join a planting day' },
                  { icon: Handshake, title: 'Partner', text: involve.partner_text, to: '/get-involved#partner', cta: 'Work with us' },
                  { icon: Sprout, title: 'Support', text: involve.donate_text, to: '/get-involved#donate', cta: 'Give or buy seedlings' },
                ].map((c, i) => (
                  <Link key={c.title} to={c.to} data-reveal="up" style={{ '--d': `${i * 110}ms` }} className="group flex flex-col bg-paper p-8 transition hover:bg-white lg:p-10">
                    <span className="flex items-center justify-between">
                      <span className="font-display text-sm text-forest-500">0{i + 1}</span>
                      <c.icon className="h-7 w-7 text-forest-600 transition group-hover:rotate-6 group-hover:text-sun-500" aria-hidden="true" />
                    </span>
                    <h3 className="mt-8 font-display text-3xl">{ct(c.title)}</h3>
                    <p className="mt-3 flex-1 text-ink-500">{ct(c.text)}</p>
                    <span className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-forest-800">{c.cta} <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* PARTNERS */}
          {data?.partners?.length > 0 && (
            <section className="border-t border-forest-900/10 py-14">
              <div className="container-x flex flex-col gap-6 lg:flex-row lg:items-center">
                <p className="kicker shrink-0 lg:w-56"><span className="kicker-line" aria-hidden="true" />Working alongside</p>
                <ul className="flex flex-wrap items-center gap-x-8 gap-y-4">
                  {data.partners.map((p) => {
                    const inner = p.logo
                      ? <img src={p.logo} alt={plain(p.name)} className="h-12 w-auto object-contain opacity-80 grayscale transition hover:opacity-100 hover:grayscale-0" />
                      : <span className="font-display text-lg text-forest-900 transition hover:text-forest-600">{ct(p.name)}</span>
                    return <li key={p.id}>{p.url ? <a href={p.url} target="_blank" rel="noreferrer">{inner}</a> : inner}</li>
                  })}
                </ul>
              </div>
            </section>
          )}
        </>
      )}

      <div className="px-4 pb-16"><div className="container-x"><HelpLines compact /></div></div>
    </>
  )
}

/** Current campaign (Pages & Settings → Campaign): dark contour section, photo cut as a leaf, numbered pillars. */
function CampaignSection({ campaign: c }) {
  if (!c?.enabled || !c.title) return null
  const pillars = (c.pillars || []).filter((p) => p.title)
  const external = /^https?:\/\//.test(c.cta_link || '')
  const cta = c.cta_label && c.cta_link && (
    external
      ? <a href={c.cta_link} target="_blank" rel="noreferrer" className="btn-sun group mt-10">{ct(c.cta_label)} <ArrowUpRight className="h-4 w-4" /></a>
      : <Link to={c.cta_link} className="btn-sun group mt-10">{ct(c.cta_label)} <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>
  )
  return (
    <section aria-labelledby="campaign-title" className="contours relative overflow-hidden bg-forest-900 py-24 text-white lg:py-32">
      <div className="container-x grid items-start gap-14 lg:grid-cols-[1fr_1.1fr]">
        {c.image && (
          <div className="relative lg:sticky lg:top-28" data-reveal="left">
            <img src={c.image} alt={c.image_alt || ''} loading="lazy" className="leaf aspect-[4/5] w-full object-cover shadow-2xl" />
            {c.hashtag && <span className="absolute -bottom-6 right-8 rounded-full bg-coast-600 px-5 py-3 font-display text-lg font-semibold text-white shadow-xl">{ct(c.hashtag)}</span>}
          </div>
        )}
        <div data-reveal="right">
          {c.eyebrow && <p className="kicker !text-sun-400"><span className="kicker-line" aria-hidden="true" />{ct(c.eyebrow)}</p>}
          <h2 id="campaign-title" className="display-lg mt-5 !text-white">{ct(c.title)}</h2>
          {c.goal && <p className="mt-6 text-lg leading-relaxed text-white/75">{ct(c.goal)}</p>}
          {pillars.length > 0 && (
            <>
              <p className="mt-12 text-xs font-extrabold uppercase tracking-[0.24em] text-white/50">{c.commitment_title || 'How we get there'}</p>
              <ol className="mt-4 divide-y divide-white/10 border-y border-white/10">
                {pillars.map((p, i) => (
                  <li key={i} className="group grid grid-cols-[3rem_1fr_auto] items-start gap-4 py-6">
                    <span className="font-display text-2xl text-sun-400">0{i + 1}</span>
                    <span>
                      <span className="block font-display text-xl font-semibold text-white">{ct(p.title)}</span>
                      <span className="mt-1 block text-white/65">{ct(p.text)}</span>
                    </span>
                    <Icon name={p.icon} className="mt-1 h-6 w-6 text-sun-400 transition group-hover:text-white" aria-hidden="true" />
                  </li>
                ))}
              </ol>
            </>
          )}
          {cta}
        </div>
      </div>
    </section>
  )
}
