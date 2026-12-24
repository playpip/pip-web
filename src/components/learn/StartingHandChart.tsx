'use client'

import { useState } from 'react'
import { PlayingCard } from '@/components/PlayingCard'
import {
  type Band,
  BAND_LABEL,
  BAND_SYMBOL,
  CHART_RANKS,
  chartHand,
  cumulativeShare,
  dealtOdds,
  HAND_BANDS,
  HAND_NOTES,
  handCards,
} from '@/config/startingHands'
import { SEATS, type SeatId, opensHand, seatById } from '@/config/positions'
import { cn } from '@/lib/utils'

/**
 * The 169-cell chart, poke-able. The idea people get wrong about a chart like
 * this is that it lists good hands. It lists decisions: the same two cards are
 * a fold in one seat and a routine open in another, and a static grid cannot
 * make that point while a grid you can tap can.
 *
 * The grid stays a real <table> so it still flattens into the Markdown mirrors
 * and still reads row-by-row to a screen reader. Only the detail panel is
 * marked data-mirror="skip"; the chart itself is the page's most useful
 * content and belongs in the mirror.
 *
 * Nothing here is generated, scored or remembered between visits, which is the
 * line that keeps the guides free. Every number is computed from the band
 * lists and the combination count, so there is no table of 169 facts to keep
 * true.
 */

/**
 * Cell backgrounds, one hue getting quieter as the band narrows. It was green,
 * amber and red, and red on a chart of what to play reads as "don't" when it
 * meant "from the button, yes" (2026-12-24). Brightness carries it now, which
 * also survives being printed in grey, and the band is spelled out for a screen
 * reader either way.
 */
const BAND_TINT: Record<Band, string> = {
  any: 'bg-pip text-background',
  middle: 'bg-pip/45 text-foreground',
  late: 'bg-pip/20 text-foreground',
}

const FOLD_TINT = 'bg-foreground/[0.04] text-muted-foreground/60'

/** The seats that open, in the order they act. The blinds defend instead. */
const OPENERS = SEATS.filter((seat) => seat.opens !== null)

/**
 * `startSeat` opens the chart on one seat's hands rather than on every band at
 * once. "Which of these do I play from here?" is the question at a table, and
 * walking the seats along is what shows the answer growing.
 */
export function StartingHandChart({ startSeat = null }: { startSeat?: SeatId | null }) {
  const [selected, setSelected] = useState<string | null>(null)
  const [seatId, setSeatId] = useState<SeatId | null>(startSeat)
  const seat = seatId === null ? null : seatById(seatId)

  return (
    <div className="@container mt-5">
      <div data-mirror="skip">
        <p className="text-sm font-medium">Where are you sitting?</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {OPENERS.map((option) => (
            <SeatPill
              key={option.id}
              label={option.id === 'utg' ? 'First' : option.name}
              on={seatId === option.id}
              onPick={() => setSeatId(option.id)}
            />
          ))}
          <SeatPill label="All" on={seatId === null} onPick={() => setSeatId(null)} />
        </div>
      </div>

      {/* One height for both, so changing seat never moves the grid. */}
      <div className="mt-4 flex min-h-12 items-center">
        {/* The legend is always in the markup, for the mirror. */}
        <div className={cn(seat && 'hidden')}>
          <Legend />
        </div>
        {seat?.opens && (
          <p data-mirror="skip" aria-live="polite" className="text-md text-muted-foreground">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {Math.round(cumulativeShare(seat.opens))}%
            </span>{' '}
            of hands are a raise from here, when everybody before you has folded.
          </p>
        )}
      </div>

      {/* Thirteen columns that fit a phone. Every cell names its own hand, so
          the row and column headings are for a screen reader and the mirror
          only, and the type is capped in vw like a card's: it has to stay
          inside a cell that is a thirteenth of the screen. The panel under the
          grid is where the hand is said at reading size. */}
      <table className="mt-3 block w-full text-center leading-none">
        <thead className="sr-only">
          <tr>
            <th scope="col">Higher card</th>
            {CHART_RANKS.map((rank) => (
              <th key={rank} scope="col">
                {rank}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="grid gap-0.5">
          {CHART_RANKS.map((rowRank, row) => (
            <tr key={rowRank} className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-0.5">
              <th scope="row" className="sr-only">
                {rowRank}
              </th>
              {CHART_RANKS.map((colRank, col) => {
                const hand = chartHand(row, col)
                const band = HAND_BANDS[hand]
                const lit = seat ? opensHand(seat, hand) : band !== undefined
                return (
                  <td key={colRank} className="p-0">
                    <button
                      type="button"
                      onClick={() => setSelected(hand)}
                      aria-pressed={selected === hand}
                      className={cn(
                        'grid aspect-square w-full place-items-center rounded-[4px] text-[min(0.625rem,2.55vw)] transition-colors duration-300 sm:aspect-[4/3] sm:rounded-md sm:text-[min(0.8125rem,2vw)]',
                        lit
                          ? cn(seat ? BAND_TINT.any : band && BAND_TINT[band], 'font-semibold')
                          : FOLD_TINT,
                        'hover:brightness-110 motion-reduce:transition-none',
                        selected === hand && 'ring-2 ring-foreground',
                      )}
                    >
                      <span>
                        {hand}
                        {band ? (
                          <>
                            {/* For the mirror and for print; on the screen the
                                shade says it, and the seat picker says it better. */}
                            <span className="hidden" aria-hidden="true">
                              {` ${BAND_SYMBOL[band]}`}
                            </span>
                            {/* Dropped from the Markdown mirror: 169 repeats of
                                "Late only, the cutoff or the button" is noise to
                                a reader that can see the legend once, above. */}
                            <span className="sr-only" data-mirror="skip">
                              , {BAND_LABEL[band]}
                            </span>
                          </>
                        ) : (
                          <span className="sr-only" data-mirror="skip">
                            , fold
                          </span>
                        )}
                      </span>
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p data-mirror="skip" className="mt-2 text-xs text-muted-foreground">
        s is suited, o is offsuit, T is a ten.
      </p>

      <Detail hand={selected} />
    </div>
  )
}

function SeatPill({ label, on, onPick }: { label: string; on: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={on}
      className={cn(
        'rounded-full px-2.5 py-1.5 text-sm font-medium transition active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100',
        on
          ? 'bg-foreground text-background'
          : 'bg-foreground/[0.06] text-muted-foreground hover:bg-foreground/[0.12] hover:text-foreground',
      )}
    >
      {label}
    </button>
  )
}

function Legend() {
  const bands: Band[] = ['any', 'middle', 'late']
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[0.8125rem] text-muted-foreground">
      {bands.map((band) => (
        <li key={band} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={cn('size-4 shrink-0 rounded-[4px]', BAND_TINT[band])}
          />
          {/* Symbol and label in one text node, so the Markdown mirror gets
              "● Any position" rather than the two run together. */}
          <span className="font-medium text-foreground">{`${BAND_SYMBOL[band]} ${BAND_LABEL[band]}`}</span>
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className={cn('size-4 shrink-0 rounded-[4px]', FOLD_TINT)} />
        <span>unmarked, fold</span>
      </li>
    </ul>
  )
}

/**
 * What one cell says. Present whether or not anything is selected, so tapping
 * a cell does not shove the page around underneath the finger that tapped it.
 */
function Detail({ hand }: { hand: string | null }) {
  return (
    <div
      // Interactive, so gen-llms.mjs keeps it out of the Markdown mirrors. The
      // grid above it is not: that is the content.
      data-mirror="skip"
      aria-live="polite"
      className="mt-4 min-h-28 rounded-2xl border border-foreground/10 bg-foreground/[0.02] p-5"
    >
      {hand === null ? (
        <p className="text-md leading-relaxed text-muted-foreground">
          Tap any hand for what it is, when it plays and how often it turns up.
        </p>
      ) : (
        <HandDetail hand={hand} />
      )}
    </div>
  )
}

function HandDetail({ hand }: { hand: string }) {
  const band = HAND_BANDS[hand]
  const { pct, oneIn } = dealtOdds(hand)
  const note = HAND_NOTES[hand]
  const shape =
    hand.length === 2 ? 'a pocket pair' : hand.endsWith('s') ? 'suited' : 'offsuit, or unsuited'

  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="flex shrink-0 gap-1.5">
        {handCards(hand).map((card) => (
          <PlayingCard key={`${card.rank}${card.suit}`} card={card} size="sm" />
        ))}
      </div>
      <div className="min-w-40 flex-1">
        <p className="text-base font-semibold tracking-tight">
          {hand}
          <span className="ml-2 text-sm font-normal text-muted-foreground">{shape}</span>
        </p>
        <p className="mt-1 text-md leading-relaxed">
          {band ? (
            <>
              <span aria-hidden="true">{BAND_SYMBOL[band]} </span>
              <span className="font-medium">{BAND_LABEL[band]}</span>
            </>
          ) : (
            <span className="font-medium">Fold it, from every seat</span>
          )}
        </p>
        <p className="mt-1 text-md text-muted-foreground tabular-nums">
          Dealt {pct.toFixed(2)}% of the time, about once in {oneIn} hands.
        </p>
        {note && <p className="mt-2 text-md leading-relaxed text-muted-foreground">{note}</p>}
      </div>
    </div>
  )
}
