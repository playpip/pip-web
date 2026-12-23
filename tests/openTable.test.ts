import test from 'ava'
import { TEN_HANDS, THE_DAILY, cashOutValue, venueById, type Venue } from '@/config/venues'

// Starting a game with another in progress used to overwrite it, and the chips
// on it went with it. The player is asked first now, and leaving pays what
// leaving from the felt does.

const storage = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k),
  },
})

const { useGame, loadTableSnapshot } = await import('@/store/game')
const { useProfile } = await import('@/store/profile')
const { useSeatAsk, seatOrAsk, leaveAndSeat, dismissSeatAsk } = await import('@/store/openTable')
const { openTablePath, openTableStack, openTableVenue } = await import('@/lib/openTable')
const { leavingLine } = await import('@/components/table/OpenTablePrompt')

const HERO = { name: 'Hero', avatar: { seed: 'hero', backgroundColor: 'b6e3f4' }, member: false }
const venue = (id: string): Venue => {
  const found = venueById(id)
  if (!found) throw new Error(`no venue ${id}`)
  return found
}
const sit = (id: string) => () => useGame.getState().sitDown(venue(id), HERO)
const roll = () => useProfile.getState().roll

test.beforeEach(() => {
  useGame.getState().leave()
  dismissSeatAsk()
  useProfile.setState({ roll: 10_000, escrow: null })
})
test.after.always(() => useGame.getState().leave())

test.serial('with nothing open, you sit straight down', (t) => {
  seatOrAsk('garage', sit('garage'))
  t.is(useSeatAsk.getState().ask, null)
  t.is(loadTableSnapshot()?.venueId, 'garage')
})

test.serial('with a game open, nothing is touched until you answer', (t) => {
  sit('ring-micro')()
  const saved = storage.get('pip.table')
  const before = roll()
  seatOrAsk('garage', sit('garage'))
  t.is(useSeatAsk.getState().ask?.open.id, 'ring-micro')
  t.is(storage.get('pip.table'), saved)
  t.is(roll(), before)
  t.is(useGame.getState().venue, null, 'the open table is still running behind the question')
})

for (const id of ['ring-micro', 'pub', 'study']) {
  test.serial(`leaving ${id} cashes it out, then sits you down`, (t) => {
    sit(id)()
    const snapshot = loadTableSnapshot()
    if (!snapshot) return t.fail('no saved table')
    const owed = cashOutValue(venue(id), openTableStack(snapshot))
    t.true(owed > 0)
    const before = roll()
    seatOrAsk('garage', sit('garage'))
    t.is(useSeatAsk.getState().ask?.cashOut, owed)
    leaveAndSeat()
    t.is(roll(), before + owed - venue('garage').buyIn)
    t.is(loadTableSnapshot()?.venueId, 'garage')
    t.is(useProfile.getState().escrow?.venueId, 'garage')
    // Pressed twice, it pays once.
    leaveAndSeat()
    t.is(roll(), before + owed - venue('garage').buyIn)
  })
}

test.serial('chips another device took back are not paid out here', (t) => {
  sit('ring-micro')()
  const before = roll()
  useProfile.setState({ escrow: { deviceId: 'elsewhere', chips: 50, venueId: 'pub' } })
  let sat = false
  seatOrAsk('garage', () => {
    sat = true
  })
  t.true(sat)
  t.is(roll(), before)
})

test.serial('the same table is only asked about when the new game is a fresh one', (t) => {
  sit('garage')()
  let sat = 0
  const seat = () => {
    sat += 1
  }
  seatOrAsk('garage', seat)
  t.is(sat, 1)
  seatOrAsk('garage', seat, true)
  t.is(sat, 1)
  t.is(useSeatAsk.getState().ask?.to, 'garage')
})

test.serial('a quick game is found, and its way back is its own page', (t) => {
  useGame.getState().sitDown(TEN_HANDS, HERO)
  const snapshot = loadTableSnapshot()
  t.is(snapshot && openTableVenue(snapshot, null)?.id, TEN_HANDS.id)
  t.is(openTablePath(TEN_HANDS.id), '/game/quick/ten-hands')
  t.is(openTablePath('garage'), '/play/garage')
})

test('the question says what leaving means at each kind of table', (t) => {
  const money = String
  t.regex(leavingLine(venue('ring-micro'), 150, money), /150 chips go back to your Roll\.$/)
  t.regex(leavingLine(venue('pub'), 150, money), /150 chips go back.*give up the \d+ prize/)
  t.regex(leavingLine(THE_DAILY, 0, money), /tomorrow/)
  t.regex(leavingLine(TEN_HANDS, 0, money), /without a score/)
  t.notRegex(leavingLine(venue('kitchen'), 0, money), /chips/)
})
