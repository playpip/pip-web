'use client'

import { useRouter } from 'next/navigation'
import { ChallengerFace } from './ChallengerFace'
import { VenueArt } from './VenueArt'
import { WideTableCard } from './wideTableCard'
import { VENUES, tablePagePath } from '@/config/venues'
import type { NextUp } from '@/lib/nextUp'
import { useMoney } from '@/lib/useMoney'
import { sound } from '@/lib/sound'

/**
 * **Next up** — the lobby's answer to "what do I play?", as one wide card.
 *
 * The home screen's whole hierarchy turns on this being *one* table rather than
 * a row of them. The app already knows the answer: it knows the Roll, which
 * rungs have been won, whether a challenger is waiting. Until this card existed
 * none of that reached the layout, so the player did the sorting every session.
 *
 * It is the **ladder**, all but always — see `lib/nextUp.ts` for what else can
 * take the slot and why the Daily never does.
 *
 * It is wide rather than a fifth tile on purpose: a recommendation that looks
 * like the things it is recommending between is not a recommendation.
 *
 * `QuickPlayCard` and `BotsCard` sit beside it, because they answer different
 * questions: how long you have, and who you want to play. On a desktop they stack
 * in the narrower column and this card stands the height of both, so it still
 * reads as the answer and not as one of three tiles.
 *
 * Tapping opens the table's own page, the way every other table does.
 * Including the freeroll, which used to be a one-tap button under the Roll —
 * one path in beats a special case, and the buy-in being confirmed on the
 * table's page is the rule everywhere else.
 */
export function NextUpCard({ pick, delay = 0 }: { pick: NextUp; delay?: number }) {
  const router = useRouter()
  const money = useMoney()
  const { venue, challenge } = pick

  const line =
    pick.kind === 'freeroll'
      ? `You're out of chips — win ${money(venue.prize)} and you're back in.`
      : challenge
        ? `Heads-up · buy-in ${money(venue.buyIn)} · ${money(venue.prize)} to win`
        : pick.kind === 'invitational'
          ? `Past the ladder · buy-in ${money(venue.buyIn)} · ${money(venue.prize)} to win`
          : `Rung ${pick.rung} of ${VENUES.length} · buy-in ${money(venue.buyIn)} · ${money(venue.prize)} to win`

  return (
    <WideTableCard
      eyebrow="Next up"
      title={challenge ? challenge.character.name : venue.name}
      badge={challenge?.rematch ? 'Rematch' : pick.repeat ? 'Won before' : undefined}
      line={line}
      cover={<Cover pick={pick} />}
      cta="Sit down"
      onOpen={() => {
        sound.play('tap')
        router.push(tablePagePath(venue, 'home'))
      }}
      delay={delay}
    />
  )
}

/** The cover: a face when a challenger is waiting, the room itself otherwise. */
function Cover({ pick }: { pick: NextUp }) {
  const { venue, challenge } = pick
  if (challenge) {
    return (
      <ChallengerFace
        character={challenge.character}
        accent={venue.accent}
        className="absolute inset-0 size-full"
      />
    )
  }
  return <VenueArt id={venue.id} accent={venue.accent} className="absolute inset-0 size-full" />
}
