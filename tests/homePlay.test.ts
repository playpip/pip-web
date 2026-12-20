import test from 'ava'
import { homePlay } from '@/components/menu/HomePlay'
import { KITCHEN_TABLE, VENUES, tablePagePath } from '@/config/venues'
import type { TableSnapshot } from '@/store/game'

// Play at the top of Home (docs/design.md). It is the hero card's answer, so
// it must say and open what that card does.

test('nothing to offer, nothing shown', (t) => {
  t.is(homePlay(null, null), null)
})

test('a ladder rung is offered by name and opens its own page', (t) => {
  const venue = VENUES[2]
  t.deepEqual(homePlay({ kind: 'ladder', venue, rung: 3 }, null), {
    label: `Play ${venue.name}`,
    href: tablePagePath(venue, 'home'),
  })
  t.is(homePlay({ kind: 'freeroll', venue: KITCHEN_TABLE }, null)?.label, 'Play The Kitchen Table')
})

test('a table left open wins, and goes straight back to the felt', (t) => {
  const venue = VENUES[0]
  const snapshot = { venueId: venue.id } as TableSnapshot
  t.deepEqual(homePlay({ kind: 'ladder', venue: VENUES[2], rung: 3 }, { venue, snapshot }), {
    label: `Back to ${venue.name}`,
    href: `/play/${venue.id}`,
  })
})
