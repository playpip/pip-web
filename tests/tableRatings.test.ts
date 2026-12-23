import test from 'ava'
import { BIG_POT, RING_TABLES, SIDE_TABLES, seatChoices, VENUES, withSeats } from '@/config/venues'
import { ratingFromLoss } from '@/lib/rating'
import { TABLE_SHARES, tableRating } from '@/lib/rating/tables'

// The number on a table's Players tile (lib/rating/tables): what its regulars
// were measured at, and nothing where nobody has measured.

test('every ladder rung and every Rail table has a measured rating', (t) => {
  for (const venue of [...VENUES, ...RING_TABLES]) {
    const rating = tableRating(venue)
    t.truthy(rating, `${venue.id} has no measured share`)
    t.is(rating! % 50, 0, venue.id)
    t.true(Math.abs(rating! - ratingFromLoss(TABLE_SHARES[venue.id])) <= 25, venue.id)
  }
})

test('nothing is listed that is not a ladder rung or a Rail table', (t) => {
  const measured = new Set([...VENUES, ...RING_TABLES].map((v) => v.id))
  for (const id of Object.keys(TABLE_SHARES)) t.true(measured.has(id), id)
})

test('the rating never falls as the ladder or the Rail climbs', (t) => {
  for (const tables of [VENUES, RING_TABLES]) {
    for (let i = 1; i < tables.length; i++) {
      t.true(
        tableRating(tables[i])! >= tableRating(tables[i - 1])!,
        `${tables[i].id} rates below ${tables[i - 1].id}`,
      )
    }
  }
})

test('the top of the ladder reads like the chess ladder it was drawn for', (t) => {
  const at = (id: string) => tableRating(VENUES.find((v) => v.id === id)!)!
  t.true(at('garage') < 1000)
  t.true(at('vegas') >= 2000)
  t.true(at('mainevent') >= 2500)
})

test('a table nobody measured, or one the rating does not count, shows no number', (t) => {
  for (const venue of SIDE_TABLES) t.is(tableRating(venue), null, venue.id)
  t.is(tableRating(BIG_POT), null)
  // A measured id dealing another game is still not a rated table.
  t.is(tableRating({ ...VENUES[0], variant: 'omaha' }), null)
  t.is(tableRating({ ...VENUES[0], unrated: true }), null)
})

test('a table set to a size other than its own shows no number', (t) => {
  for (const venue of [...VENUES, ...RING_TABLES]) {
    const choices = seatChoices(venue)
    if (!choices) continue
    t.is(tableRating(withSeats(venue, venue.seats)), tableRating(venue), venue.id)
    for (const seats of choices.filter((n) => n !== venue.seats))
      t.is(tableRating(withSeats(venue, seats)), null, `${venue.id} at ${seats} seats`)
  }
})
