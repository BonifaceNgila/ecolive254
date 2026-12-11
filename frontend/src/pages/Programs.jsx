import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Sprout } from 'lucide-react'
import { useFetch } from '../lib/useFetch'
import { Icon } from '../lib/icons'
import { ErrorState, Img, Loading, PageHero, RichText, useTitle } from '../components/ui'
import { ct, plain } from '../lib/colorText'

export function Programs() {
  useTitle('Our Work')
  const { data, loading } = useFetch('programs')
  return (
    <>
      <PageHero eyebrow="Our work" title="From seed to forest, farm and shore." text="Community-driven conservation with rural communities in Kenya’s arid and semi-arid lands, from youth tree nurseries to restored land and shores." />
      <section className="pb-24 pt-8">
        <div className="container-x">
          {loading ? <Loading /> : (
            <div className="space-y-20 lg:space-y-28">
              {data?.map((p, i) => (
                <article key={p.id} data-reveal="up" className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
                  <Link to={`/programs/${p.slug}`} className={`group relative block overflow-hidden ${i % 2 ? 'leaf-r lg:order-2' : 'leaf'}`}>
                    <Img src={p.image} alt="" className="aspect-[4/3] w-full transition duration-700 group-hover:scale-105" />
                  </Link>
                  <div>
                    <p className="flex items-center gap-4">
                      <span className="font-display text-5xl text-sun-500">{String(i + 1).padStart(2, '0')}</span>
                      <span className="grid h-11 w-11 place-items-center rounded-full bg-forest-700 text-white"><Icon name={p.icon} className="h-5 w-5" /></span>
                    </p>
                    <h2 className="mt-5 font-display text-3xl sm:text-4xl">{ct(p.title)}</h2>
                    <p className="mt-4 text-lg leading-relaxed text-ink-500">{ct(p.summary)}</p>
                    <Link to={`/programs/${p.slug}`} className="link-arrow mt-7">Read more <ArrowUpRight className="h-4 w-4" /></Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  )
}

export function ProgramDetail() {
  const { slug } = useParams()
  const { data: p, loading, error } = useFetch(`programs/${slug}`)
  const { data: all } = useFetch('programs')
  useTitle(p?.title)

  if (loading) return <Loading />
  if (error) return <ErrorState message="We couldn't find that program." />

  const others = all?.filter((x) => x.slug !== slug) || []
  return (
    <>
      <PageHero eyebrow="Our work" title={plain(p.title)} text={p.summary} image={p.image} />
      <section className="py-16">
        <div className="container-x grid gap-14 lg:grid-cols-[1fr_340px]">
          <article className="max-w-3xl">
            <RichText html={p.body} />
            <Link to="/programs" className="link-arrow mt-12"><ArrowLeft className="h-4 w-4" /> All our work</Link>
          </article>
          <aside className="space-y-8 lg:sticky lg:top-28 lg:self-start">
            <div className="leaf-r contours bg-forest-900 p-8 text-white">
              <Sprout className="h-8 w-8 text-sun-400" aria-hidden="true" />
              <p className="mt-4 font-display text-2xl leading-snug">Help this work grow.</p>
              <p className="mt-2 text-sm text-white/70">Plant with us, buy seedlings or support the program.</p>
              <Link to="/get-involved" className="btn-sun mt-6 w-full">Get involved</Link>
            </div>
            {others.length > 0 && (
              <div>
                <p className="kicker"><span className="kicker-line" aria-hidden="true" />More of our work</p>
                <ul className="mt-4 border-t border-forest-900/10">
                  {others.map((x) => (
                    <li key={x.id}>
                      <Link to={`/programs/${x.slug}`} className="group flex items-center gap-3 border-b border-forest-900/10 py-3.5 text-sm font-semibold text-forest-950 hover:text-forest-600">
                        <Icon name={x.icon} className="h-4 w-4 shrink-0 text-forest-500" />
                        <span className="flex-1">{ct(x.title)}</span>
                        <ArrowUpRight className="h-4 w-4 text-forest-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </section>
    </>
  )
}
