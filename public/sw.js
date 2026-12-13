// Minimal service worker: app-shell caching so The Central opens instantly and offline.
const CACHE = 'central-v2'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './manifest.json', './icon.svg'])))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return // never cache background images / external APIs
  if (url.pathname.startsWith('/api/')) return // live data: always straight from the server (the app falls back to its own local copy)

  // Stale-while-revalidate; navigations fall back to the cached shell when offline.
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request)
      const network = fetch(request)
        .then((res) => {
          if (res.ok) cache.put(request, res.clone())
          return res
        })
        .catch(() => cached || (request.mode === 'navigate' ? cache.match('./') : Response.error()))
      return cached || network
    }),
  )
})
