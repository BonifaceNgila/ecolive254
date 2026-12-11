import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import Header from './Header'
import Footer from './Footer'
import { QuickExit } from './Support'
import { ScrollProgress, useScrollReveal } from '../lib/motion'
import { useSite } from '../lib/site'
import { waLink } from '../lib/format'

export default function Layout() {
  const { pathname, hash } = useLocation()
  const { site } = useSite()
  useScrollReveal()

  useEffect(() => {
    if (hash) setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' }), 200)
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <a href="#main" className="skip-link">Skip to main content</a>
      <ScrollProgress />
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <div key={pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
      <Footer />
      <QuickExit />
      {site.whatsapp && (
        <a
          href={waLink(site.whatsapp, 'Hello Ecolive Kenya!')}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat on WhatsApp"
          className="fixed bottom-5 right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-forest-700 hover:bg-forest-800 text-white shadow-lg transition hover:scale-110"
        >
          <MessageCircle className="h-7 w-7" />
        </a>
      )}
    </div>
  )
}
