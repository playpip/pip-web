import test from 'ava'
import { venueById, type Venue } from '@/config/venues'
import { mulberry32 } from '@/lib/poker/cards'
import { applyAction, isHandComplete, startHand } from '@/lib/poker/engine'
import { createTableMemory, observeAction } from '@/lib/poker/ai/memory'
import { decideAction, type AiProfile } from '@/lib/poker/ai/policy'
import { RANGED_AI, WPF3 } from '@/lib/poker/ai/tableAi'

// `sureValue` (SURE_VALUE in config/aiGates): a hand that is well ahead is bet
// nearly every time. It draws nothing extra, so on the same numbers the only
// decision it can change is a check into a bet.

test('sureValue only ever turns a check into a bet, and does', (t) => {
  const venue = venueById('mainevent') as Venue
  const base: AiProfile = { ...venue.ai, iterations: 60 }
  const off: AiProfile = { ...base, experiment: WPF3 }
  const on: AiProfile = { ...base, experiment: RANGED_AI }
  const deal = mulberry32(5)
  const memory = createTableMemory()
  let decisions = 0
  let turned = 0
  for (let hand = 0; hand < 150; hand++) {
    let s = startHand({
      seats: Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, name: `s${i}`, stack: 200 })),
      buttonIndex: hand % 6,
      smallBlind: 1,
      bigBlind: 2,
      rng: deal,
    })
    while (!isHandComplete(s)) {
      const seed = hand * 1000 + decisions++
      const a = decideAction(s, off, mulberry32(seed), memory)
      const b = decideAction(s, on, mulberry32(seed), memory)
      if (a.type !== b.type || a.amount !== b.amount) {
        t.is(a.type, 'check')
        t.is(b.type, 'bet')
        t.true(s.community.length >= 3)
        turned++
      }
      observeAction(memory, s, a)
      s = applyAction(s, a)
    }
  }
  t.true(turned > 0)
})
