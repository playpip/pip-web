import test from 'ava'
import { ASKED_PAIRS, beatsAnswer, beatsAnswers } from '@/config/beats'
import { HAND_FREQUENCIES } from '@/config/handFrequencies'

// The "does X beat Y" answers on /learn/hand-rankings. Who wins comes from the
// ranking and why comes from the counts, so the answers cannot drift from the
// table above them.

const rank = (name: string) => HAND_FREQUENCIES.find((h) => h.hand === name)?.n ?? 0

test('every pair asked about names two real, different hands', (t) => {
  for (const [x, y] of ASKED_PAIRS) {
    t.true(rank(x) > 0 && rank(y) > 0, `${x} / ${y}`)
    t.not(x, y)
  }
})

test('the answer is the ranking’s, whichever way round the question is put', (t) => {
  for (const [x, y] of ASKED_PAIRS) {
    const stronger = rank(x) < rank(y)
    t.regex(beatsAnswer(x, y).a, stronger ? /^Yes\./ : /^No\./, `${x} v ${y}`)
    t.regex(beatsAnswer(y, x).a, stronger ? /^No\./ : /^Yes\./, `${y} v ${x}`)
  }
  t.is(
    beatsAnswer('Flush', 'Straight').a,
    'Yes. A flush beats a straight. It is the rarer hand: of the 2,598,960 five-card hands, 5,108 are a flush and 10,200 are a straight.',
  )
  t.regex(beatsAnswer('Straight', 'Flush').a, /^No\. A flush beats a straight\./)
})

test('the winner is always the rarer hand on five cards', (t) => {
  // The page's own argument: the order is five-card rarity, all the way down.
  for (const [x, y] of ASKED_PAIRS) {
    const [w, l] = rank(x) < rank(y) ? [x, y] : [y, x]
    const five = (name: string) => HAND_FREQUENCIES.find((h) => h.hand === name)?.five ?? 0
    t.true(five(w) < five(l), `${w} is not rarer than ${l}`)
  }
})

test('the highest and the lowest hand lead and close the list', (t) => {
  const all = beatsAnswers()
  t.regex(all[0].q, /highest hand in Texas Hold’em/)
  t.regex(all[0].a, /^A royal flush/)
  t.regex(all[all.length - 1].a, /^High card/)
  t.is(all.length, ASKED_PAIRS.length + 2)
  t.is(new Set(all.map((x) => x.q)).size, all.length)
})
