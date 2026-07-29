const CACHE = 'civu-v1'
self.addEventListener('install', (e) => { self.skipWaiting() })
self.addEventListener('activate', (e) => { e.waitUntil(clients.claim()) })
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  // Only handle GET for same-origin; skip API to always be fresh
  if (e.request.method !== 'GET') return
  if (url.pathname.startsWith('/api')) return
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(e.request)
      const network = fetch(e.request).then((res) => {
        try { if (res && res.status === 200 && url.origin === self.location.origin) cache.put(e.request, res.clone()) } catch (err) {}
        return res
      }).catch(() => cached)
      return cached || network
    })
  )
})
