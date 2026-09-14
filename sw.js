// Manila Ledger — Progressive Web App Service Worker
const CACHE_NAME = 'manila-ledger-v1';

// Core assets required for the app shell to work offline
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=IBM+Plex+Mono:ital,wght@0,400;0,500;0,600&display=swap'
];

// Domains/APIs that must always be fetched live over the network
const LIVE_API_HOSTS = [
  'phisix-api.appspot.com',
  'phisix-api2.appspot.com',
  'phisix-api3.appspot.com',
  'phisix-api4.appspot.com',
  'edge.pse.com.ph',
  'api.allorigins.win',
  'api.codetabs.com',
  'docs.google.com',
  'api.anthropic.com'
];

// Installation: Precache app shell
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      // Add assets safely so single failure (e.g. offline CDN) doesn't break installation
      for (const asset of PRECACHE_ASSETS) {
        try {
          await cache.add(asset);
        } catch (err) {
          console.warn('[SW] Could not precache:', asset, err);
        }
      }
    }).then(() => self.skipWaiting())
  );
});

// Activation: Clean up old caches and claim clients immediately
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event: Apply appropriate caching strategies
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 1. Always pass live financial APIs and AI endpoints directly to network
  if (LIVE_API_HOSTS.some(host => url.hostname.includes(host))) {
    return; // default network behavior
  }

  // 2. Navigation requests (HTML pages): Network-first with cache fallback
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match('./index.html') || await caches.match('./');
          if (cached) return cached;
          return new Response('Offline — Manila Ledger requires an internet connection on first load.', {
            headers: { 'Content-Type': 'text/plain' }
          });
        })
    );
    return;
  }

  // 3. Static assets (fonts, icons, CDN scripts, stylesheets): Cache-first with network fallback
  event.respondWith(
    caches.match(req).then(cachedResponse => {
      if (cachedResponse) {
        // Fetch fresh copy in background for fonts and CDN scripts
        if (url.origin !== self.location.origin) {
          fetch(req).then(networkResponse => {
            if (networkResponse && networkResponse.ok) {
              caches.open(CACHE_NAME).then(cache => cache.put(req, networkResponse));
            }
          }).catch(() => {});
        }
        return cachedResponse;
      }

      return fetch(req).then(networkResponse => {
        if (!networkResponse || !networkResponse.ok || networkResponse.type === 'opaque') {
          return networkResponse;
        }
        const copy = networkResponse.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        return networkResponse;
      });
    })
  );
});
