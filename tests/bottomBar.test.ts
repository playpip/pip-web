import test from 'ava'
import { TABS, tabFor } from '@/components/nav/BottomBar'

// The bar at the foot of a phone (docs/design.md → "The bottom bar on a phone").
// One tab is lit at a time, by the longest prefix it owns.

test('four places, in order, and each owns its own href', (t) => {
  t.deepEqual(
    TABS.map((tab) => tab.label),
    ['Play', 'Drills', 'Learn', 'Stats'],
  )
  for (const tab of TABS) t.is(tabFor(tab.href), tab.href)
})

test('a page lights the tab it sits under, not Play, though both start /game', (t) => {
  t.is(tabFor('/game'), '/game')
  t.is(tabFor('/game/ladder'), '/game')
  t.is(tabFor('/game/side/omaha'), '/game')
  t.is(tabFor('/game/drills'), '/game/drills')
  t.is(tabFor('/game/drills/calling-the-river'), '/game/drills')
  t.is(tabFor('/game/learn'), '/game/learn')
  t.is(tabFor('/game/lessons/1'), '/game/learn')
  t.is(tabFor('/stats'), '/stats')
  t.is(tabFor('/game/report'), '/stats')
  t.is(tabFor('/game/games'), '/stats')
})

test('a page under none of them lights nothing', (t) => {
  t.is(tabFor('/settings'), null)
  t.is(tabFor('/membership'), null)
  // A prefix is a path segment, not a string: /gamesmith is not under /game.
  t.is(tabFor('/gamesmith'), null)
})
