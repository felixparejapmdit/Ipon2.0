import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/** Build date in Manila (YYYY-MM-DD); pre-rendered pages and the browser agree on it when hydrating. */
const BUILD_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date())

const HEAD = /<title>[\s\S]*?<\/title>\s*<meta name="description"[^>]*>/
const ROOT = '<div id="root"></div>'

/**
 * Writes every public page as static HTML (docs/04, docs/13) after the client build and before the service worker
 * lists the files to precache. Uses the server bundle that `npm run build` makes first in dist-ssr/.
 */
function prerender(): Plugin {
  let outDir = ''
  let skip = true
  return {
    name: 'ipon-prerender',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
      skip = Boolean(config.build.ssr)
    },
    writeBundle: {
      sequential: true,
      async handler() {
        if (skip) return
        const server = (await import(pathToFileURL(resolve('dist-ssr/server.js')).href)) as typeof import('./src/public/server')
        const site = (process.env['SITE_URL'] ?? '').replace(/\/+$/, '')
        const template = await readFile(join(outDir, 'index.html'), 'utf8')
        if (!HEAD.test(template) || !template.includes(ROOT)) this.error('index.html no longer has the title, description and empty root that prerendering replaces.')
        for (const page of server.PAGES) {
          const { head, body } = server.render(page.path, site)
          const file = join(outDir, page.path, 'index.html')
          await mkdir(dirname(file), { recursive: true })
          await writeFile(file, template.replace(HEAD, head).replace(ROOT, `<div id="root">${body}</div>`))
        }
        await writeFile(join(outDir, 'robots.txt'), server.robots(site))
        if (site !== '') await writeFile(join(outDir, 'sitemap.xml'), server.sitemap(site, BUILD_DATE))
        else this.warn('SITE_URL is not set: canonical links, social URLs and sitemap.xml were left out.')
      },
    },
  }
}

export default defineConfig({
  // The public site is served from the domain root and the app from /app/ (docs/04, D-031).
  base: '/',
  define: { __IPON_BUILD_DATE__: JSON.stringify(BUILD_DATE) },
  plugins: [
    react(),
    tailwindcss(),
    // Before VitePWA, so the pre-rendered pages exist when the service worker's precache list is made.
    prerender(),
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
        id: '/app/',
        start_url: '/app/',
        scope: '/app/',
        display: 'standalone',
        background_color: '#0a0e1a',
        theme_color: '#0a0e1a',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell, public pages and only the latin/latin-ext font subsets (they include ₱); other scripts load on demand.
        // Icons, favicon and manifest are added by includeAssets and the manifest itself.
        globPatterns: ['**/*.{js,css,html}', '**/*latin*.woff2'],
        cleanupOutdatedCaches: true,
        // Navigations inside the app (sign-in links and ?demo carry query strings) get the app shell; public pages are precached as they are.
        navigateFallback: '/app/index.html',
        navigateFallbackAllowlist: [/^\/app\//],
      },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: { input: { site: resolve('index.html'), app: resolve('app/index.html') } },
  },
  // Project-specific ports instead of Vite's shared defaults (5173/4173), so IPON never collides with other local apps.
  server: { port: 5317, strictPort: true },
  preview: { port: 4317, strictPort: true },
})
