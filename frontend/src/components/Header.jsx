import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X, ArrowUpRight, Phone } from 'lucide-react'
import { useSite } from '../lib/site'
import { telLink } from '../lib/format'
import { Logo } from './ui'

export const NAV = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/programs', label: 'Our Work' },
  { to: '/stories', label: 'Journal' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/contact', label: 'Contact' },
]

export default function Header() {
  const { site } = useSite()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { pathname } = useLocation()
  // Over the full-bleed photo on the home page the header starts transparent with light text
  const overHero = pathname === '/' && !scrolled && !open

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60)
    onScroll()
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${overHero ? 'bg-transparent' : 'bg-paper/95 shadow-[0_1px_0_rgba(21,29,18,.08)] backdrop-blur'}`}>
      <div className={`container-x flex items-center justify-between transition-all ${scrolled ? 'h-[4.5rem]' : 'h-24'}`}>
        <Link to="/" aria-label="EcoLive 254 home">
          <Logo site={site} light={overHero} />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'}
              className={({ isActive }) => `group relative py-2 text-[15px] font-semibold transition ${overHero ? 'text-white/85 hover:text-white' : 'text-ink-700 hover:text-forest-700'} ${isActive ? (overHero ? '!text-white' : '!text-forest-800') : ''}`}>
              {({ isActive }) => (
                <>
                  {n.label}
                  <span className={`absolute -bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-sun-400 transition ${isActive ? 'scale-100' : 'scale-0 group-hover:scale-100'}`} aria-hidden="true" />
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {site.phone && (
            <a href={telLink(site.phone)} className={`hidden items-center gap-2 text-sm font-semibold xl:flex ${overHero ? 'text-white/85' : 'text-ink-700'}`}>
              <Phone className="h-4 w-4" aria-hidden="true" />{site.phone}
            </a>
          )}
          <Link to="/get-involved" className={`${overHero ? 'btn-sun' : 'btn-primary'} group hidden !py-2.5 sm:inline-flex xl:ml-4`}>
            Plant with us <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
          <button onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-nav"
            className={`grid h-11 w-11 place-items-center rounded-full lg:hidden ${overHero ? 'text-white hover:bg-white/10' : 'text-forest-900 hover:bg-forest-900/5'}`}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="border-t border-forest-900/10 bg-paper lg:hidden">
          <div className="container-x flex flex-col py-4">
            {NAV.map((n, i) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'}
                className={({ isActive }) => `flex items-baseline gap-4 border-b border-forest-900/10 py-4 font-display text-2xl ${isActive ? 'text-forest-700' : 'text-forest-950'}`}>
                <span className="font-display text-sm italic text-forest-500">0{i + 1}</span>{n.label}
              </NavLink>
            ))}
            <Link to="/get-involved" className="btn-primary mt-5">Plant with us</Link>
          </div>
        </nav>
      )}
    </header>
  )
}
