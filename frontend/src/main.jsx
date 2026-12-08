import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { SiteProvider } from './lib/site'
import App from './App'
import AccessibilityWidget from './components/AccessibilityWidget'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SiteProvider>
        <App />
        <AccessibilityWidget />
      </SiteProvider>
    </BrowserRouter>
  </StrictMode>,
)
