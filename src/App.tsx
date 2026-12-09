/* Shared app shell: locked header and toolbar are rendered once here. */
import type { ComponentType } from 'react'
import { CrtFilter } from './components/CrtFilter'
import { UpdateNotice } from './components/UpdateNotice'
import { Header } from './components/Header'
import { Toolbar } from './components/Toolbar'
import { NowPlaying } from './components/NowPlaying'
import { DayComplete } from './components/DayComplete'
import { FirstRunIntro } from './components/FirstRunIntro'
import { DeckRouteProvider, useDeckRoute } from './hooks/useDeckRoute'
import { Logs } from './screens/Logs'
import { Oracle } from './screens/Oracle'
import { Transmissions } from './screens/Transmissions'
import { Sys } from './screens/Sys'
import { Terminal } from './screens/Terminal'
import { Tools } from './screens/Tools'
import { Games } from './screens/Games'
import { toolbarFor, type ScreenId } from './nav'

const SCREENS: Record<ScreenId, ComponentType> = {
  terminal: Terminal,
  tools: Tools,
  oracle: Oracle,
  logs: Logs,
  sys: Sys,
  transmissions: Transmissions,
  games: Games,
}

function Deck() {
  const { screen, navigate } = useDeckRoute()
  const Screen = SCREENS[screen]

  return (
    <div className="stage">
      <div className="deck" data-screen={screen}>
        <Header />
        <div className="deck-body-wrap">
          <main className="deck-body">
            <Screen />
            <NowPlaying />
          </main>
          <DayComplete />
          <FirstRunIntro />
        </div>
        <Toolbar active={toolbarFor(screen)} onNavigate={navigate} />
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
