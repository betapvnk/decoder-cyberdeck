import { copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

function normalizeBase(value: string | undefined): string {
  const raw = (value ?? '/').trim() || '/'
  if (raw === '/') return '/'
  const withLead = raw.startsWith('/') ? raw : `/${raw}`
  return withLead.endsWith('/') ? withLead : `${withLead}/`
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const base = normalizeBase(process.env.VITE_BASE || env.VITE_BASE || '/')

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.svg',
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'icons/icon-192.png',
          'icons/icon-512.png',
          'icons/icon-512-maskable.png',
        ],
        manifest: {
          name: 'Decoder Cyberdeck',
          short_name: 'Decoder',
          description: 'Vertical CRT-style green phosphor cyberdeck interface.',
          theme_color: '#000000',
          background_color: '#000000',
          display: 'standalone',
          display_override: ['fullscreen', 'standalone'],
          orientation: 'portrait',
          start_url: './',
          scope: './',
          id: './',
          lang: 'en',
          categories: ['utilities', 'entertainment'],
          icons: [
            {
              src: 'icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'icons/icon-512-maskable.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,jpg,webp,ico,woff2,webmanifest}'],
          // Never precache the album audio (~13 MB) or the teaser video: they
          // stream on demand. With no runtime route for /audio/ or /video/,
          // the browser fetches them natively, so Range requests (seeking,
          // iOS playback) hit the network untouched.
          globIgnores: ['audio/**', 'video/**'],
          navigateFallback: 'index.html',
        },
      }),
      {
        name: 'github-pages-404',
        apply: 'build' as const,
        enforce: 'post' as const,
        closeBundle: {
          sequential: true,
          order: 'post' as const,
          handler() {
            const index = resolve('dist/index.html')
            if (existsSync(index)) copyFileSync(index, resolve('dist/404.html'))
          },
        },
      },
    ],
  }
})
