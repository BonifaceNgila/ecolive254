export function formatDate(value) {
  if (!value) return ''
  const d = new Date(value.replace(' ', 'T'))
  if (isNaN(d)) return value
  return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' })
}

export const POST_CATEGORIES = [
  { value: 'news', label: 'News' },
  { value: 'story', label: 'Impact Story' },
  { value: 'event', label: 'Event' },
]
export const categoryLabel = (v) => POST_CATEGORIES.find((c) => c.value === v)?.label || v

export function telLink(phone = '') { return `tel:${phone.replace(/[^+\d]/g, '')}` }
export function waLink(phone = '', text = '') {
  const n = phone.replace(/[^\d]/g, '').replace(/^0/, '254')
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

/** "just now", "5 min ago", "3 days ago"… for UTC 'YYYY-MM-DD HH:MM:SS' timestamps from the API. */
export function timeAgo(value) {
  if (!value) return ''
  const d = new Date(`${value.replace(' ', 'T')}Z`)
  if (isNaN(d)) return value
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000)
  if (s < 60) return 'just now'
  const steps = [[60, 'min'], [24, 'hour'], [30, 'day'], [12, 'month']]
  let n = s / 60
  for (const [size, unit] of steps) {
    if (n < size) { const v = Math.floor(n); return `${v} ${unit}${v === 1 ? '' : 's'} ago` }
    n /= size
  }
  const y = Math.floor(n)
  return `${y} year${y === 1 ? '' : 's'} ago`
}
