/*
 * Service worker for the PWA build.
 *
 * The production bundle inlines all CSS/JS into index.html (vite-plugin-
 * singlefile), so there is exactly one document to precache and no hashed
 * asset URLs to version. Navigations are therefore network-first: online
 * visits always pick up the latest deploy, and the cached copy is only an
 * offline fallback. Bump CACHE whenever this file's precache list changes.
 */

// Bump when the precache list below changes.
const CACHE = "teleprompter-v1"

const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
]

// Absolute URL (scope-relative, query stripped) used as the cache key for
// the document, so `/?content=...` loads share the one cached copy.
const documentUrl = new URL("./index.html", self.location.href).href

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(PRECACHE)
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names.filter(name => name !== CACHE).map(name => caches.delete(name)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener("fetch", event => {
  const { request } = event
  if (request.method !== "GET") return

  const url = new URL(request.url)
  // Cross-origin requests (e.g. `?content=<url>` script fetches) are never
  // intercepted or cached.
  if (url.origin !== self.location.origin) return

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request)
          if (response.ok) {
            const cache = await caches.open(CACHE)
            await cache.put(documentUrl, response.clone())
          }
          return response
        } catch {
          const cached = await caches.match(documentUrl)
          if (cached) return cached
          throw new Error("Offline and no cached document available")
        }
      })(),
    )
    return
  }

  // Same-origin static assets (manifest, icons): cache-first.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response.ok) {
        const cache = await caches.open(CACHE)
        await cache.put(request, response.clone())
      }
      return response
    })(),
  )
})
