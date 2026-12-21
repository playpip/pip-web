import { readFileSync } from 'node:fs'
import test from 'ava'
import { INCLUDED_ITEM_IDS, SHOP_ITEMS } from '@/config/shop'
import { DEFAULT_CARD_BACK } from '@/config/cardBacks'
import { DEALER_BUTTONS, DEFAULT_SOUND_PACK } from '@/config/cosmetics'
import { lend } from '@/lib/loans'
import { useProfile } from '@/store/profile'

const TODAY = '2026-12-21'

// One included item of every kind the profile wears.
const WORN = {
  avatarRing: 'ring-gilt',
  flair: 'flair-pip',
  tableFinish: 'finish-smoke',
  cardBack: 'back-lockin',
  deckFace: 'face-minimal',
  dealerButton: 'button-engraved',
  soundPack: 'sound-velvet',
}

const PLAIN = {
  avatarRing: null,
  flair: null,
  tableFinish: null,
  cardBack: DEFAULT_CARD_BACK.id,
  deckFace: 'classic',
  dealerButton: DEALER_BUTTONS[0].id,
  soundPack: DEFAULT_SOUND_PACK.id,
}

const pick = () => {
  const s = useProfile.getState()
  return {
    avatarRing: s.avatarRing,
    flair: s.flair,
    tableFinish: s.tableFinish,
    cardBack: s.cardBack,
    deckFace: s.deckFace,
    dealerButton: s.dealerButton,
    soundPack: s.soundPack,
  }
}

test('included means priceless and members-only, and covers every item the test wears', (t) => {
  for (const item of SHOP_ITEMS) {
    t.is(INCLUDED_ITEM_IDS.has(item.id), item.price === 0 && item.membersOnly === true, item.id)
  }
  for (const id of Object.values(WORN)) t.true(INCLUDED_ITEM_IDS.has(id), id)
})

test.serial('a lapsed membership takes off every included item, back to the plain one', (t) => {
  const start = useProfile.getState()
  t.teardown(() => useProfile.setState(start, true))
  useProfile.setState({ ...WORN, owned: [], loans: {} })
  useProfile.getState().takeOffIncluded(TODAY)
  t.deepEqual(pick(), PLAIN)
})

test.serial('anything bought with chips stays on after a lapse', (t) => {
  const start = useProfile.getState()
  t.teardown(() => useProfile.setState(start, true))
  // Members' shelf items with a price: the membership let them buy it, and it stays theirs.
  const bought = { ...WORN, avatarRing: 'ring-mop', flair: 'flair-laurel', cardBack: 'back-oyster' }
  useProfile.setState({ ...bought, owned: ['ring-mop', 'flair-laurel', 'back-oyster'], loans: {} })
  useProfile.getState().takeOffIncluded(TODAY)
  const after = pick()
  t.is(after.avatarRing, 'ring-mop')
  t.is(after.flair, 'flair-laurel')
  t.is(after.cardBack, 'back-oyster')
  t.is(after.soundPack, PLAIN.soundPack)
})

test.serial('a taster on loan stays on until its loan ends', (t) => {
  const start = useProfile.getState()
  t.teardown(() => useProfile.setState(start, true))
  useProfile.setState({ ...WORN, owned: [], loans: lend({}, 'ring-gilt', TODAY, 3) })
  useProfile.getState().takeOffIncluded(TODAY)
  t.is(useProfile.getState().avatarRing, 'ring-gilt')
  t.is(useProfile.getState().flair, null)
})

test.serial('nothing included on means no change to the state', (t) => {
  const start = useProfile.getState()
  t.teardown(() => useProfile.setState(start, true))
  useProfile.setState({ ...PLAIN, owned: [], loans: {} })
  const before = useProfile.getState()
  before.takeOffIncluded(TODAY)
  t.is(useProfile.getState(), before)
})

test('the lapse waits for the membership answer and only acts on a non-member', (t) => {
  // `member` is false until the row comes back; acting on that placeholder
  // would take a member's flair off every time the app opened.
  const source = readFileSync(new URL('../src/components/AppBoot.tsx', import.meta.url), 'utf-8')
  const effect = source.slice(source.indexOf('const checked = useMembership'))
  const guard = effect.indexOf('if (!checked) return')
  t.true(guard >= 0)
  t.true(guard < effect.indexOf('takeOffIncluded('))
  t.regex(effect, /if \(!member\) takeOffIncluded\(/)
})
