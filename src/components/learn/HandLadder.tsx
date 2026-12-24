'use client'

import { PlayingCard } from '@/components/PlayingCard'
import {
  HAND_FREQUENCIES,
  SEVEN_CARD_HANDS,
  formatShare,
  sevenCardShare,
} from '@/config/handFrequencies'
import { type Card, type Rank, SUIT_GLYPH, type Suit } from '@/lib/poker/cards'
import { cn } from '@/lib/utils'

/**
 * The ten hands, strongest first, dealt as cards.
 *
 * It was a four-column text table, and on a phone the column that ran off the
 * side was the example: the one thing somebody opens this page to look at
 * (Will, 2026-12-24: "tables of the best hands are hard to read"). So the hands
 * are cards now, the cards that make the hand stand up and the spare ones step
 * back, and a row folds under itself where there is no room beside.
 *
 * Still a `<table>` in the markup, with the example as text for a screen reader:
 * scripts/gen-llms.mjs turns it into the Markdown mirror's rankings table. The
 * drawn cards are skipped there, so the mirror reads what it always has.
 */

const GLYPH_SUIT = Object.fromEntries(
  Object.entries(SUIT_GLYPH).map(([suit, glyph]) => [glyph, suit]),
) as Record<string, Suit>

/** "10♠" as a card. The examples are written the way the page prints them. */
const toCard = (text: string): Card => ({
  rank: text.slice(0, -1).replace('10', 'T') as Rank,
  suit: GLYPH_SUIT[text.slice(-1)],
})

/** How many of the example's cards make the hand. The rest are kickers. */
const MAKING: Record<string, number> = {
  'Four of a kind': 4,
  'Three of a kind': 3,
  'Two pair': 4,
  'One pair': 2,
  'High card': 1,
}

/** How often, the way somebody would say it: a share, or one hand in so many. */
function howOften(hand: string, seven: number): string {
  const share = sevenCardShare(hand)
  if (share >= 1) return `${formatShare(share)}% of hands`
  const oneIn = Number((SEVEN_CARD_HANDS / seven).toPrecision(2))
  return `One hand in ${oneIn.toLocaleString('en-GB')}`
}

export function HandLadder({ odds = false }: { odds?: boolean }) {
  return (
    <div className="@container mt-5">
      <table className="block w-full text-left">
        <thead className="sr-only">
          <tr>
            <th scope="col">#</th>
            <th scope="col">Hand</th>
            <th scope="col">What it is</th>
            <th scope="col">Example</th>
            {odds && <th scope="col">How often, by the river</th>}
          </tr>
        </thead>
        <tbody className="block divide-y divide-foreground/[0.07] overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/[0.02]">
          {HAND_FREQUENCIES.map((row) => {
            const making = MAKING[row.hand] ?? 5
            return (
              <tr
                key={row.hand}
                className="grid grid-cols-1 items-center gap-x-2 gap-y-1 px-3.5 py-3.5 @[20rem]:grid-cols-[1.25rem_minmax(0,1fr)_auto]"
              >
                <td className="hidden text-sm tabular-nums text-muted-foreground @[20rem]:block">
                  {row.n}
                </td>
                <td className="text-md font-semibold tracking-tight text-foreground">{row.hand}</td>
                <td className="text-sm leading-snug text-muted-foreground @[20rem]:col-span-2 @[20rem]:col-start-2 @[20rem]:row-start-2">
                  {row.what}
                </td>
                <td className="py-1 @[20rem]:col-start-3 @[20rem]:row-start-1 @[20rem]:py-0">
                  <span className="sr-only">{row.example}</span>
                  <span aria-hidden data-mirror="skip" className="flex gap-0.5">
                    {row.example.split(' ').map((text, i) => (
                      <PlayingCard
                        key={text}
                        card={toCard(text)}
                        size="xs"
                        className={cn(i >= making && 'opacity-35')}
                      />
                    ))}
                  </span>
                </td>
                {odds && (
                  <td className="text-xs tabular-nums text-muted-foreground/80 @[20rem]:col-span-2 @[20rem]:col-start-2 @[20rem]:row-start-3">
                    {howOften(row.hand, row.seven)}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
