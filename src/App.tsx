/* Shared app shell: locked header and toolbar are rendered once here. */
import type { ComponentType } from 'react'
import { CrtFilter } from './components/CrtFilter'
import { UpdateNotice } from './components/UpdateNotice'
import { Header } from './components/Header'
import { Toolbar } from './components/Toolbar'
import { NowPlaying } from './components/NowPlaying'
import { DeckRouteProvider, useDeckRoute } from './hooks/useDeckRoute'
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

function Deck() {
  const { screen, navigate } = useDeckRoute()
  const Screen = SCREENS[screen]

  return (
    <div className="stage">
      <div className="deck" data-screen={screen}>
        <Header />
        <main className="deck-body">
          <Screen />
          <NowPlaying />
        </main>
        <Toolbar active={screen} onNavigate={navigate} />
        <CrtFilter />
        <UpdateNotice />
      </div>
    </div>
  )
}

export default function App() {
  return (
    <DeckRouteProvider>
      <Deck />
    </DeckRouteProvider>
  )
}
