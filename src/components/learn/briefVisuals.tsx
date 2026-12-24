import { PlayingCard } from '@/components/PlayingCard'
import { KICKER_SPOT } from '@/config/threePair'
import { SET_OR_BETTER_ON_THE_FLOP } from '@/config/startingHands'
import { cardFromString, cardToString } from '@/lib/poker/cards'
import { bestFive, evaluateHand } from '@/lib/poker/handEval'
import { cn } from '@/lib/utils'

// The pictures drawn for a brief and nowhere else. The other briefs borrow the
// widget from the guide they are short for.

const PANEL = 'mt-7 rounded-2xl border border-foreground/10 bg-foreground/[0.02]'

/** The hand the first lesson plays, so the page and the table show the same cards. */
const STREETS = [
  { name: 'The deal', what: 'Two cards each, face down.', cards: ['Ah', 'Kc'] },
  { name: 'The flop', what: 'Three, for everybody to use.', cards: ['Kd', '8s', '3c'] },
  { name: 'The turn', what: 'One more.', cards: ['8h'] },
  { name: 'The river', what: 'The last one. Then the cards go up.', cards: ['2d'] },
] as const

/** A hand of Hold'em in four rows: what is dealt, and a round of betting after each. */
export function FourStreets() {
  return (
    <ol className={cn(PANEL, '@container divide-y divide-foreground/[0.07]')}>
      {STREETS.map((street) => (
        <li
          key={street.name}
          className="flex flex-col gap-3 px-4 py-4 @[18rem]:flex-row @[18rem]:items-center @[18rem]:justify-between"
        >
          <div className="min-w-0">
            <p className="font-semibold tracking-tight">{street.name}</p>
            <p className="mt-0.5 text-sm leading-snug text-muted-foreground">{street.what}</p>
            <p className="mt-0.5 text-sm text-pip">Then a round of betting.</p>
          </div>
          <div className="flex shrink-0 gap-1">
            {street.cards.map((code) => (
              <PlayingCard key={code} card={cardFromString(code)} size="sm" />
            ))}
          </div>
        </li>
      ))}
    </ol>
  )
}

/** Flops drawn, and how many of them hit: the nearest small fraction to the real one. */
const FLOPS = 17
const HITS = Math.round(SET_OR_BETTER_ON_THE_FLOP * FLOPS)

/** Seventeen flops with a pocket pair, and the two that bring the third card. */
export function SetFlops() {
  return (
    <figure className={cn(PANEL, 'p-5')}>
      <div aria-hidden className="grid grid-cols-9 gap-1.5">
        {Array.from({ length: FLOPS }, (_, i) => {
          const hit = i % 9 === 4 && i < 9 * HITS
          return (
            <span
              key={`flop-${i + 1}`}
              className={cn(
                'grid aspect-[5/7] place-items-center rounded-[5px] text-[min(0.875rem,3.6vw)] font-semibold',
                hit ? 'bg-cardface text-suit-red' : 'bg-foreground/[0.07]',
              )}
            >
              {hit && '7'}
            </span>
          )
        })}
      </div>
      <figcaption className="mt-4 text-sm text-muted-foreground">
        You hold a pair of sevens and see {FLOPS} flops. About {HITS} of them have another seven.
      </figcaption>
    </figure>
  )
}

/** Three pairs, seven cards, and the five that play. Read off the evaluator. */
export function ThreePairs() {
  const hole = KICKER_SPOT.hole.map(cardFromString)
  const board = KICKER_SPOT.board.map(cardFromString)
  const plays = new Set(bestFive(evaluateHand(hole, board)).map(cardToString))
  return (
    <figure className={cn(PANEL, 'flex flex-col gap-4 p-5')}>
      {[
        { label: 'Your cards', cards: hole },
        { label: 'The board', cards: board },
      ].map((group) => (
        <div key={group.label}>
          <p className="text-xs text-muted-foreground">{group.label}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {group.cards.map((card) => (
              <PlayingCard
                key={cardToString(card)}
                card={card}
                size="sm"
                className={cn(plays.has(cardToString(card)) ? 'ring-2 ring-pip' : 'opacity-35')}
              />
            ))}
          </div>
        </div>
      ))}
      <figcaption className="text-sm text-muted-foreground">
        Aces, kings and one eight. The other eight sits this one out.
      </figcaption>
    </figure>
  )
}
