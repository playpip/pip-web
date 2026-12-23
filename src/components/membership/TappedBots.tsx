'use client'

// Who there is to play and what you can set, under the answer to a tap on a
// locked bot or on the table settings. Counted from the roster and the options
// themselves (`config/bots.ts`), so the page cannot promise one that is not
// there. Read-only: pills, not buttons, as in `TappedMultiplayer`.
//
// Loaded on its own (`next/dynamic` in TappedFor), like the other samples.

import {
  BOT_DEPTHS,
  BOT_LEVELS,
  BOT_SPEEDS,
  BOTS,
  botRating,
  levelOf,
  MAX_BOTS,
} from '@/config/bots'

const number = (n: number) => n.toLocaleString('en-GB')

export function TappedBots() {
  const levels = BOT_LEVELS.map((level) => {
    const bots = BOTS.filter((bot) => levelOf(bot) === level.id)
    const ratings = bots.map(botRating)
    const range = `${number(Math.min(...ratings))} to ${number(Math.max(...ratings))}`
    return `${bots.length} ${level.title.toLowerCase()}, ${range}`
  })
  const rows: readonly (readonly [string, readonly string[]])[] = [
    ['Who you can play', levels],
    ['At once', [`Up to ${MAX_BOTS}`]],
    ['Stacks', BOT_DEPTHS.map((n) => `${n}×`)],
    ['Blinds', BOT_SPEEDS.map((speed) => speed.word)],
    ['Bounty', ['None', 'Up to a quarter of the buy-in']],
  ]

  return (
    <figure className="mt-5 rounded-xl border border-foreground/10 bg-background/60 px-4 py-4">
      <figcaption className="text-sm text-muted-foreground">Everything you can pick.</figcaption>
      <dl className="mt-3 flex flex-col gap-3">
        {rows.map(([row, options]) => (
          <div key={row}>
            <dt className="text-sm font-medium">{row}</dt>
            <dd className="mt-1.5 flex flex-wrap gap-1.5">
              {options.map((option) => (
                <span
                  key={option}
                  className="rounded-full bg-foreground/[0.06] px-3 py-1 text-xs font-semibold tabular-nums text-muted-foreground"
                >
                  {option}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </figure>
  )
}
