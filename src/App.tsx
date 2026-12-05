/* Shared app shell: locked header and toolbar are rendered once here. */
import type { ComponentType } from 'react'
import { Header } from './components/Header'
import { Toolbar } from './components/Toolbar'
import { useHashRoute } from './hooks/useHashRoute'
import { Logs } from './screens/Logs'
import { Oracle } from './screens/Oracle'
import { Scope } from './screens/Scope'
import { Spectrum } from './screens/Spectrum'
import { Sys } from './screens/Sys'
import { Terminal } from './screens/Terminal'
import { Tools } from './screens/Tools'
import type { ScreenId } from './nav'

const SCREENS: Record<ScreenId, ComponentType> = {
  terminal: Terminal,
  tools: Tools,
  oracle: Oracle,
  logs: Logs,
  sys: Sys,
  scope: Scope,
  spectrum: Spectrum,
}

export default function App() {
  const [screen, navigate] = useHashRoute()
  const Screen = SCREENS[screen]

  return (
    <div className="stage">
      <div className="deck" data-screen={screen}>
        <Header />
        <main className="deck-body">
          <Screen />
        </main>
        <Toolbar active={screen} onNavigate={navigate} />
        <div className="crt-overlay" aria-hidden="true" />
        <div className="crt-raster" aria-hidden="true" />
      </div>
    </div>
  )
}
