import test from 'ava'
import { readFileSync } from 'node:fs'
import { precachePaths } from '../scripts/precache-list.mjs'

// The precache list is what lets a player sit down offline at a table they have
// never opened: the service worker fetches it on install (public/sw.js), and
// scripts/stamp-sw.mjs writes it into the worker from a build's files. What is
// asserted here is the choice of files, which is the part with judgment in it.

// A cut of a real export: a route is `<route>.html`, `<route>.txt`, and a
// folder of per-segment prefetch payloads beside them.
const EXPORT = [
  'index.html',
  'index.txt',
  '__next._full.txt',
  '404.html',
  'game.html',
  'game.txt',
  'game/__next._tree.txt',
  'game/table/kitchen.html',
  'game/table/kitchen.txt',
  'game/table/kitchen/__next._full.txt',
  'game/table/kitchen/__next.game.table.$d$id.__PAGE__.txt',
  'play/kitchen.html',
  'play/kitchen.txt',
  'settings.html',
  'settings.txt',
  'gamers.html',
  'blog/pip-is-live.html',
  'blog/pip-is-live.txt',
  'learn/pot-odds.html',
  'learn/pot-odds-hero.png',
  'privacy.html',
  '_next/static/chunks/0abc.js',
  '_next/static/media/geist.woff2',
  'venues/kitchen.jpg',
  'menu/venues.jpg',
  'icons/icon-192.png',
  'icons/icon-source-1024.png',
  'screenshots/phone-1-table.png',
  'hero.mp4',
  'manifest.webmanifest',
  'robots.txt',
  'sw.js',
]

const paths = precachePaths(EXPORT)

test('an app route is its page and the payload the router fetches for it', (t) => {
  for (const route of ['/game', '/game/table/kitchen', '/play/kitchen', '/settings']) {
    t.true(paths.includes(route), `${route} is the page, at the URL the host serves it on`)
    t.true(paths.includes(`${route}.txt`), `${route}.txt is what moving between screens fetches`)
  }
  t.false(
    paths.some((p) => p.endsWith('.html')),
    'pages are listed by URL: the host redirects `.html` away, and a redirect cannot be cached',
  )
})

test('the root is `/` and `/index.txt`, which is how the router spells it', (t) => {
  t.true(paths.includes('/'))
  t.true(paths.includes('/index.txt'))
})

test('per-segment prefetch payloads are left out', (t) => {
  // They repeat `<route>.txt` in pieces. A prefetch that misses falls back to
  // it, so caching both would grow the download by half for nothing.
  t.false(paths.some((p) => p.includes('__next.')))
})

test('every script, style and font, and the art the app draws', (t) => {
  for (const asset of [
    '/_next/static/chunks/0abc.js',
    '/_next/static/media/geist.woff2',
    '/venues/kitchen.jpg',
    '/menu/venues.jpg',
    '/icons/icon-192.png',
    '/manifest.webmanifest',
  ]) {
    t.true(paths.includes(asset), asset)
  }
})

test('the reading pages and the store assets stay cache-on-visit', (t) => {
  // A first visit should not download the blog, the guides, the app-store
  // screenshots or the landing video on the strength of opening a poker game.
  for (const prefix of [
    '/blog',
    '/learn',
    '/privacy',
    '/screenshots',
    '/hero',
    '/404',
    '/robots',
  ]) {
    t.false(
      paths.some((p) => p.startsWith(prefix)),
      prefix,
    )
  }
  t.false(paths.includes('/icons/icon-source-1024.png'), 'the 2 MB icon master is not app art')
  t.false(paths.includes('/sw.js'), 'the worker never caches itself')
})

test('a route is matched whole, not by the letters it starts with', (t) => {
  t.false(paths.includes('/gamers'), '`/gamers` is not under `/game`')
})

test('the list is sorted and has no repeats, so a build is reproducible', (t) => {
  t.deepEqual(paths, [...new Set(paths)].sort())
})

test('the worker source carries both slots the stamp fills', (t) => {
  // scripts/stamp-sw.mjs replaces these in out/sw.js. If either is renamed in
  // one file and not the other, the build still passes and offline quietly
  // stops covering unvisited screens.
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf-8')
  t.true(sw.includes("const CACHE = 'pip-__BUILD_ID__'"))
  // Whitespace is the formatter's business; the slot being the array's only
  // content is what the stamp relies on.
  t.regex(sw, /const PRECACHE = \[\s*\/\* __PRECACHE__ \*\/\s*\]/)
  const stamp = readFileSync(new URL('../scripts/stamp-sw.mjs', import.meta.url), 'utf-8')
  t.true(stamp.includes("'/* __PRECACHE__ */'"))
  t.true(stamp.includes("'__BUILD_ID__'"))
})
