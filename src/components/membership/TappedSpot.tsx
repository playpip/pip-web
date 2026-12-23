'use client'

// One real spot from Calling the river, under the answer to a tap on its
// padlock (playpip/cmo#178). The blurb above says what the pack is; this is
// the pack, one hand of it, dealt by the same generator and set on the same
// felt. Read-only: no answer buttons, because it is a look at the thing and
// not a free sample of it.
//
// Loaded on its own (`next/dynamic` in TappedFor), so the drill generator and
// its range model reach the browser only for somebody who tapped this padlock.

import { Stage } from '@/components/membership/Stage'
import { useState } from 'react'
import { Choice } from '@/components/membership/Pictures'
import { Board, Felt, Holding, Pot, TalkLine } from '@/components/drills/felt'
import { Opponent, opponentFor } from '@/components/drills/riverSeat'
import { cardBackById } from '@/config/cardBacks'
import { riverSample } from '@/lib/drills/sample'
import { formatChips } from '@/lib/useMoney'
import { useProfile } from '@/store/profile'

export function TappedSpot() {
  const [drill] = useState(riverSample)
  const cardBack = cardBackById(useProfile((s) => s.cardBack))
  const opponent = opponentFor(drill)
  const hero = drill.hands?.[0]
  const stakes = drill.stakes

  return (
    <Stage className="py-5">
      <div className="flex flex-col">
        <Felt
          across={
            <Opponent
              character={opponent}
              line={drill.line ?? []}
              cardBack={cardBack}
              dim={false}
            />
          }
          board={
            <>
              <Board size="felt" cards={drill.board} slots={5} />
              {stakes && <Pot stakes={stakes} />}
              <TalkLine>{`${opponent.name} bets ${formatChips(stakes?.toCall ?? 0)}. Call or fold?`}</TalkLine>
            </>
          }
          hero={
            hero && (
              <Holding
                label="You"
                detail={hero.detail}
                cards={hero.cards}
                size="hero"
                layout="below"
              />
            )
          }
        />
      </div>
      <div aria-hidden className="mx-auto mt-4 flex max-w-sm gap-2 px-4">
        {drill.choices.map((c) => (
          <Choice key={c.id}>{c.label}</Choice>
        ))}
      </div>
    </Stage>
  )
}
