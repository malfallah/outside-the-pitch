import '@fontsource-variable/hanken-grotesk/wght.css'
import '@fontsource-variable/sofia-sans-extra-condensed/wght.css'
import './styles/base.css'
import './styles/components.css'
import './styles/pages.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { refreshSeason } from './lib/liveSeason'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

void refreshSeason()
