import { Link } from 'react-router-dom'
import { ArrowUpRight, Newspaper, Play } from 'lucide-react'
import { Icon } from '../lib/icons'
import { formatDate, categoryLabel } from '../lib/format'
import { Img } from './ui'
import { parseEmbed } from '../lib/embeds'
import { ct } from '../lib/colorText'

const num = (i) => String(i + 1).padStart(2, '0')

/** Program tile: tall photo, number and title over a soft shade. */
export function ProgramCard({ p, index = 0 }) {
  return (
    <Link to={`/programs/${p.slug}`} className={`group relative flex w-full flex-col overflow-hidden bg-forest-900 ${index % 2 ? 'leaf-r' : 'leaf'}`}>
      <Img src={p.image} alt="" className="aspect-[4/5] w-full transition duration-700 group-hover:scale-105" />
      <span className="absolute inset-0 bg-gradient-to-t from-forest-950/95 via-forest-950/35 to-transparent" aria-hidden="true" />
      <span className="absolute left-5 top-5 grid h-11 w-11 place-items-center rounded-full bg-paper/90 text-forest-700 backdrop-blur"><Icon name={p.icon} className="h-5 w-5" /></span>
      <span className="absolute inset-x-0 bottom-0 p-6">
        <span className="font-caps text-sm font-extrabold text-coast-600">{num(index)}</span>
        <span className="mt-1 block font-display text-2xl font-semibold leading-tight text-white">{ct(p.title)}</span>
        <span className="mt-3 line-clamp-2 block text-sm text-white/75">{ct(p.summary)}</span>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-white">
          Explore <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </span>
    </Link>
  )
}

/** Journal entry: photo, date line and serif title. */
export function PostCard({ post }) {
  const media = parseEmbed(post.media_url)
  return (
    <Link to={`/stories/${post.slug}`} className="group flex w-full flex-col">
      <div className="leaf-sm relative aspect-[4/3] overflow-hidden bg-forest-900">
        <Img src={post.image || media?.thumb} alt="" icon={Newspaper} className="h-full w-full transition duration-700 group-hover:scale-105" />
        {media && (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-forest-950/80 py-1 pl-1.5 pr-3 text-xs font-bold text-white backdrop-blur">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-coast-600 text-white"><Play className="h-3 w-3 fill-current" aria-hidden="true" /></span>
            {media.provider === 'PDF' ? 'Document' : media.provider}
          </span>
        )}
      </div>
      <p className="mt-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-coast-600">
        {categoryLabel(post.category)}<span className="h-px w-6 bg-current opacity-40" aria-hidden="true" /><span className="text-ink-500">{formatDate(post.published_at)}</span>
      </p>
      <h3 className="mt-3 font-display text-xl font-semibold leading-snug transition group-hover:text-forest-600">{ct(post.title)}</h3>
      <p className="mt-2 line-clamp-2 text-sm text-ink-500">{ct(post.excerpt)}</p>
    </Link>
  )
}

/** Compact journal row: date column, title, arrow. */
export function PostRow({ post }) {
  return (
    <Link to={`/stories/${post.slug}`} className="group grid grid-cols-[5.5rem_1fr_auto] items-center gap-5 border-b border-forest-900/10 py-5">
      <span className="leaf-sm block aspect-square overflow-hidden bg-forest-900">
        <Img src={post.image} alt="" icon={Newspaper} className="h-full w-full transition duration-500 group-hover:scale-110" />
      </span>
      <span>
        <span className="text-xs font-bold uppercase tracking-[0.18em] text-coast-600">{formatDate(post.published_at)}</span>
        <span className="mt-1 block font-display text-lg font-semibold leading-snug text-forest-950 transition group-hover:text-forest-600">{ct(post.title)}</span>
      </span>
      <ArrowUpRight className="h-5 w-5 text-forest-500 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
    </Link>
  )
}
