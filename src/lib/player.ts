/**
 * App-level TRANSMISSIONS player.
 *
 * Audible output comes straight from ONE plain HTMLAudioElement owned here, outside React,
 * so it survives route changes. There is deliberately NO AudioContext / createMediaElementSource
 * in the output path: iOS suspends an AudioContext when the screen locks, which would mute the
 * element. The visualizer is procedural (see vizBars) and never touches playback.
 *
 * Nothing in here pauses on visibilitychange. Auto-advance sets src and calls play() inside the
 * `ended` handler, which keeps working in the background. Lock-screen controls use Media Session.
 */
import { useSyncExternalStore } from 'react'
import { TRACKS, type Track } from '../data/album'
import { creditListen, getProgress } from '../hooks/useProgress'
import { listenDelta } from './progress'
import { STORAGE_KEYS, readStored, writeStored } from '../hooks/usePersistentState'
import { logEvent } from '../hooks/useEvents'
import { nextIndex, restoreIndex, REPEAT_MODES, type RepeatMode } from './playlist'

export type PlayerState = {
  index: number
  playing: boolean
  time: number
  duration: number
  /** True once the audio element has reported a finite duration (loadedmetadata). */
  durationReady: boolean
  repeat: RepeatMode
  /** True once the user has pressed play this session (drives the NOW PLAYING strip). */
  started: boolean
  error: string | null
}

type Saved = { id: string | null; time: number; repeat: RepeatMode }

let audio: HTMLAudioElement | null = null
let ready = false
let state: PlayerState = { index: 0, playing: false, time: 0, duration: TRACKS[0]?.durationSec ?? 0, durationReady: false, repeat: 'all', started: false, error: null }
const listeners = new Set<() => void>()
let lastEmit = 0
let lastSave = 0
let lastPos = 0
let pendingSeek: number | null = null
let lastMediaTime: number | null = null
let lastWall = 0
let seeking = false

function noteMediaTime(t: number, wall = Date.now()): void {
  lastMediaTime = t
  lastWall = wall
}

function creditPlayback(nextTime: number): void {
  const a = audio
  if (!a || !isTrackPlayable(state.index)) {
    noteMediaTime(nextTime)
    return
  }
  const wall = Date.now()
  const sec = listenDelta({
    prevTime: lastMediaTime,
    nextTime,
    wallSec: lastWall ? ((wall - lastWall) / 1000) * (a.playbackRate || 1) : 0,
    playing: !a.paused && !a.ended,
    seeking,
  })
  noteMediaTime(nextTime, wall)
  if (sec > 0) creditListen(sec)
}


function emit(force = true): void {
  const now = performance.now()
  if (!force && now - lastEmit < 200) return
  lastEmit = now
  state = { ...state }
  listeners.forEach((fn) => fn())
}

function patch(next: Partial<PlayerState>, force = true): void {
  state = { ...state, ...next }
  emit(force)
}

export function trackUrl(track: Track): string {
  return `${import.meta.env.BASE_URL}${track.src}`
}

/** Media Session artwork: `art/elara.webp` → `art/elara-256.jpg` and `art/elara-512.jpg`. */
function artUrl(track: Track, size: number): string {
  const base = track.art.replace(/\.(webp|jpe?g|png)$/i, '')
  return new URL(`${import.meta.env.BASE_URL}${base}-${size}.jpg`, window.location.href).href
}

export function unlockedIds(): readonly string[] {
  return getProgress().unlocked
}

export function isTrackPlayable(index: number): boolean {
  const t = TRACKS[index]
  return !!t && unlockedIds().includes(t.id)
}

function save(force = false): void {
  const now = Date.now()
  if (!force && now - lastSave < 2000) return
  lastSave = now
  const a = audio
  const saved: Saved = { id: TRACKS[state.index]?.id ?? null, time: a ? Math.floor(a.currentTime) : 0, repeat: state.repeat }
  writeStored(STORAGE_KEYS.player, saved)
}

function positionState(): void {
  const a = audio
  if (!a || !('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return
  const duration = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : state.duration
  if (!duration) return
  try {
    navigator.mediaSession.setPositionState({
      duration,
      playbackRate: a.playbackRate || 1,
      position: Math.min(Math.max(0, a.currentTime), duration),
    })
  } catch {
    /* some browsers reject odd values */
  }
}

function updateMetadata(): void {
  if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return
  const t = TRACKS[state.index]
  if (!t) return
  navigator.mediaSession.metadata = new MediaMetadata({
    title: t.title,
    artist: t.artist,
    album: t.album,
    artwork: [256, 512].map((s) => ({ src: artUrl(t, s), sizes: `${s}x${s}`, type: 'image/jpeg' })),
  })
}

function load(index: number): void {
  const a = audio!
  const t = TRACKS[index]!
  state = { ...state, index, time: 0, duration: t.durationSec, durationReady: false, error: null }
  a.src = trackUrl(t)
  noteMediaTime(0)
  updateMetadata()
  emit()
}

function onEnded(): void {
  const a = audio!
  const n = nextIndex(TRACKS, unlockedIds(), state.index, 1, state.repeat, true)
  if (n == null) {
    patch({ playing: false, time: 0 })
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'
    save(true)
    return
  }
  if (n === state.index) {
    a.currentTime = 0
    void a.play().catch(() => {})
    return
  }
  // Set src and play() right here so it keeps going with the screen locked.
  load(n)
  void a.play().catch((err) => patch({ playing: false, error: friendly(err) }))
  save(true)
}

let lastPlayLog: { id: string; at: number } | null = null

/** One LOGS line per listen: a new track, or the same one again after a 10 minute gap. */
function logPlay(): void {
  const t = TRACKS[state.index]
  if (!t) return
  const now = Date.now()
  if (lastPlayLog && lastPlayLog.id === t.id && now - lastPlayLog.at < 10 * 60_000) return
  lastPlayLog = { id: t.id, at: now }
  logEvent('track', `PLAYED · ${t.title.toUpperCase()}`, { t: now })
}

function friendly(err: unknown): string {
  const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : ''
  if (name === 'NotAllowedError') return 'Tap PLAY to start. Your browser needs a tap before it will play sound.'
  if (name === 'NotSupportedError') return 'This browser could not play that file.'
  return 'Playback hiccup. Tap PLAY to try again.'
}

function setupMediaSession(): void {
  if (!('mediaSession' in navigator)) return
  const ms = navigator.mediaSession
  const set = (action: MediaSessionAction, fn: MediaSessionActionHandler) => {
    try {
      ms.setActionHandler(action, fn)
    } catch {
      /* unsupported action */
    }
  }
  set('play', () => void play())
  set('pause', () => pause())
  set('previoustrack', () => void prev())
  set('nexttrack', () => void next())
  set('seekto', (d) => {
    if (d.seekTime != null) seek(d.seekTime)
  })
  set('seekbackward', (d) => seekBy(-(d.seekOffset ?? 10)))
  set('seekforward', (d) => seekBy(d.seekOffset ?? 10))
  set('stop', () => {
    pause()
    seek(0)
  })
}

export function initPlayer(): void {
  if (ready || typeof document === 'undefined') return
  ready = true
  const a = document.createElement('audio')
  a.preload = 'metadata'
  a.setAttribute('playsinline', '')
  a.setAttribute('webkit-playsinline', '')
  a.style.display = 'none'
  a.dataset.role = 'decoder-player'
  document.body.appendChild(a)
  audio = a

  a.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(a.duration) && a.duration > 0) {
      state = { ...state, duration: a.duration, durationReady: true }
    }
    if (pendingSeek != null) {
      a.currentTime = Math.min(pendingSeek, Math.max(0, a.duration - 1))
      pendingSeek = null
    }
    emit()
    positionState()
  })
  a.addEventListener('durationchange', () => {
    if (Number.isFinite(a.duration) && a.duration > 0) patch({ duration: a.duration, durationReady: true }, false)
  })
  a.addEventListener('timeupdate', () => {
    creditPlayback(a.currentTime)
    state = { ...state, time: a.currentTime }
    emit(false)
    save()
    const now = performance.now()
    if (now - lastPos > 1000) {
      lastPos = now
      positionState()
    }
  })
  a.addEventListener('seeking', () => {
    seeking = true
  })
  a.addEventListener('seeked', () => {
    seeking = false
    noteMediaTime(a.currentTime)
    patch({ time: a.currentTime })
    positionState()
  })
  a.addEventListener('play', () => {
    noteMediaTime(a.currentTime)
    logPlay()
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'
    patch({ playing: true, started: true, error: null })
    positionState()
  })
  a.addEventListener('pause', () => {
    if (!a.ended) creditPlayback(a.currentTime)
    if (a.ended) return
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'
    patch({ playing: false })
    save(true)
  })
  a.addEventListener('ended', onEnded)
  a.addEventListener('error', () => patch({ playing: false, error: 'Could not load this track. Check your connection and try again.' }))
  // The page going to the background must never touch playback; just resync what the UI shows.
  document.addEventListener('visibilitychange', () => {
    if (!audio) return
    if (!document.hidden) {
      creditPlayback(audio.currentTime)
      patch({ time: audio.currentTime, playing: !audio.paused })
    } else {
      creditPlayback(audio.currentTime)
    }
  })

  const saved = readStored<Partial<Saved>>(STORAGE_KEYS.player, {})
  const repeat = REPEAT_MODES.includes(saved.repeat as RepeatMode) ? (saved.repeat as RepeatMode) : 'all'
  state = { ...state, repeat }
  const idx = restoreIndex(TRACKS, unlockedIds(), typeof saved.id === 'string' ? saved.id : null)
  if (idx != null) {
    load(idx)
    if (saved.id === TRACKS[idx]!.id && typeof saved.time === 'number' && saved.time > 1) {
      pendingSeek = saved.time
      state = { ...state, time: saved.time }
    }
  }
  setupMediaSession()
  updateMetadata()
}

// ---------- controls ----------

export type PlayResult = { ok: boolean; reason?: string }

export async function playIndex(index: number): Promise<PlayResult> {
  if (!audio) initPlayer()
  const t = TRACKS[index]
  if (!t) return { ok: false, reason: 'no such track' }
  if (!isTrackPlayable(index)) return { ok: false, reason: `TRANSMISSION ${String(index + 1).padStart(2, '0')} is locked: ${t.hint.toLowerCase()}` }
  const a = audio!
  if (index !== state.index || !a.src) load(index)
  try {
    await a.play()
    return { ok: true }
  } catch (err) {
    patch({ playing: false, error: friendly(err) })
    return { ok: false, reason: friendly(err) }
  }
}

export async function play(): Promise<PlayResult> {
  if (!audio) initPlayer()
  const open = isTrackPlayable(state.index) ? state.index : nextIndex(TRACKS, unlockedIds(), state.index, 1, 'all')
  if (open == null) return { ok: false, reason: 'nothing unlocked yet' }
  return playIndex(open)
}

export function pause(): void {
  audio?.pause()
}

export async function toggle(): Promise<PlayResult> {
  if (audio && !audio.paused) {
    pause()
    return { ok: true }
  }
  return play()
}

export async function next(): Promise<PlayResult> {
  const n = nextIndex(TRACKS, unlockedIds(), state.index, 1, state.repeat)
  return n == null ? { ok: false, reason: 'end of the unlocked tracks' } : playIndex(n)
}

export async function prev(): Promise<PlayResult> {
  if (audio && audio.currentTime > 3) {
    audio.currentTime = 0
    return { ok: true }
  }
  const n = nextIndex(TRACKS, unlockedIds(), state.index, -1, state.repeat)
  if (n == null) {
    if (audio) audio.currentTime = 0
    return { ok: true }
  }
  return playIndex(n)
}

export function seek(sec: number): void {
  const a = audio
  if (!a) return
  const max = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : state.duration
  a.currentTime = Math.min(Math.max(0, sec), Math.max(0, max - 0.05))
}

export function seekBy(delta: number): void {
  if (audio) seek(audio.currentTime + delta)
}

export function cycleRepeat(): void {
  const next = REPEAT_MODES[(REPEAT_MODES.indexOf(state.repeat) + 1) % REPEAT_MODES.length]!
  patch({ repeat: next })
  save(true)
}

export function getPlayerState(): PlayerState {
  return state
}

/** For tests and diagnostics. */
export function getAudioElement(): HTMLAudioElement | null {
  return audio
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function usePlayer(): PlayerState {
  return useSyncExternalStore(subscribe, getPlayerState, getPlayerState)
}
