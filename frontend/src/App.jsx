import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import Home from './pages/Home'
import About from './pages/About'
import { Programs, ProgramDetail } from './pages/Programs'
import { Stories, PostDetail } from './pages/Stories'
import Gallery from './pages/Gallery'
import GetInvolved from './pages/GetInvolved'
import { Contact, NotFound } from './pages/Contact'
import PolicyPage from './pages/Policy'

// The admin CMS is loaded only when someone visits /admin
const AdminApp = lazy(() => import('./admin/AdminApp'))

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Suspense fallback={<Loading className="min-h-screen" />}><AdminApp /></Suspense>} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="programs" element={<Programs />} />
        <Route path="programs/:slug" element={<ProgramDetail />} />
        <Route path="stories" element={<Stories />} />
        <Route path="stories/:slug" element={<PostDetail />} />
        <Route path="gallery" element={<Gallery />} />
        <Route path="get-involved" element={<GetInvolved />} />
        <Route path="contact" element={<Contact />} />
        <Route path="privacy" element={<PolicyPage kind="privacy" />} />
        <Route path="safeguarding" element={<PolicyPage kind="safeguarding" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
