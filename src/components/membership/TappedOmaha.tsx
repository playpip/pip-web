'use client'

// One Omaha showdown, under the answer to a tap on The Big Pot's padlock
// (playpip/cmo#180). The blurb above says "exactly two"; this is a hand where
// that rule decides the pot, with the five cards that play ringed on each
// side. Read-only, like the drills' spots: a look at the game, not a hand of it.
//
// Loaded on its own (`next/dynamic` in TappedFor), so the evaluator and the
// cast reach the browser only for somebody who tapped this padlock.

import { Stage } from '@/components/membership/Stage'
import { Board, Felt, Holding, TalkLine, cardKey } from '@/components/drills/felt'
import { rosterFor } from '@/config/cast'
import { BIG_POT } from '@/config/venues'
import { omahaSample } from '@/lib/membership/omahaSample'
import type { Card } from '@/lib/poker/cards'

// Fixed, so the page is the same hand for everybody and a reviewer can check
// it. First of the room's regulars, in cast order.
const showdown = omahaSample()
const opponent = rosterFor(BIG_POT)[0]

const ringed = (plays: readonly Card[]) => {
  const keys = new Set(plays.map(cardKey))
  return (card: Card) => keys.has(cardKey(card))
}

export function TappedOmaha() {
  const { board, hero, them, winner, holdemPhrase } = showdown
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
                {`In Hold’em you make ${holdemPhrase}. Here two of your four must play: ${hero.phrase}. ${outcome}`}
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
