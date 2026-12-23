'use client'

// The quick games, each with the shelf's own art and line (`QUICK_GAMES`).

import { Stage } from '@/components/membership/Stage'
import { CategoryArt } from '@/components/menu/CategoryArt'
import { QUICK_GAMES } from '@/config/quickGames'

export function TappedQuick() {
  return (
    <Stage>
      <ul className="divide-y divide-foreground/[0.08]">
        {QUICK_GAMES.map((game) => (
          <li key={game.id} className="flex items-center gap-3.5 p-3">
            <CategoryArt
              id={game.id}
              accent={game.accent}
              className="h-20 w-28 shrink-0 rounded-xl"
            />
            <span className="min-w-0">
              <span className="block font-semibold">{game.title}</span>
              <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
                {game.short}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Stage>
  )
}
