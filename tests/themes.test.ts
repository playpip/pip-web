import test from 'ava'
import { SHOP_ITEMS } from '@/config/shop'
import { THEMES, piecesPrice, themeItem, themePieces, themePrice } from '@/config/themes'
import { isWorn, wear } from '@/lib/wear'
import { saving } from '@/lib/shopWant'
import { useProfile } from '@/store/profile'

const NONE: ReadonlySet<string> = new Set()
const picnic = THEMES.find((theme) => theme.id === 'theme-picnic')!

test('every theme is a whole look of things anybody can buy', (t) => {
  const shopIds = new Set(SHOP_ITEMS.map((item) => item.id))
  for (const theme of THEMES) {
    t.false(shopIds.has(theme.id))
    const pieces = themePieces(theme)
    t.is(pieces.length, theme.pieces.length, `${theme.id} names something the shop does not have`)
    const kinds = pieces.map((piece) => piece.kind)
    t.is(new Set(kinds).size, kinds.length, `${theme.id} has two of a kind`)
    for (const kind of ['back', 'face', 'finish'] as const) t.true(kinds.includes(kind), theme.id)
    for (const piece of pieces) {
      t.falsy(piece.membersOnly, piece.id)
      t.is(piece.requiresVenueWin, undefined, piece.id)
      t.is(piece.streakDay, undefined, piece.id)
      t.is(piece.gift, undefined, piece.id)
    }
  }
})

test('a theme is always cheaper than its pieces, and what you own comes off it', (t) => {
  for (const theme of THEMES) {
    const price = themePrice(theme, NONE)
    t.true(price > 0 && price < piecesPrice(theme, NONE), theme.id)
    t.is(themePrice(theme, new Set(theme.pieces)), 0)
  }
  const some = new Set(['finish-mint'])
  t.is(piecesPrice(picnic, NONE) - piecesPrice(picnic, some), 500)
  t.true(themePrice(picnic, some) < themePrice(picnic, NONE))
})

test('themes are listed cheapest first', (t) => {
  const prices = THEMES.map((theme) => themePrice(theme, NONE))
  t.deepEqual(
    prices,
    [...prices].sort((a, b) => a - b),
  )
})

test.serial('buying a theme charges once, owns the pieces, and puts them all on', (t) => {
  const price = themePrice(picnic, new Set(['back-gingham']))
  useProfile.setState({ roll: price, owned: ['back-gingham'], savingFor: picnic.id })
  useProfile.getState().buyItem(picnic.id, price, picnic.pieces)
  const after = useProfile.getState()
  t.is(after.roll, 0)
  t.is(after.savingFor, null)
  t.deepEqual([...after.owned].sort(), [...picnic.pieces].sort())

  // A second tap buys nothing and costs nothing.
  useProfile.setState({ roll: 9_999 })
  useProfile.getState().buyItem(picnic.id, price, picnic.pieces)
  t.is(useProfile.getState().roll, 9_999)

  wear('theme', picnic.id)
  t.true(isWorn(useProfile.getState(), 'theme', picnic.id))
  wear('finish', null)
  t.false(isWorn(useProfile.getState(), 'theme', picnic.id))
})

test.serial('a theme you cannot afford is not bought', (t) => {
  const price = themePrice(picnic, NONE)
  useProfile.setState({ roll: price - 1, owned: [] })
  useProfile.getState().buyItem(picnic.id, price, picnic.pieces)
  t.deepEqual(useProfile.getState().owned, [])
})

test('a theme can be saved for, at the price it has come down to', (t) => {
  const ctx = { owned: NONE, member: false, wonVenues: NONE, roll: 100 }
  t.is(saving(picnic.id, ctx)?.item.price, themeItem(picnic, NONE).price)
  t.is(saving(picnic.id, { ...ctx, owned: new Set(picnic.pieces) }), null)
})
