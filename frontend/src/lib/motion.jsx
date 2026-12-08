// Small, dependency-free motion helpers for the public website.
//
// - Elements with a data-reveal attribute fade/slide in when they scroll into view.
//   Variants: data-reveal="up" (default) | "left" | "right" | "zoom" | "fade"; delay with style={{ '--d': '120ms' }}.
// - Motion is skipped entirely (content simply shows) when the visitor prefers reduced motion,
//   or turns on "Stop animations" in the accessibility menu (html.a11y-noanim).
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

export const motionAllowed = () =>
  typeof window !== 'undefined' &&
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches &&
  !document.documentElement.classList.contains('a11y-noanim')

/** Turns on scroll reveals for the whole site. Call once in the layout. */
export function useScrollReveal() {
  const { pathname } = useLocation()
  useEffect(() => {
    const root = document.documentElement
    if (!motionAllowed() || !('IntersectionObserver' in window)) { root.classList.remove('motion-ok'); return }
    root.classList.add('motion-ok')
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
    // Pages without their own data-reveal markup get gentle reveals on their content sections
    // (never the first section, which is the page header).
    const main = document.getElementById('main')
    const auto = main && !main.querySelector('[data-reveal]')
    const AUTO = ['.container-x > *', '.grid > .card', '.grid > a', '.grid > figure', '.grid > button', '.grid > li']
      .map((s) => `section:not(:first-child) ${s}`).join(', ')
    const tag = (node) => {
      if (!auto || !main.contains(node)) return
      const list = node.matches?.(AUTO) ? [node] : []
      node.querySelectorAll?.(AUTO).forEach((n) => list.push(n))
      for (const n of list) {
        if (n.hasAttribute('data-reveal') || n.closest('[data-no-reveal]')) continue
        n.setAttribute('data-reveal', 'up')
        if (n.parentElement?.classList.contains('grid')) n.style.setProperty('--d', `${([...n.parentElement.children].indexOf(n) % 4) * 90}ms`)
      }
    }
    const watch = (node) => {
      if (node.nodeType !== 1) return
      tag(node)
      if (node.matches('[data-reveal]:not(.is-in)')) io.observe(node)
      node.querySelectorAll?.('[data-reveal]:not(.is-in)').forEach((n) => io.observe(n))
    }
    watch(document.body)
    // Content that arrives later (API data) is picked up too
    const mo = new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(watch)))
    mo.observe(document.body, { childList: true, subtree: true })
    // Safety net: never leave content hidden
    const t = setTimeout(() => document.querySelectorAll('[data-reveal]:not(.is-in)').forEach((n) => {
      if (n.getBoundingClientRect().top < window.innerHeight) n.classList.add('is-in')
    }), 2500)
    return () => { io.disconnect(); mo.disconnect(); clearTimeout(t) }
  }, [pathname])
}

/** Thin gradient bar at the top of the page showing how far the visitor has scrolled. */
export function ScrollProgress() {
  const ref = useRef(null)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const h = document.documentElement.scrollHeight - window.innerHeight
      if (ref.current) ref.current.style.transform = `scaleX(${h > 0 ? Math.min(1, window.scrollY / h) : 0})`
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf) }
  }, [])
  return <div ref={ref} aria-hidden="true" className="scroll-progress" />
}

/** "1,200+" counts up from 0 when it scrolls into view. Non-numeric values are shown as they are. */
export function CountUp({ value, duration = 1600 }) {
  const text = String(value ?? '')
  const m = text.match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/)
  const ref = useRef(null)
  const target = m ? parseFloat(m[2].replace(/,/g, '')) : 0
  const decimals = m && m[2].includes('.') ? m[2].split('.')[1].length : 0
  const [shown, setShown] = useState(() => (m && motionAllowed() ? 0 : target))
  useEffect(() => {
    if (!m || !motionAllowed() || !('IntersectionObserver' in window)) { setShown(target); return }
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const start = performance.now()
      const tick = (now) => {
        const p = Math.min(1, (now - start) / duration)
        setShown(target * (1 - Math.pow(1 - p, 3))) // ease-out
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, { threshold: 0.4 })
    if (ref.current) io.observe(ref.current)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!m) return <span>{text}</span>
  // Keep the original style: "2022" stays 2022, "1,200" keeps its comma
  const n = shown.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: m[2].includes(',') })
  return (
    <span ref={ref} aria-label={text}>
      <span aria-hidden="true">{m[1]}{n}{m[3]}</span>
    </span>
  )
}

/** Endless horizontal ticker. Children are rendered twice so the loop is seamless. */
export function Marquee({ children, speed = 40, className = '', reverse = false }) {
  return (
    <div className={`marquee group ${className}`}>
      <div className={`marquee-track ${reverse ? 'marquee-reverse' : ''}`} style={{ '--speed': `${speed}s` }}>
        <div className="marquee-group">{children}</div>
        <div className="marquee-group" aria-hidden="true">{children}</div>
      </div>
    </div>
  )
}
