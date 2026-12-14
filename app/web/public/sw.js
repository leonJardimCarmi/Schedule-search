// The service worker of the site (A25, step 7.5), written by hand (the
// user's choice). It keeps the site's own files on the phone, so the app
// opens with no connection; it never keeps anything from /api: what an
// employee needs offline is kept by the app itself (employee/offline.ts).
//
//   /assets/*   a hash in the name (A17): kept, and taken from here first
//   a page      the network first, and the kept page (the app's shell) without one
//   the rest    icons, the manifest: the network first, the kept one without one
//
// Every page of the site is the same index.html (A17), so one shell is kept.
const CACHE = 'schedule-search-site-v1'
const SHELL = '/'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([SHELL, '/manifest.webmanifest', '/icons/icon-192.png']))
      .then(() => self.skipWaiting()),
  )
})

// A new version of this file: the caches of older ones are deleted
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

/** Keeps an answer of this site that worked, under this key */
async function keep(key, response) {
  if (response.ok && response.type === 'basic') {
    const cache = await caches.open(CACHE)
    await cache.put(key, response.clone())
  }
  return response
}

async function networkFirst(request, key) {
  try {
    return await keep(key, await fetch(request))
  } catch (error) {
    const kept = await caches.match(key)
    if (kept) return kept
    throw error
  }
}

async function cacheFirst(request) {
  const kept = await caches.match(request)
  return kept ?? keep(request, await fetch(request))
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  // Only this site's own files, and only to read: /api, other sites, and anything that changes go on as they are
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') event.respondWith(networkFirst(request, SHELL))
  else if (url.pathname.startsWith('/assets/')) event.respondWith(cacheFirst(request))
  else event.respondWith(networkFirst(request, request))
})
