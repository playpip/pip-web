'use client'

// Who there is to play, under a tap on a locked bot or on the table settings:
// their faces, level by level, with the ratings they play at, and what you can
// set. Counted from the roster and the options themselves (`config/bots.ts`), so
// the page cannot promise one that is not there.

import { Facts, Stage } from '@/components/membership/Stage'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { BOT_DEPTHS, BOT_LEVELS, BOTS, botRating, levelOf, MAX_BOTS } from '@/config/bots'
import { characterById } from '@/config/cast'

const SHOWN = 5
const number = (n: number) => n.toLocaleString('en-GB')

const LEVELS = BOT_LEVELS.map((level) => {
  const bots = BOTS.filter((bot) => levelOf(bot) === level.id)
  const ratings = bots.map(botRating)
  return {
    id: level.id,
    title: level.title,
    count: bots.length,
    range: `${number(Math.min(...ratings))}–${number(Math.max(...ratings))}`,
    faces: bots
      .map((bot) => characterById(bot.id))
      .filter((c) => c !== undefined)
      .slice(0, SHOWN),
  }
})

export function TappedBots() {
  return (
    <Stage>
      <ul className="flex flex-col gap-4 p-4">
        {LEVELS.map((level) => (
          <li key={level.id}>
            <p className="flex items-baseline justify-between text-sm">
              <span className="font-semibold">{level.title}</span>
              <span className="tabular-nums text-muted-foreground">rated {level.range}</span>
            </p>
            <div className="mt-2 grid grid-cols-6 place-items-center gap-1">
              {level.faces.map((face) => (
                <PlayerAvatar
                  key={face.id}
                  spec={face.avatar}
                  size={48}
                  className="h-auto w-full max-w-12"
                />
              ))}
              <span className="grid aspect-square w-full max-w-12 place-items-center rounded-full bg-foreground/10 text-sm font-semibold tabular-nums">
                +{level.count - level.faces.length}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <Facts
        facts={[
          ['at your table', `Up to ${MAX_BOTS}`],
          ['the chips', `Up to ${Math.max(...BOT_DEPTHS)}×`],
          ['on every head', 'Bounties'],
        ]}
      />
    </Stage>
  )
}
