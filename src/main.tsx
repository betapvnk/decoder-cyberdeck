import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { applyStandaloneClass, watchStandaloneClass } from './pwa'
import { initProgress } from './hooks/useProgress'

applyStandaloneClass()
watchStandaloneClass()
initProgress()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
