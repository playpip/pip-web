import test from 'ava'
import { SHOP_ITEMS, type ShopContext } from '@/config/shop'
import { canSaveFor, inReach, saving } from '@/lib/shopWant'
import { shortChips } from '@/lib/useMoney'

const ctx = (roll: number, over: Partial<ShopContext> = {}): ShopContext => ({
  owned: new Set(),
  member: false,
  wonVenues: new Set(),
  roll,
  ...over,
})

const item = (id: string) => SHOP_ITEMS.find((entry) => entry.id === id)!

test('saving: how far a pinned item is, and nothing when nothing is pinned', (t) => {
  t.is(saving(null, ctx(100)), null)
  const s = saving('ring-brass', ctx(500))!
  t.is(s.item.id, 'ring-brass')
  t.is(s.toGo, 1000)
  t.is(s.progress, 500 / 1500)
})

test('saving: a covered item reads done, not past done', (t) => {
  const s = saving('ring-brass', ctx(4000))!
  t.is(s.toGo, 0)
  t.is(s.progress, 1)
})

test('saving: a pin that is bought, unknown or locked by something else is dropped', (t) => {
  t.is(saving('ring-brass', ctx(500, { owned: new Set(['ring-brass']) })), null)
  t.is(saving('no-such-thing', ctx(500)), null)
  // Gold Leaf wants a Riverboat win before chips can buy it.
  t.is(saving('back-goldleaf', ctx(500)), null)
  // A members' shelf item, for somebody who is not a member.
  t.is(saving('finish-marble', ctx(500)), null)
})

test('canSaveFor: only when chips alone stand in the way', (t) => {
  t.true(canSaveFor(item('ring-brass'), ctx(100)))
  t.false(canSaveFor(item('ring-brass'), ctx(5000)), 'affordable is bought, not saved for')
  t.false(canSaveFor(item('ring-hairline'), ctx(0)), 'free')
  t.false(canSaveFor(item('back-goldleaf'), ctx(100)), 'needs a win')
  t.false(canSaveFor(item('back-kindling'), ctx(100)), 'earned by a streak')
})

test('inReach: the dearest thing the Roll covers that it did not before', (t) => {
  // Nothing under 250 is for sale without a win.
  t.is(inReach(ctx(200), 0), null)
  t.is(inReach(ctx(260), 0)?.id, 'ocean')
  // Seen at 260: nothing new until the Roll passes the next price.
  t.is(inReach(ctx(390), 260), null)
  t.is(inReach(ctx(400), 260)?.id, 'rose')
  // Never an item already owned, and never one the Roll falls short of.
  const got = inReach(ctx(1600, { owned: new Set(['ring-brass']) }), 0)!
  t.not(got.id, 'ring-brass')
  t.true(got.price <= 1600)
})

test('inReach: a venue win opens its souvenir', (t) => {
  const won = ctx(60, { wonVenues: new Set(['kitchen']) })
  t.is(inReach(won, 0)?.id, 'souvenir-kitchen')
  t.is(inReach(ctx(60), 0), null)
})

test('shortChips: exact when small, rounded down when not', (t) => {
  t.is(shortChips(0), '0')
  t.is(shortChips(9_999), (9_999).toLocaleString())
  t.is(shortChips(10_000), '10K')
  t.is(shortChips(12_560), '12.5K')
  t.is(shortChips(635_000), '635K')
  t.is(shortChips(999_999), '999K')
  t.is(shortChips(1_000_000), '1M')
  t.is(shortChips(12_635_000), '12.6M')
  t.is(shortChips(250_000_000), '250M')
})
