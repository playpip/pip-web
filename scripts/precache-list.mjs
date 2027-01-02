// Which exported files the service worker fetches up front, so the game plays
// offline on screens the player has never opened (a venue first sat down at on
// a plane). Pure, so the choice is testable without a build: scripts/stamp-sw.mjs
// walks out/ and writes the answer into out/sw.js.
//
// The app, not the site. Blog posts, guides and the marketing pages stay
// cache-on-visit: they are most of the export's weight in pages, nobody needs
// them at a table, and a first visit should not download them unasked.

/** Route prefixes that are the app itself. `/` is added separately. */
const APP_ROUTES = [
  '/game',
  '/play',
  '/hand',
  '/daily',
  '/stats',
  '/settings',
  '/tutorial',
  '/welcome',
  '/membership',
  '/credits',
]

/** Folders taken whole: every script, style and font, and the art the app draws. */
const ASSET_DIRS = ['/_next/static/', '/venues/', '/menu/', '/badges/']

/** Single files the document itself asks for. */
const ASSET_FILES = [
  '/manifest.webmanifest',
  '/favicon.ico',
  '/icon.svg',
  '/apple-icon.png',
  '/icons/icon-192.png',
]

const isAppRoute = (route) =>
  route === '/' || APP_ROUTES.some((p) => route === p || route.startsWith(`${p}/`))

/**
 * The URL paths to precache, from the files of a static export.
 *
 * A route is two files. `<route>.html` is what a cold open or a reload loads,
 * and the host serves it at `<route>`, so that is the path listed. `<route>.txt`
 * is the payload Next's router fetches when moving between screens. The
 * `<route>/__next.*.txt` files beside them are per-segment prefetches: the same
 * content again, split up. Without them a prefetch misses and the router falls
 * back to `<route>.txt`, so they are left out and the list is a third smaller.
 *
 * @param {string[]} files paths relative to out/, forward slashes, no leading slash
 * @returns {string[]} sorted URL paths, each starting with `/`
 */
export function precachePaths(files) {
  const exported = new Set(files.map((f) => `/${f}`))
  const paths = new Set()

  for (const file of exported) {
    if (ASSET_DIRS.some((dir) => file.startsWith(dir)) || ASSET_FILES.includes(file)) {
      paths.add(file)
      continue
    }
    if (!file.endsWith('.html')) continue
    const route = file === '/index.html' ? '/' : file.slice(0, -'.html'.length)
    if (!isAppRoute(route)) continue
    paths.add(route)
    // The router asks for `/index.txt` at the root and `<route>.txt` elsewhere.
    const payload = route === '/' ? '/index.txt' : `${route}.txt`
    if (exported.has(payload)) paths.add(payload)
  }

  return [...paths].map((p) => encodeURI(p)).sort()
}
