'use client'

// Watching it out: the turn of a hand between three regulars, every card face
// up, and each one's chance worked out by the function the table uses.

import { Stage } from '@/components/membership/Stage'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayingCard } from '@/components/PlayingCard'
import { characterById } from '@/config/cast'
import { cardFromString } from '@/lib/poker/cards'
import { showdownOdds } from '@/lib/poker/equity'

const BOARD = ['Qh', '8h', '3c', '6s'].map(cardFromString)
const HANDS = [
  { id: 'rosa', hole: ['As', 'Qd'] },
  { id: 'idris', hole: ['Jh', 'Th'] },
  { id: 'nigel', hole: ['8s', '6d'] },
].map((h) => ({ id: h.id, hole: h.hole.map(cardFromString) }))
const { share } = showdownOdds(HANDS, BOARD)

export function TappedGodView() {
  return (
    <Stage className="px-3 py-5">
      <div className="flex justify-center gap-1.5">
        {BOARD.map((card) => (
          <PlayingCard key={card.rank + card.suit} card={card} size="sm" />
        ))}
        <PlayingCard size="sm" />
      </div>
      <ul className="mt-5 grid grid-cols-3 gap-2">
        {HANDS.map((hand) => {
          const who = characterById(hand.id)
          return (
            <li key={hand.id} className="flex flex-col items-center gap-2">
              {who && <PlayerAvatar spec={who.avatar} size={48} />}
              <span className="text-xs text-muted-foreground">{who?.name}</span>
              <span className="flex gap-1">
                {hand.hole.map((card) => (
                  <PlayingCard key={card.rank + card.suit} card={card} size="sm" />
                ))}
              </span>
              <span className="text-lg font-semibold tabular-nums">
                {Math.round(share[hand.id] * 100)}%
              </span>
            </li>
          )
        })}
      </ul>
    </Stage>
  )
}
