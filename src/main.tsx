import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { applyStandaloneClass, watchStandaloneClass } from './pwa'
import { initProgress } from './hooks/useProgress'
import { initPlayer } from './lib/player'

applyStandaloneClass()
watchStandaloneClass()
initProgress()
initPlayer()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
