import test from 'ava'
import { DRAWN_FLAIRS } from '@/components/Flair'
import { FLAIRS, flairById } from '@/config/flairs'
import { SHOP_ITEMS, shopStatus } from '@/config/shop'

test('flair ids are unique, and in the shape the database accepts', (t) => {
  const ids = FLAIRS.map((f) => f.id)
  t.is(new Set(ids).size, ids.length)
  // The check in set_profile_flair (supabase/migrations/20261206180000_profile_flair.sql).
  for (const id of ids) t.regex(id, /^[a-z0-9-]{1,40}$/)
})

test('a free flair is an emoji; every other flair is drawn, and nothing is drawn twice', (t) => {
  for (const f of FLAIRS) {
    // A gift (Chip-mas) is an emoji too: a keepsake, not stock (config/flairs).
    const free = f.price === 0 && !f.membersOnly && f.streakDay === undefined
    t.is(Boolean(f.emoji), free, `${f.id}: an emoji is a free or given flair, and only that`)
    if (!f.emoji) t.true(DRAWN_FLAIRS.includes(f.id), `${f.id} has no drawing`)
  }
  for (const id of DRAWN_FLAIRS) t.truthy(flairById(id), `${id} is drawn but is not a flair`)
})

test('every flair is on the shop shelf, in the state its config says', (t) => {
  const none = { owned: new Set<string>(), member: false, wonVenues: new Set<string>(), roll: 0 }
  for (const f of FLAIRS) {
    const item = SHOP_ITEMS.find((i) => i.id === f.id)
    t.is(item?.kind, 'flair')
    const status = shopStatus(item!, none)
    // A gift nobody gave you is locked, and not for sale (tests/chipmas.test.ts).
    if (f.gift !== undefined) t.is(status, 'streak')
    else if (f.emoji) t.is(status, 'usable')
    else if (f.streakDay !== undefined) t.is(status, 'streak')
    else if (f.membersOnly) t.is(status, 'members')
    else t.is(status, 'short')
  }
})

test('no flair, or one Pip no longer has, is no flair', (t) => {
  t.is(flairById(null), undefined)
  t.is(flairById('flair-long-gone'), undefined)
  t.is(flairById('flair-crown')?.name, 'Crown')
})
