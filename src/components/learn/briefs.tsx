import { Brief } from '@/components/learn/Brief'
import { FourStreets, SetFlops, ThreePairs } from '@/components/learn/briefVisuals'
import { HandLadder } from '@/components/learn/HandLadder'
import { StartingHandChart } from '@/components/learn/StartingHandChart'
import { TheOrder } from '@/components/learn/TheOrder'
import { TwoPrices } from '@/components/learn/TwoPrices'
import { WhatItCosts } from '@/components/learn/WhatItCosts'
import { BET_PACK_ID, OPEN_PACK_ID } from '@/config/drills'
import { sevenCardShare } from '@/config/handFrequencies'
import {
  DRAWS,
  breakevenFolds,
  byRiverChance,
  oneCardChance,
  pct,
  requiredEquity,
} from '@/config/potOdds'
import {
  FLUSH_BY_THE_RIVER,
  SET_OR_BETTER_ON_THE_FLOP,
  cumulativeShare,
} from '@/config/startingHands'
import { POCKET_PAIR_ROLES, roleShare } from '@/config/threePair'

// The eight briefs, one per guide in config/learn.ts, by slug. The words are
// here and the frame is Brief.tsx. tests/briefs.test.ts holds them to being
// short, and to there being one for every guide.

const early = Math.round(cumulativeShare('any'))
const late = Math.round(cumulativeShare('late'))
const flushOuts = DRAWS.find((draw) => draw.id === 'flush')?.outs ?? 9
const half = `${pct(requiredEquity(1 / 2))}%`

export const BRIEFS: Record<string, () => React.ReactNode> = {
  'hand-rankings': () => (
    <Brief
      slug="hand-rankings"
      answer="Ten hands, strongest at the top. Your hand is the best five cards from your two and the five on the table."
      lesson="first-hand"
      drill="which-hand-wins"
      points={[
        {
          title: 'Rarer beats commoner',
          body: 'That is the whole order. If you forget whether a flush beats a straight, ask which is harder to make. It is the flush.',
        },
        {
          title: 'Same hand? The next card decides',
          body: 'If two players both have a pair of aces, the biggest card beside it wins: the kicker. Suits never break a tie: if all five cards match, you split the pot.',
        },
        {
          title: 'One pair is a real hand',
          body: `You finish with exactly one pair ${Math.round(sevenCardShare('One pair'))}% of the time. A full house or better is under three hands in a hundred, so do not sit waiting for one.`,
        },
      ]}
    >
      <HandLadder odds />
    </Brief>
  ),
  'how-to-play-texas-holdem': () => (
    <Brief
      slug="how-to-play-texas-holdem"
      answer="Two cards each, five shared in the middle, and a round of betting every time new cards arrive. Win by having the best five cards at the end, or by being the last one who has not folded."
      lesson="first-hand"
      drill="whats-your-hand"
      points={[
        {
          title: 'Five moves, and that is all of them',
          body: 'Nobody has bet: check for free, or bet. Somebody has: call to match it, raise to make it more, or fold and give up your cards.',
        },
        {
          title: 'The blinds keep it moving',
          body: 'Two players put chips in before each deal, so there is always something to win. The job moves round one seat every hand.',
        },
        {
          title: 'Never fold when you can check',
          body: 'If nobody has bet, staying in costs nothing. The next card might be yours.',
        },
      ]}
    >
      <FourStreets />
    </Brief>
  ),
  'starting-hands': () => (
    <Brief
      slug="starting-hands"
      answer="Most hands are a fold. Which ones are worth a raise depends on where you sit, so pick your seat and see what lights up."
      lesson="starting-hands"
      drill={OPEN_PACK_ID}
      points={[
        {
          title: 'The later you act, the more you can play',
          body: `First to act, raise about ${early}% of hands. On the button, about ${late}%. The cards are the same. There are just fewer people left to beat them.`,
        },
        {
          title: 'Suited is a bonus, not a reason',
          body: `Two suited cards make a flush ${pct(FLUSH_BY_THE_RIVER)}% of the time. That turns a close hand into a raise. It does not rescue a bad one.`,
        },
        {
          title: 'Careful with any old ace',
          body: 'Ace-five pairs its ace and still loses to every better ace. From an early seat, let it go.',
        },
      ]}
    >
      <StartingHandChart startSeat="utg" />
    </Brief>
  ),
  position: () => (
    <Brief
      slug="position"
      answer="Position is when you get to act. Go last and you have watched everybody else decide before you do, on every street that matters."
      lesson="position"
      drill={OPEN_PACK_ID}
      points={[
        {
          title: 'The button is the best seat',
          body: 'It acts last on the flop, the turn and the river. That is more information for the same chips, three times a hand.',
        },
        {
          title: 'The blinds are the worst',
          body: 'They pay before they see a card, then act first for the rest of the hand. Everybody loses chips there. The aim is to lose fewer.',
        },
        {
          title: 'Play more hands late, fewer early',
          body: `About ${early}% of hands are worth a raise from the first seat, and about ${late}% from the button.`,
        },
      ]}
    >
      <TheOrder />
    </Brief>
  ),
  'pot-odds': () => (
    <Brief
      slug="pot-odds"
      answer="Every bet sets a price: how often you have to win for the call to pay. If you win more often than that, call. If you do not, fold."
      lesson="pot-odds"
      drill="pot-odds"
      points={[
        {
          title: `Half the pot means ${half}`,
          body: 'Learn that one and work from it. A bigger bet asks you to win more often, and even a bet the size of the pot only asks for a third.',
        },
        {
          title: 'Count your outs, then double them',
          body: `An out is a card that wins it for you. Two per cent each is close enough for the next card: a flush draw has ${flushOuts}, so about ${flushOuts * 2}%.`,
        },
        {
          title: 'Price one card, not two',
          body: `A flush draw on the flop gets there ${pct(byRiverChance(flushOuts))}% of the time by the river, but only ${pct(oneCardChance(flushOuts))}% on the next card. There is usually another bet in between.`,
        },
      ]}
    >
      <WhatItCosts />
    </Brief>
  ),
  'bet-sizing': () => (
    <Brief
      slug="bet-sizing"
      answer="A bet sets two prices at once: what they pay to stay in, and how often they have to fold for your bluff to work. Pick the size for the job."
      lesson="bet-sizing"
      drill={BET_PACK_ID}
      points={[
        {
          title: 'Not sure? Half the pot',
          body: 'It charges a flush draw too much for the next card, and worse hands still call it.',
        },
        {
          title: 'Best hand? Bet what they will pay',
          body: 'You want a call. Bet twice the pot with one pair and the only people left are the ones beating you.',
        },
        {
          title: 'Bluffing? Smaller is cheaper',
          body: `A third of the pot has to work ${pct(breakevenFolds(1 / 3))}% of the time. A bet the size of the pot has to work ${pct(breakevenFolds(1))}%.`,
        },
      ]}
    >
      <TwoPrices />
    </Brief>
  ),
  'how-often-do-you-flop-a-set': () => (
    <Brief
      slug="how-often-do-you-flop-a-set"
      answer={`About ${pct(SET_OR_BETTER_ON_THE_FLOP)}% of the time, or once in every ${(1 / SET_OR_BETTER_ON_THE_FLOP).toFixed(1)} flops. Holding a pocket pair, that is how often one of the other two turns up.`}
      lesson="starting-hands"
      drill="whats-your-hand"
      points={[
        {
          title: 'It is the same for every pair',
          body: 'Twos hit as often as aces. What changes is how good the pair is when you miss.',
        },
        {
          title: 'Pay a small price to try',
          body: 'You miss seven times in eight, so a small pair wants a cheap look at the flop and plenty of chips behind to win.',
        },
        {
          title: 'Missed, and there is a bet?',
          body: 'With a small pair and bigger cards on the board, folding is usually right. You came for the set.',
        },
      ]}
    >
      <SetFlops />
    </Brief>
  ),
  'three-pair-in-texas-holdem': () => (
    <Brief
      slug="three-pair-in-texas-holdem"
      answer="There is no such hand. You play five cards and three pairs take six, so the best two pairs play and the third is left over."
      lesson="first-hand"
      drill="whats-your-hand"
      points={[
        {
          title: 'The third pair can still be your kicker',
          body: 'One card from it plays, if it beats the odd card on the table. The second one never does.',
        },
        {
          title: 'Sometimes your cards do not play at all',
          body: `You are dealt a pair and the board brings two more. ${roleShare(POCKET_PAIR_ROLES[2].shapes)} of the time neither of your cards plays: your hand is the board, and everybody has that.`,
        },
        {
          title: 'Count five cards, not pairs',
          body: 'Whenever the board pairs, stop and pick out your best five. It is where hands get misread most.',
        },
      ]}
    >
      <ThreePairs />
    </Brief>
  ),
}
