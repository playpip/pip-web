// Pip service worker — a deliberately small, hand-rolled offline shell.
// The whole game is client-side, so caching the app's routes and static assets
// makes Pip fully playable offline after the first visit, including screens the
// player has not opened yet. No build-tool coupling.
//
// Strategy:
//   - install: fetch the precache list (the app's routes and assets)
//   - navigations: network-first, falling back to that page's cached copy,
//     then to the shell ('/')
//   - route payloads (.txt, what Next's router fetches between screens):
//     network-first, falling back to the cached copy
//   - hashed static assets (/_next/static, icons, venue art): cache-first
//   - everything else: straight to the network

// The cache name carries the build id (stamped in at build by
// scripts/stamp-sw.mjs). Every deploy changes it, so the new worker installs a
// fresh cache and `activate` purges the old one — that's the cache-bust. It also
// clears the old failure mode where a deploy-window 404 could be cached as a
// hashed asset forever (see the response.ok guards below).
// (`__BUILD_ID__` stays literal in dev, where the worker isn't registered.)
const CACHE = 'pip-__BUILD_ID__'
const SHELL = '/'

// The app's routes and assets as this build exported them, written in by
// scripts/stamp-sw.mjs (scripts/precache-list.mjs chooses them). Empty in the
// source, so the unstamped file is still a valid worker.
const PRECACHE = [
  /* __PRECACHE__ */
]

// How many precache fetches run at once. On a first visit the page is loading
// its own assets at the same time, and this must not starve it.
const PRECACHE_LANES = 6

// Pages are stored under their path alone. They are static files, so a query
// string (`?account=new`, a `?p=` import code, the router's `?_rsc=`) never
// changes what comes back, and one entry per page keeps the cache bounded.
const keyOf = (url) => (url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : url.pathname)

const open = () => caches.open(CACHE)
const cached = (key) => open().then((cache) => cache.match(key))

// A response that arrived through a redirect can't answer a navigation (the
// browser refuses it), and a host may redirect `/game` to its own spelling of
// it. Rebuilding the response drops the flag and keeps everything else.
const storable = (response) =>
  response.redirected
    ? new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      })
    : response

function store(key, response) {
  return open().then((cache) => cache.put(key, storable(response)))
}

// Fetch whatever of the precache list this cache does not hold yet. It skips
// what is already there, so a run that was cut short (a closed tab, a dropped
// connection) picks up where it stopped the next time instead of starting over.
// One file failing never fails the rest: the worker must still install, and a
// later run fills the gap. The first network error ends the run, because that
// is what being offline looks like and the rest would fail the same way.
//
// A file the host answers with an error is not asked for again by this worker
// instance. That is an older worker after a deploy, whose hashed chunks are
// gone for good, and it must not ask for them on every page load.
const refused = new Set()

async function precache() {
  const cache = await open()
  const held = new Set((await cache.keys()).map((request) => new URL(request.url).pathname))
  const missing = PRECACHE.filter((path) => !held.has(path) && !refused.has(path))
  let next = 0
  let offline = false
  const lane = async () => {
    while (next < missing.length && !offline) {
      const path = missing[next++]
      try {
        // 'no-cache' revalidates with the host, so a page the browser's own
        // HTTP cache kept from the last deploy can't be stored as this one's.
        const response = await fetch(path, { cache: 'no-cache' })
        if (response.ok) await cache.put(path, storable(response))
        else refused.add(path)
      } catch {
        offline = true
      }
    }
  }
  await Promise.all(Array.from({ length: PRECACHE_LANES }, lane))
}

// One run at a time. When nothing is missing a run is one look at the cache's
// keys, so it is cheap enough to do on every app open.
let filling = null
function fill() {
  filling ??= precache()
    .catch(() => {})
    .then(() => {
      filling = null
    })
  return filling
}

// Note: no skipWaiting() here. On an update the new worker parks in "waiting"
// until the app posts SKIP_WAITING (the player moving to another screen, or
// tapping "Reload" — see the message handler below and lib/useServiceWorker).
// On the very first install there's no active worker to wait behind, so it
// activates immediately anyway.
//
// Only the shell has to succeed. The precache is waited for, so "Reload" is
// offered once the new version is fully on the device, but it can't fail the
// install: a worker with gaps still beats no worker.
self.addEventListener('install', (event) => {
  event.waitUntil(
    open()
      .then((cache) => cache.add(SHELL))
      .then(fill),
  )
})

// The app asks the waiting worker to take over now.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

const CACHE_FIRST = [
  /^\/_next\/static\//,
  /^\/icons\//,
  /^\/venues\//,
  /\.(?:png|jpg|svg|ico|woff2?)$/,
]

// Network first, then this build's cached copy. Used for pages and for route
// payloads: both live at unhashed URLs, so the network is the only way to see
// a new deploy, and the cache is what makes them work with no connection.
function networkFirst(event, key, fallback) {
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Never cache errors (see the 404 note below).
        if (response.ok) event.waitUntil(store(key, response.clone()))
        return response
      })
      .catch(async () => (await cached(key)) ?? (await fallback?.()) ?? Response.error()),
  )
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== location.origin) return

  // App navigations: try the network, fall back to the cached page offline, and
  // to the shell for a page this device has never held.
  if (request.mode === 'navigate') {
    networkFirst(event, keyOf(url), () => cached(SHELL))
    // An app open is also when a precache that was cut short gets finished.
    event.waitUntil(fill())
    return
  }

  // Route payloads: what Next's router fetches to move between screens without
  // a full page load (`/game/ladder.txt?_rsc=…`). Without a cached copy the
  // router gives up and reloads the page, which offline lands on the shell.
  // The manifest is the same kind of file: unhashed, and asked for on every
  // open of the installed app.
  if (url.pathname.endsWith('.txt') || url.pathname === '/manifest.webmanifest') {
    networkFirst(event, keyOf(url))
    return
  }

  // Hashed/static assets: cache-first (immutable in practice).
  if (CACHE_FIRST.some((re) => re.test(url.pathname))) {
    event.respondWith(
      cached(request).then(
        (hit) =>
          hit ??
          fetch(request).then((response) => {
            // Never cache errors: a 404 during a deploy's propagation window
            // must stay transient, not become the asset forever.
            if (response.ok) event.waitUntil(store(request, response.clone()))
            return response
          }),
      ),
    )
  }
})

// Slow games' notifications (rooms/src/notify.ts sends them): "Your move vs
// Sam". One per game, by tag, so a newer one replaces the last. A tap opens
// the game, in a Pip window that is already open if there is one.
self.addEventListener('push', (event) => {
  let msg = null
  try {
    msg = event.data ? event.data.json() : null
  } catch {
    msg = null
  }
  if (!msg || typeof msg.title !== 'string') return
  event.waitUntil(
    self.registration.showNotification(msg.title, {
      body: typeof msg.body === 'string' ? msg.body : '',
      tag: typeof msg.tag === 'string' ? msg.tag : undefined,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { url: typeof msg.url === 'string' && msg.url.startsWith('/') ? msg.url : '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url ?? '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
          return w.navigate(url).then((nav) => (nav ?? w).focus())
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
