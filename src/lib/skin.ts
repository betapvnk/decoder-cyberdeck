import type { SkinId } from '../data/album'

/** Deck skins swap the phosphor CSS variables on <html data-skin>. Layout never changes. */

let cachedRgb: [number, number, number] | null = null

export function applySkin(skin: SkinId): void {
  const root = document.documentElement
  if (skin === 'phosphor') delete root.dataset.skin
  else root.dataset.skin = skin
  cachedRgb = null
}

/** Current phosphor colour for canvas drawing, read from --phosphor-rgb. */
export function phosphorRgba(alpha = 1): string {
  if (!cachedRgb) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--phosphor-rgb').trim()
    const parts = raw.split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n))
    cachedRgb = parts.length >= 3 ? [parts[0]!, parts[1]!, parts[2]!] : [57, 255, 20]
  }
  const [r, g, b] = cachedRgb
  return `rgba(${r},${g},${b},${alpha})`
}
