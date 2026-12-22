/**
 * What to say at each step of a replayed hand.
 *
 * Two lines at most: **what happened**, and — only when it was one of your own
 * priced decisions — **what the price said about it**. Pure, so the sentence a
 * player reads is testable and cannot quietly become advice built on a card
 * they could not see.
 *
 * **Your own moves are graded on what you could see, and the best move is
 * named** (Will, 2026-12-21; lib/review/heroMove). The chip used to be
 * hindsight, so a call that was right on the odds and lost wore "Mistake".
 * Hindsight is now one short aside, and only where it disagrees with the
 * decision: "It lost this time."
 *
 * **Everybody else's moves too** (Will, 2026-12-22; lib/review/seenMove). They
 * were rated with every card face up, so the same word meant two things. A
 * move that cannot be graded from its own seat gets no chip: it never falls
 * back to hindsight.
 *
 * A best move is only named where the arithmetic or a chart has one. A bet
 * that needed folds says so and names nothing.
 */

import { HERO_ID, type ReplayStep } from './handState'
import { betterLabel, type HeroMove, heroMoveAt, moveLine } from './heroMove'
import { gradeMove, gradeable, type MoveGrade, type MoveVerdict } from './moveGrade'
import { seenMoveAt } from './seenMove'
import type { ReviewHand } from './session'

export interface Commentary {
  /** What just happened, in a few words. */
  said: string
  /** The engine's read on it, when there is one to give. */
  verdict: string | null
  tone: 'good' | 'bad' | 'flat'
  /** The rating on the chip beside the line, or null where the step has none. */
  chip: MoveVerdict | null
  /** "Fold", "Raise": the better move, when the one made was not it. */
  better: string | null
  /** The move rated with every card face up, where that could be worked out. */
  move: MoveGrade | null
}

/** "Flop" → "The flop lands." */
const BOARD_LINE: Record<string, string> = {
  Flop: 'The flop.',
  Turn: 'The turn.',
  River: 'The river.',
  Runout: 'All in — the rest of the board runs out.',
}

const toneOf = (verdict: MoveVerdict): Commentary['tone'] =>
  verdict === 'mistake' || verdict === 'blunder' ? 'bad' : verdict === 'standard' ? 'flat' : 'good'

export function commentaryAt(
  hand: ReviewHand,
  frame: ReplayStep,
  money: (n: number) => string,
  /** Memoised equity, shared with the seat badges. See `gradeMove`. */
  solve?: Parameters<typeof gradeMove>[2],
  /**
   * Somebody else's game (docs/games.md): the hero is called by their name
   * instead of "you".
   */
  watching = false,
): Commentary {
  const { record } = hand
  const event = frame.lastEvent
  const none = { chip: null, better: null, move: null }

  // Before the first step, and after the last: bookends, rather than an empty
  // line that reads as something failing to load.
  if (!event) return { said: 'Cards in the air.', verdict: null, tone: 'flat', ...none }

  if (event.kind === 'board') {
    return {
      said: BOARD_LINE[event.label] ?? `The ${event.label.toLowerCase()}.`,
      verdict: null,
      tone: 'flat',
      ...none,
    }
  }

  const verb =
    event.type === 'fold'
      ? ['folds', 'fold']
      : event.type === 'check'
        ? ['checks', 'check']
        : event.type === 'call'
          ? [`calls ${money(event.amount ?? 0)}`, `call ${money(event.amount ?? 0)}`]
          : event.type === 'bet'
            ? [`bets ${money(event.amount ?? 0)}`, `bet ${money(event.amount ?? 0)}`]
            : event.type === 'draw'
              ? ['draws', 'draw']
              : [`raises to ${money(event.amount ?? 0)}`, `raise to ${money(event.amount ?? 0)}`]

  const mine = !watching && event.playerId === HERO_ID
  const said = mine ? `You ${verb[1]}.` : `${event.playerName} ${verb[0]}.`
  const tail = frame.done && record.summary ? record.summary : null

  // With every card face up (lib/review/moveGrade): only for the aside.
  const move = gradeMove(record, frame.lastIndex, solve, money, watching)

  // **The move, on what its player could see.** This is the chip. The grades
  // kept with the hand come first, so the chip agrees with the summary's count.
  const seen =
    (event.playerId === HERO_ID ? heroMoveAt(hand, frame.lastIndex) : null) ??
    seenMoveAt(record, frame.lastIndex)

  if (seen === null) {
    // A hand from before the review kept what a rating needs shows nothing at
    // all otherwise, which reads as the feature being broken rather than as the
    // hand being old.
    const why = gradeable(record) ? tail : 'Played before ratings — this hand is not graded.'
    return { said, verdict: why, tone: 'flat', ...none }
  }

  if (seen === 'open') {
    const line =
      event.type === 'check'
        ? 'No chips put in, and nothing wrong with that.'
        : 'No clear best move.'
    return { said, verdict: line, tone: 'flat', chip: 'standard', better: null, move }
  }

  return {
    said,
    verdict: `${moveLine(seen, mine ? null : event.playerName)}${asideFor(seen, move)}`,
    tone: toneOf(seen.verdict),
    chip: seen.verdict,
    better: seen.better ? betterLabel(seen.better) : null,
    move,
  }
}

/**
 * The one sentence that stops a review teaching the wrong lesson.
 *
 * The chip is the decision. Where the cards then went the other way, this says
 * so in a few words: a good call that lost is still a good call, and a bad one
 * that got there is still a bad one. Nothing when the two agree, or when the
 * decision was too close to call.
 */
function asideFor(own: HeroMove, faceUp: MoveGrade | null): string {
  if (!faceUp || own.verdict === 'standard' || faceUp.verdict === 'standard') return ''
  const folded = own.action === 'fold'
  if (own.cost <= 0 && faceUp.bb < 0) {
    return folded
      ? ' Calling would have won this time, and folding was still right.'
      : ' It lost this time, and it was still right.'
  }
  if (own.cost > 0 && faceUp.bb > 0) {
    return folded ? ' Folding happened to save chips this time.' : ' It worked out this time.'
  }
  return ''
}
