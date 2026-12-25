import { readFileSync } from 'node:fs'
import test from 'ava'
import { foldAt } from '@/lib/peek'

const points = (polygon: string) =>
  [...polygon.matchAll(/(-?[\d.]+)% (-?[\d.]+)%/g)].map((m) => [Number(m[1]), Number(m[2])])

/** Shoelace, in percent of the card squared: a whole card is 10,000. */
const area = (polygon: string) => {
  const p = points(polygon)
  const twice = p.reduce((sum, [x, y], i) => {
    const [u, v] = p[(i + 1) % p.length]
    return sum + x * v - u * y
  }, 0)
  return Math.abs(twice) / 2
}

test('a flat card is all back', (t) => {
  t.true(Math.abs(area(foldAt(0).back) - 10_000) < 1)
  t.true(area(foldAt(0).flap) < 1)
})

test('what leaves the back is what is on the flap, all the way up', (t) => {
  for (const p of [0.1, 0.35, 0.6, 1, 1.05]) {
    const fold = foldAt(p)
    t.true(Math.abs(area(fold.back) + area(fold.flap) - 10_000) < 5, `at ${p}`)
  }
})

test('the flap shows the corner with the index on it, and the far corner stays down', (t) => {
  const fold = foldAt(1)
  t.true(points(fold.flap).some(([x, y]) => x === 100 && y === 0))
  t.true(points(fold.back).some(([x, y]) => x === 0 && y === 0))
})

/**
 * Face down has to hold everywhere. The panel names the hand and prices it, so
 * a live table that covered the cards and not the panel would give them away.
 */
const LIVE_TABLES = ['src/components/table/Table.tsx', 'src/components/room/RoomTable.tsx']

for (const path of LIVE_TABLES) {
  test(`every hand and panel in ${path} honours cards face down`, (t) => {
    const src = readFileSync(new URL(`../${path}`, import.meta.url), 'utf-8')
    for (const [tag, prop] of [
      ['<HeroCards', 'peek={look}'],
      ['<HeroPanel', 'covered={look?.down && !look.looking}'],
    ]) {
      const uses = src.split(tag).slice(1)
      t.true(uses.length > 0)
      for (const use of uses) t.true(use.includes(prop) && use.indexOf(prop) < use.indexOf('/>'))
    }
  })
}
