/**
 * Generate PWA and favicon PNGs from the locked D logo in public/favicon.svg.
 *
 * Usage: node scripts/generate-icons.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = readFileSync(join(root, 'public/favicon.svg'), 'utf8')

const MARK = extractMark(source)

function extractMark(svg) {
  const withoutChrome = svg
    .replace(/<rect[^>]*fill="#000"[^/]*\/>/i, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<svg[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '')
    .trim()
  if (!withoutChrome) throw new Error('Could not extract logo mark from favicon.svg')
  return withoutChrome
}

function iconSvg(size, padRatio, { glow = true } = {}) {
  const vbW = 837
  const vbH = 924
  const pad = size * padRatio
  const inner = size - pad * 2
  const scale = Math.min(inner / vbW, inner / vbH)
  const w = vbW * scale
  const h = vbH * scale
  const x = (size - w) / 2
  const y = (size - h) / 2
  const blur = Math.max(4, Math.round(size * 0.035))
  const glowLayer = glow
    ? `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale})" filter="url(#phosphor-glow)" opacity="0.95">${MARK}</g>`
    : ''
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <filter id="phosphor-glow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="${blur}" result="blur"/>
      <feColorMatrix in="blur" type="matrix" values="
        0 0 0 0 0.22
        0 0 0 0 1
        0 0 0 0 0.08
        0 0 0 0.85 0" result="tint"/>
      <feMerge>
        <feMergeNode in="tint"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <rect width="${size}" height="${size}" fill="#000000"/>
  ${glowLayer}
  <g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale})">${MARK}</g>
</svg>`
}

async function writePng(svg, dest) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'original' },
    background: '#000000',
  })
  const png = resvg.render().asPng()
  const optimized = await sharp(png).png({ compressionLevel: 9 }).toBuffer()
  writeFileSync(dest, optimized)
  console.log(`wrote ${dest} (${optimized.length} bytes)`)
}

mkdirSync(join(root, 'public/icons'), { recursive: true })

const jobs = [
  { file: join(root, 'public/icons/icon-192.png'), size: 192, pad: 0.14, glow: true },
  { file: join(root, 'public/icons/icon-512.png'), size: 512, pad: 0.14, glow: true },
  // Maskable: keep the mark inside the inner 80% safe zone with extra margin.
  { file: join(root, 'public/icons/icon-512-maskable.png'), size: 512, pad: 0.22, glow: true },
  { file: join(root, 'public/apple-touch-icon.png'), size: 180, pad: 0.16, glow: true },
  { file: join(root, 'public/favicon-32x32.png'), size: 32, pad: 0.1, glow: false },
]

for (const job of jobs) {
  await writePng(iconSvg(job.size, job.pad, { glow: job.glow }), job.file)
}

console.log('icons generated from public/favicon.svg')
