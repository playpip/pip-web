import test from 'ava'
import { MEMBERSHIP_FEATURES } from '@/config/membership'
import { START_LIST, startList } from '@/lib/membership/startList'

// The new member's welcome lists what just opened (docs/membership.md → "The
// welcome"). Each row names the feature it opens, so a renamed or unshipped
// feature fails here instead of a row pointing at something still locked.

test('every row opens a feature that exists and has shipped', (t) => {
  for (const row of START_LIST) {
    const feature = MEMBERSHIP_FEATURES.find((f) => f.id === row.id)
    t.truthy(feature, `"${row.title}" names unknown feature ${row.id}`)
    t.true(feature?.shipped, `"${row.title}" opens a feature that has not shipped`)
    t.regex(row.href, /^\//)
  }
  t.is(new Set(START_LIST.map((r) => r.id)).size, START_LIST.length, 'a feature is listed twice')
})

test('your own play leads, and multiplayer shows exactly when the build sells it', (t) => {
  const rooms = Boolean(process.env.NEXT_PUBLIC_ROOMS_URL)
  const rows = startList()
  t.deepEqual(
    rows.slice(0, 2).map((r) => r.id),
    ['coaching', 'review'],
  )
  t.is(
    rows.some((r) => r.id === 'multiplayer'),
    rooms,
  )
})

test('what the buyer tapped on the way in comes first, once', (t) => {
  const rows = startList('drills')
  t.is(rows[0].id, 'drills')
  t.is(rows.filter((r) => r.id === 'drills').length, 1)
  t.is(rows.length, startList().length)
  // Something with no row of its own changes nothing.
  t.deepEqual(startList('cosmetics'), startList())
})
