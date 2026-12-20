import { readFileSync } from 'node:fs'
import test from 'ava'
import { ALL_VENUES, DRAW_TABLES, STARTING_ROLL, WELCOME_TABLE } from '@/config/venues'
import { DEAL_PATH } from '@/config/site'
import { dealHref } from '@/components/onboarding/firstSeat'
import { useProfile } from '@/store/profile'

// `/play/now`: one tap from a landing page to a seat (app/play/now).

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf-8')

test('no table is called "now", so the route cannot shadow one', (t) => {
  t.is(DEAL_PATH, '/play/now')
  t.false(ALL_VENUES.some((v) => v.id === 'now'))
})

test('a brand-new player is sat at the Welcome Table, or the free table asked for', (t) => {
  t.is(useProfile.getState().roll, STARTING_ROLL)
  t.is(dealHref(null), `/play/${WELCOME_TABLE.id}`)
  // The Parlour's first stake is free and a new Roll covers it.
  t.is(dealHref(DRAW_TABLES[0].id), `/play/${DRAW_TABLES[0].id}`)
  // One the Roll does not cover falls back rather than being turned away.
  t.is(dealHref(DRAW_TABLES[2].id), `/play/${WELCOME_TABLE.id}`)
  // Nonsense, and tables with a way in of their own.
  for (const to of ['nope', WELCOME_TABLE.id, 'daily', 'custom', 'redeye']) {
    t.is(dealHref(to), `/play/${WELCOME_TABLE.id}`, to)
  }
})

test('the two pages a "play" search lands on deal the reader in', (t) => {
  t.regex(read('src/app/play-poker-free-no-signup/page.tsx'), /href=\{DEAL_PATH\}/)
  t.regex(read('src/app/five-card-draw/page.tsx'), /\$\{DEAL_PATH\}\?to=\$\{DRAW_TABLES\[0\]\.id\}/)
  // And the route makes the player before it sits them down.
  const page = read('src/app/play/now/page.tsx')
  t.true(page.indexOf('ensurePlayer()') < page.indexOf('router.replace(dealHref(to))'))
})
