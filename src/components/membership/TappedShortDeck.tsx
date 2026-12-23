'use client'

// One Short Deck showdown, under the answer to a tap on a Short Deck padlock.
// The blurb above says a flush beats a full house; this is a hand where that
// rule decides the pot, with the five cards that play ringed on each side.
// Read-only, like the Omaha showdown beside it: a look at the game, not a hand
// of it.
//
// Loaded on its own (`next/dynamic` in TappedFor), so the evaluator and the
// cast reach the browser only for somebody who tapped this padlock.

import { Stage } from '@/components/membership/Stage'
import { Board, Felt, Holding, TalkLine, cardKey } from '@/components/drills/felt'
import { rosterFor } from '@/config/cast'
import { SHORT_DECK_TABLES } from '@/config/venues'
import { shortDeckSample } from '@/lib/membership/shortDeckSample'
import type { Card } from '@/lib/poker/cards'

// Fixed, so the page is the same hand for everybody and a reviewer can check
// it. First of the cheapest room's regulars, in cast order.
const showdown = shortDeckSample()
const opponent = rosterFor(SHORT_DECK_TABLES[0])[0]

const ringed = (plays: readonly Card[]) => {
  const keys = new Set(plays.map(cardKey))
  return (card: Card) => keys.has(cardKey(card))
}

export function TappedShortDeck() {
  const { board, hero, them, winner } = showdown
  const winning = winner === 'hero' ? hero : them
  const outcome =
    winner === 'split'
      ? 'You split it.'
      : winner === 'hero'
        ? `You take it with ${hero.phrase}.`
        : `${opponent.name} takes it with ${them.phrase}.`

  return (
    <Stage className="py-5">
      <div className="flex flex-col">
        <Felt
          across={
            <Holding
              label={opponent.name}
              avatar={opponent.avatar}
              detail={them.phrase}
              cards={them.cards}
              glow={ringed(them.plays)}
            />
          }
          board={
            <>
              <Board size="felt" cards={board} glow={ringed(winning.plays)} />
              <TalkLine>
                {`In Hold’em ${them.phrase} takes this. Here ${hero.phrase} beats it. ${outcome}`}
              </TalkLine>
            </>
          }
          hero={
            <Holding
              label="You"
              detail={hero.phrase}
              cards={hero.cards}
              layout="below"
              glow={ringed(hero.plays)}
            />
          }
        />
      </div>
    </Stage>
  )
}
