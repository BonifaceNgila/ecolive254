import { useEffect, useMemo } from 'react'
import { renderRichText } from '../lib/richtext'
import { Leaf, Loader2 } from 'lucide-react'

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | EcoLive 254` : 'EcoLive 254 – Conserving nature, improving livelihoods in Kenya'
  }, [title])
}

// The official ECO-LIVE logo. Until frontend/public/images/ecolive/logo.png exists, the SVG mark is shown.
export const LOGO_MARK = '/images/ecolive/logo.png'
export const LOGO_FALLBACK = '/images/ecolive/logo-mark.svg'
export const logoFallback = (e) => { if (!e.currentTarget.src.endsWith(LOGO_FALLBACK)) e.currentTarget.src = LOGO_FALLBACK }

/** Wordmark in the logo's style: bold uppercase "ECO-LIVE" + "254". Shared by the site and the CMS. */
export function Wordmark({ light = false, sub = 'Kenya', small = false }) {
  return (
    <span className="leading-none">
      <span className={`flex items-baseline gap-1 font-caps font-extrabold uppercase tracking-tight ${small ? 'text-lg' : 'text-[1.35rem]'}`}>
        <span className={light ? 'text-white' : 'text-forest-700'}>Eco-Live</span>
        <span className={`font-caps text-[0.8em] font-extrabold normal-case ${light ? 'text-sun-400' : 'text-coast-600'}`}>254</span>
      </span>
      <span className={`mt-1 block text-[9.5px] font-bold uppercase tracking-[0.3em] ${light ? 'text-white/60' : 'text-ink-500'}`}>{sub}</span>
    </span>
  )
}

export function Logo({ site = {}, light = false }) {
  return (
    <span className="flex items-center gap-3">
      <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1 ring-forest-900/10">
        <img src={site.logo || LOGO_MARK} onError={logoFallback} alt="" className="h-full w-full object-contain p-0.5" />
      </span>
      <span className="sr-only">{site.name || 'EcoLive 254'}</span>
      <span aria-hidden="true"><Wordmark light={light} /></span>
    </span>
  )
}

/** Image with a branded placeholder when no image has been uploaded yet. */
export function Img({ src, alt = '', className = '', icon: IconC = Leaf }) {
  if (src) return <img src={src} alt={alt} loading="lazy" className={`object-cover ${className}`} />
  return (
    <div className={`contours relative grid place-items-center overflow-hidden bg-forest-800 ${className}`} role="img" aria-label={alt}>
      <IconC className="relative h-12 w-12 text-white/70" />
    </div>
  )
}

/** Editorial section label: "01 — Who we are", then a bold title. `accent` is shown in the brand green after the title. */
export function SectionHeading({ eyebrow, num, title, accent, text, center = false, light = false, className = 'mb-12' }) {
  return (
    <div className={`${center ? 'mx-auto text-center' : ''} max-w-3xl ${className}`}>
      {eyebrow && (
        <p className={`kicker ${center ? 'justify-center' : ''} ${light ? '!text-sun-400' : ''}`}>
          {num && <span className={`kicker-num ${light ? '!text-white/60' : ''}`}>{num}</span>}
          <span className="kicker-line" aria-hidden="true" />
          {eyebrow}
        </p>
      )}
      <h2 className={`display-lg mt-4 ${light ? '!text-white' : ''}`}>
        {title}{accent && <> <span className={`accent ${light ? '!text-forest-300' : ''}`}>{accent}</span></>}
      </h2>
      {text && <p className={`mt-5 text-lg leading-relaxed ${light ? 'text-white/75' : 'text-ink-500'}`}>{text}</p>}
    </div>
  )
}

/** Inner-page header: paper background, big serif title, optional photo cut as a leaf. */
export function PageHero({ title, text, eyebrow, image }) {
  return (
    <section className="grain relative overflow-hidden bg-paper pb-16 pt-36 lg:pb-20 lg:pt-44">
      <div className="leaves absolute inset-0 opacity-60 [mask-image:linear-gradient(to_left,#000,transparent_60%)]" aria-hidden="true" />
      <div className={`container-x relative grid items-end gap-10 ${image ? 'lg:grid-cols-[1.25fr_1fr]' : ''}`}>
        <div className="fade-up">
          {eyebrow && (
            <p className="kicker"><span className="kicker-line" aria-hidden="true" />{eyebrow}</p>
          )}
          <h1 className="display-xl mt-5 max-w-4xl">{title}</h1>
          {text && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-500">{text}</p>}
        </div>
        {image && (
          <div className="fade-up relative hidden lg:block" style={{ '--d': '150ms' }}>
            <img src={image} alt="" className="leaf aspect-[4/3] w-full object-cover shadow-xl" />
            <span className="absolute -bottom-4 -left-4 h-16 w-16 rounded-full bg-sun-400" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="container-x relative mt-14"><div className="rule" /></div>
    </section>
  )
}

/** Story / page content: sanitised, with embeds, documents and media turned into players and cards. */
export function RichText({ html, className = '' }) {
  const safe = useMemo(() => renderRichText(html), [html])
  return (
    <div
      className={`rich-text prose prose-lg max-w-none prose-headings:font-display prose-headings:font-extrabold prose-headings:text-ink-900 prose-p:text-ink-700 prose-li:text-ink-700 prose-blockquote:text-coast-600 prose-blockquote:border-coast-500 prose-a:text-forest-700 prose-a:decoration-sun-400 prose-strong:text-coast-600 prose-img:rounded-[1.5rem_0.4rem_1.5rem_0.4rem] prose-li:marker:text-forest-500 ${className}`}
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  )
}

export function Loading({ className = 'py-40' }) {
  return (
    <div className={`grid place-items-center ${className}`}>
      <Loader2 className="h-8 w-8 animate-spin text-forest-600" />
    </div>
  )
}

export function ErrorState({ message = 'Something went wrong loading this page.' }) {
  return <div className="container-x py-40 text-center text-ink-500">{message}</div>
}

export function Paragraphs({ text = '', className = '' }) {
  return text
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((p, i) => (
      <p key={i} className={className}>
        {p}
      </p>
    ))
}
