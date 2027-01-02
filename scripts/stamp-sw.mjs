// Post-build: stamp the exported service worker with the two things only a
// build knows.
//
// 1. The git short SHA, into the cache name. Every deploy ships a
//    byte-different sw.js, so the browser sees an updated worker, installs a
//    fresh cache, and purges the old one on activate — the whole cache-bust
//    hinges on this string changing per deploy.
// 2. The precache list: the app's routes and assets as this build exported
//    them (scripts/precache-list.mjs decides which). Chunk names are hashed per
//    build, so the list cannot be written by hand.
//
// Runs against out/sw.js (Next copies public/sw.js there verbatim). Kept out of
// the worker itself so the source stays a plain, build-tool-free file.

import { execSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { precachePaths } from './precache-list.mjs'

const OUT = new URL('../out/', import.meta.url)
const SW = new URL('sw.js', OUT)
const LIST_SLOT = '/* __PRECACHE__ */'

let buildId = 'dev'
try {
  buildId = execSync('git rev-parse --short HEAD').toString().trim()
} catch {
  // No git available — leave a stable-but-non-empty id.
}

let src = readFileSync(SW, 'utf8')
if (!src.includes('__BUILD_ID__')) {
  console.warn('stamp-sw: no __BUILD_ID__ placeholder in out/sw.js — nothing to stamp.')
  process.exit(0)
}
src = src.replaceAll('__BUILD_ID__', buildId)

if (src.includes(LIST_SLOT)) {
  const root = fileURLToPath(OUT)
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
  const paths = precachePaths(files)
  const exported = new Set(files)
  const bytes = paths.reduce((sum, p) => {
    const file = p === '/' ? 'index.html' : decodeURI(p).slice(1)
    // A route is listed by its URL; the file behind it is `<route>.html`.
    const onDisk = exported.has(file) ? file : `${file}.html`
    return sum + statSync(new URL(encodeURI(onDisk), OUT)).size
  }, 0)
  src = src.replace(LIST_SLOT, paths.map((p) => JSON.stringify(p)).join(','))
  console.log(
    `stamp-sw: precaching ${paths.length} files, ${(bytes / 1024 / 1024).toFixed(1)} MB on disk`,
  )
} else {
  console.warn('stamp-sw: no precache slot in out/sw.js — unvisited screens will not work offline.')
}

writeFileSync(SW, src)
console.log(`stamp-sw: cache keyed to pip-${buildId}`)
