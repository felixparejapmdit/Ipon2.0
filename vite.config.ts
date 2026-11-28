import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relative asset paths: the build works from any sub-path, e.g. GitHub Pages /Ipon2.0/.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // The owner chooses when to reload into a new version, so an update never interrupts a half-entered trade.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'IPON',
        short_name: 'IPON',
        description: 'IPON keeps your PSE portfolio, dividends and net worth private, on your device.',
        lang: 'en-PH',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#0a0e1a',
        theme_color: '#0a0e1a',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell plus only the latin/latin-ext font subsets (they include ₱); other scripts load on demand.
        // Icons, favicon and manifest are added by includeAssets and the manifest itself.
        globPatterns: ['**/*.{js,css,html}', '**/*latin*.woff2'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: { target: 'es2022', sourcemap: true },
  // Project-specific ports instead of Vite's shared defaults (5173/4173), so IPON never collides with other local apps.
  server: { port: 5317, strictPort: true },
  preview: { port: 4317, strictPort: true },
})
