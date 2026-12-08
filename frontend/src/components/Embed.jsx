import { Download, ExternalLink } from 'lucide-react'

export const EMBED_ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen'

/** Size of the player box for an embed (fixed height or aspect ratio, optional max width). */
export const embedBoxStyle = (info) => ({
  maxWidth: info.maxWidth ? `${info.maxWidth}px` : undefined,
  ...(info.height ? { height: `${info.height}px` } : { aspectRatio: info.aspect || '16/9' }),
})

/**
 * A social post / video / document player from parseEmbed(). `interactive={false}` makes it a
 * click-through preview (used inside the editor so clicks select the block instead of playing it).
 */
export function EmbedFrame({ info, interactive = true, caption = true }) {
  if (!info) return null
  return (
    <figure className="not-prose my-8">
      <div className="mx-auto w-full overflow-hidden rounded-2xl bg-forest-50 ring-1 ring-forest-100" style={embedBoxStyle(info)}>
        <iframe
          src={info.src} title={`${info.provider} content`} loading="lazy" allow={EMBED_ALLOW} allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin" className={`h-full w-full border-0 ${interactive ? '' : 'pointer-events-none'}`}
        />
      </div>
      {caption && (
        <figcaption className="mx-auto mt-2 flex flex-wrap justify-center gap-4 text-sm" style={{ maxWidth: info.maxWidth ? `${info.maxWidth}px` : undefined }}>
          {info.download ? (
            <a href={info.url} download className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:underline"><Download className="h-4 w-4" />Download PDF</a>
          ) : (
            <a href={info.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-ink-500 hover:text-brand-600">
              <ExternalLink className="h-3.5 w-3.5" />View on {info.provider}
            </a>
          )}
        </figcaption>
      )}
    </figure>
  )
}
