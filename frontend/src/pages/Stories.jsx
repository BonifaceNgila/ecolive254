import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, UserRound, Facebook, MessageCircle, Newspaper } from 'lucide-react'
import { useFetch } from '../lib/useFetch'
import { POST_CATEGORIES, categoryLabel, formatDate, waLink } from '../lib/format'
import { PostCard } from '../components/Cards'
import { ErrorState, Img, Loading, PageHero, RichText, useTitle } from '../components/ui'
import { EmbedFrame } from '../components/Embed'
import { parseEmbed } from '../lib/embeds'
import { ct, plain } from '../lib/colorText'

export function Stories() {
  useTitle('Stories & News')
  const [params, setParams] = useSearchParams()
  const category = params.get('category') || ''
  const page = Number(params.get('page') || 1)
  const { data, loading } = useFetch(`posts?limit=9&page=${page}${category ? `&category=${category}` : ''}`)

  const go = (next) => setParams(Object.fromEntries(Object.entries({ category, page, ...next }).filter(([, v]) => v && v !== 1)))

  const items = data?.items || []
  const [lead, ...others] = page === 1 && !category ? items : [null, ...items]
  return (
    <>
      <PageHero eyebrow="Journal" title="Notes from the field." text="News, events and stories from our conservation work across Kenya." />
      <section className="pb-24">
        <div className="container-x">
          <div className="mb-12 flex flex-wrap gap-2">
            {[{ value: '', label: 'Everything' }, ...POST_CATEGORIES].map((c) => (
              <button key={c.value} onClick={() => go({ category: c.value, page: 1 })} className={`chip ${category === c.value ? 'chip-on' : ''}`}>{c.label}</button>
            ))}
          </div>
          {loading ? <Loading /> : items.length ? (
            <>
              {lead && (
                <Link to={`/stories/${lead.slug}`} className="group mb-20 grid items-center gap-10 lg:grid-cols-[1.3fr_1fr]">
                  <div className="leaf relative aspect-[16/10] overflow-hidden bg-forest-900">
                    <Img src={lead.image} alt="" icon={Newspaper} className="h-full w-full transition duration-700 group-hover:scale-105" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-coast-600">Latest · {categoryLabel(lead.category)} · <span className="text-ink-500">{formatDate(lead.published_at)}</span></p>
                    <h2 className="mt-4 font-display text-3xl leading-tight transition group-hover:text-forest-600 sm:text-5xl">{ct(lead.title)}</h2>
                    <p className="mt-5 text-lg leading-relaxed text-ink-500">{ct(lead.excerpt)}</p>
                    <span className="link-arrow mt-7">Read the story</span>
                  </div>
                </Link>
              )}
              <div className="grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-3">
                {others.map((p) => <PostCard key={p.id} post={p} />)}
              </div>
              {data.pages > 1 && (
                <div className="mt-16 flex justify-center gap-2">
                  {Array.from({ length: data.pages }, (_, i) => i + 1).map((n) => (
                    <button key={n} onClick={() => go({ page: n })} className={`chip h-11 w-11 !px-0 ${n === page ? 'chip-on' : ''}`}>{n}</button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="py-20 text-center text-ink-500">Nothing here yet. Check back soon!</p>
          )}
        </div>
      </section>
    </>
  )
}

export function PostDetail() {
  const { slug } = useParams()
  const { data: post, loading, error } = useFetch(`posts/${slug}`)
  useTitle(post?.title)

  if (loading) return <Loading />
  if (error) return <ErrorState message="We couldn't find that story." />

  const url = window.location.href
  const featured = parseEmbed(post.media_url) // featured video / social post, shown instead of the cover image
  return (
    <>
      <section className="grain bg-paper pb-10 pt-36 lg:pt-44">
        <div className="container-x max-w-4xl">
          <Link to="/stories" className="link-arrow"><ArrowLeft className="h-4 w-4" /> The journal</Link>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-coast-600">{categoryLabel(post.category)}</p>
          <h1 className="display-xl mt-4">{ct(post.title)}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-5 text-sm text-ink-500">
            <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{formatDate(post.published_at)}</span>
            {post.author && <span className="flex items-center gap-1.5"><UserRound className="h-4 w-4" />{post.author}</span>}
          </div>
        </div>
      </section>
      <section className="pb-20">
        <div className="container-x max-w-4xl">
          {featured
            ? <div className="mb-10"><EmbedFrame info={featured} /></div>
            : post.image && <Img src={post.image} alt={plain(post.title)} icon={Newspaper} className="leaf mb-12 aspect-[16/9] w-full" />}
          <RichText html={post.body} />
          <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-forest-900/10 pt-8">
            <span className="text-sm font-semibold text-ink-900">Share:</span>
            <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer" className="btn-ghost py-2"><Facebook className="h-4 w-4" />Facebook</a>
            <a href={waLink('', `${ct(post.title)} ${url}`)} target="_blank" rel="noreferrer" className="btn-ghost py-2"><MessageCircle className="h-4 w-4" />WhatsApp</a>
          </div>
        </div>
      </section>
      {post.related?.length > 0 && (
        <section className="border-t border-forest-900/10 bg-paper-2/50 py-20">
          <div className="container-x">
            <p className="kicker mb-10"><span className="kicker-line" aria-hidden="true" />More from the journal</p>
            <div className="grid gap-x-8 gap-y-12 md:grid-cols-3">
              {post.related.map((p) => <PostCard key={p.id} post={p} />)}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
