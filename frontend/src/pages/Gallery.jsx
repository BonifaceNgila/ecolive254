import { useEffect, useMemo, useState } from 'react'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'
import { useFetch } from '../lib/useFetch'
import { Loading, PageHero, useTitle } from '../components/ui'
import { ct, plain } from '../lib/colorText'

export default function Gallery() {
  useTitle('Gallery')
  const { data, loading } = useFetch('gallery')
  const [album, setAlbum] = useState('All')
  const [open, setOpen] = useState(null)

  const albums = useMemo(() => ['All', ...new Set((data || []).map((g) => g.album || 'General'))], [data])
  const items = (data || []).filter((g) => album === 'All' || (g.album || 'General') === album)

  useEffect(() => {
    if (open === null) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(null)
      if (e.key === 'ArrowRight') setOpen((i) => (i + 1) % items.length)
      if (e.key === 'ArrowLeft') setOpen((i) => (i - 1 + items.length) % items.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, items.length])

  return (
    <>
      <PageHero eyebrow="Gallery" title="Hands in the soil." text="Tree nurseries, planting days, mangroves, gardens and the people behind them." />
      <section className="pb-24">
        <div className="container-x">
          {loading ? (
            <Loading />
          ) : items.length === 0 ? (
            <p className="py-20 text-center text-ink-500">Photos are coming soon.</p>
          ) : (
            <>
              {albums.length > 2 && (
                <div className="mb-10 flex flex-wrap gap-2">
                  {albums.map((a) => (
                    <button key={a} onClick={() => setAlbum(a)} className={`chip ${album === a ? 'chip-on' : ''}`}>
                      {a}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-flow-dense auto-rows-[10rem] grid-cols-2 gap-3 sm:auto-rows-[13rem] md:grid-cols-4">
                {items.map((g, i) => (
                  <button key={g.id} onClick={() => setOpen(i)} aria-label={`View photo${g.title ? `: ${ct(g.title)}` : ''}`}
                    className={`group relative overflow-hidden text-left ${i % 7 === 0 ? 'leaf col-span-2 row-span-2' : i % 7 === 3 ? 'leaf-sm row-span-2' : 'leaf-sm'}`}>
                    <img src={g.image} alt={plain(g.title)} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-950/90 to-transparent p-4 pt-10 text-sm font-semibold text-white opacity-0 transition group-hover:opacity-100">{ct(g.title)}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {open !== null && items[open] && (
        <div role="dialog" aria-modal="true" aria-label="Photo viewer" className="fixed inset-0 z-[60] flex items-center justify-center bg-forest-950/95 p-4" onClick={() => setOpen(null)}>
          <button autoFocus className="absolute right-4 top-4 text-white" aria-label="Close"><X className="h-8 w-8" /></button>
          <button onClick={(e) => { e.stopPropagation(); setOpen((open - 1 + items.length) % items.length) }} className="absolute left-2 p-3 text-white sm:left-6" aria-label="Previous"><ChevronLeft className="h-10 w-10" /></button>
          <figure onClick={(e) => e.stopPropagation()} className="max-h-full max-w-5xl">
            <img src={items[open].image} alt={items[open].title} className="max-h-[80vh] rounded-xl object-contain" />
            {items[open].title && <figcaption className="mt-4 text-center font-display text-lg text-white/85">{items[open].title}</figcaption>}
          </figure>
          <button onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % items.length) }} className="absolute right-2 p-3 text-white sm:right-6" aria-label="Next"><ChevronRight className="h-10 w-10" /></button>
        </div>
      )}
    </>
  )
}
