import type { RaisingSeat } from '@/config/facingRaise'
import type { SeatId } from '@/config/positions'
import type { Card } from '@/lib/poker/cards'
import type { SpotKind } from './rating'

// The drill contract. A drill is a generated spot, a decision, and a grade that
// can explain itself in one sentence from our own engine.
//
// Pure and React-free, like the engine it sits on: a drill is data, the runner
// only draws it. Nothing here reads or writes storage, nothing counts how many
// you have done, and nothing can read the clock. See the note on DrillKindId
// and the one at the top of rating.ts.

/**
 * The kinds.
 *
 * **`which-hand-wins` is free forever and unmetered**: it was ruled the free
 * kind on 2026-08-14 (technology#38) and that commitment cannot be taken back.
 * It is that kind because `determineWinners` grades it exactly rather than by
 * simulation, so the drill a stranger meets first is the one we can never mark
 * wrong. **Never meter it**: no counter, no "you have used N", no interstitial.
 * If we ever want to sample more of the practice layer, we make another whole
 * thing free rather than slicing this one.
 *
 * **`count-your-outs` comes with the membership**, and carries `membersOnly` in
 * `config/drills.ts` from the commit that registered it (technology#55: a paid
 * kind that ships without the flag is free by accident and cannot be taken
 * back). It is graded by dealing all 44 remaining cards one at a time and
 * reading the showdown, so it is exact in the same way the free kind is: no
 * simulation, nothing to sample, nothing that can mark a correct count wrong.
 *
 * **`pot-odds` comes with the membership too**, and carries `membersOnly` from
 * the commit that registered it for the same reason. It is the same turn spot
 * as counting outs with a price on it, and it is exact for the same reason: the
 * cards that win it are counted rather than simulated, and the price the pot is
 * laying is a fraction. **The spec had this kind graded by `estimateEquity`**
 * (technology#55, part B), which would have made the first equity-graded thing
 * in the app the thing people pay for. One card to come against a hand you can
 * see is 44 showdowns, so it is enumerable, and enumerating it is strictly
 * better than sampling it: same answer, no tolerance, nothing to drift.
 *
 * **`hand-strength` comes with the membership too**, and carries `membersOnly`
 * from the commit that registered it for the same reason. Two hands face up on
 * a flop, two cards to come, which one is the favourite. It is exact like the
 * other three, by the same method one size up: 45 cards are unseen after a flop
 * and every pair of them is dealt, which is 990 showdowns, and the favourite is
 * counted rather than estimated. `estimateEquity` would have been the obvious
 * way to grade this one and it is the wrong one, for the reason set out on
 * `pot-odds` above: an estimate has a tolerance, and a tolerance is a way to
 * mark a correct answer wrong.
 */
/**
 * **`whats-your-hand` is free, and it is the bottom of the ladder**
 * (Will, 2026-09-21). Your two cards, a finished board, and one question:
 * what have you got? It exists because every other kind in this folder assumes
 * an answer to it — you cannot count the cards that win it for you, or price a
 * call, until you can read what is in front of you — and until it shipped the
 * app's easiest spot still meant applying the whole ranking table to two
 * seven-card hands.
 *
 * Free for the same reason `which-hand-wins` is, and under the same rule: it
 * carries no `membersOnly` in `config/drills.ts`, and absent means free forever
 * (see config/membership.ts). It is graded by `evaluateHand`, which is the
 * solver reading a finished hand, so it is exact in the way the free kind is:
 * nothing sampled, no tolerance, nothing that can mark a correct answer wrong.
 *
 * **`which-five-play` comes with the membership**, and carries `membersOnly`
 * from the commit that registered it (technology#55). Seven cards, and you tap
 * the five that actually play. Exact by enumeration, like the other paid kinds:
 * all twenty-one ways to take five from seven are evaluated at generation time
 * and every one that ties the best hand is a correct answer, so a player who
 * picks the other equally-good kicker is not marked wrong for it.
 */
export type DrillKindId =
  | 'whats-your-hand'
  | 'which-five-play'
  | 'which-hand-wins'
  | 'count-your-outs'
  | 'pot-odds'
  | 'hand-strength'
  | 'calling-the-river'
  | 'open-or-fold'
  | 'bet-or-check'
  | 'shove-or-fold'
  | 'facing-a-raise'
  | 'when-to-check'

/** One of the answers on offer. */
export interface DrillChoice {
  /** Stable within a drill; what an answer is compared against. */
  id: string
  /** What the button says, e.g. "Hand A". */
  label: string
  /** The cards this choice stands for. Empty where it stands for an outcome. */
  cards: Card[]
  /**
   * Part of the right answer, once the answer is out. Usually just the one the
   * grader accepts, but not always: a split pot is two winning hands and one
   * correct button, and the runner should show all three as right.
   */
  winning: boolean
  /**
   * What a screen reader says in place of the label, where the label on its own
   * does not stand up as a sentence: "6" is read as a bare six, and "6 cards"
   * is the button. Absent where the label already says what it means ("Call").
   */
  spoken?: string
  /** The made hand in words once the answer is out, e.g. "Two pair". */
  detail?: string
  /** The five cards this hand actually plays, shown with the answer. */
  plays?: Card[]
}

/**
 * A holding the spot shows but does not ask about.
 *
 * "Which hand wins" has none: there, the hands *are* the choices, and a hand you
 * can see is a hand you can pick. "Count your outs" puts both hands face up and
 * asks about the cards still to come, so the holdings have to be on the screen
 * without being buttons. Separate from {@link DrillChoice} rather than a flag on
 * it, because "can this be clicked" is the one thing the runner must never have
 * to infer.
 */
export interface DrillHand {
  /** What the panel says, e.g. "You". */
  label: string
  cards: Card[]
  /** The made hand in words right now, e.g. "Pair". Shown from the start. */
  detail?: string
}

/**
 * The money on the table, for a kind whose question is about a price rather
 * than only about cards.
 *
 * Both numbers are chips as the table shows them: `pot` is what is in the
 * middle *including* the bet being faced, and `toCall` is what it costs to see
 * the next card. So the price the pot is laying is `toCall / (pot + toCall)`,
 * which is the same reading `lib/coach.ts` takes of a real hand — one
 * definition of a price in the app, not two.
 */
export interface DrillStakes {
  pot: number
  toCall: number
}

/**
 * One street of the betting that led to a decision, as the table would show it.
 *
 * For a kind whose question is a line rather than a snapshot: "they checked the
 * flop, bet 40 into 80 on the turn, bet 90 into 160 on the river". `potBefore`
 * is the pot as it stood when they acted, so each step says what the bet was
 * measured against without the screen having to replay any arithmetic.
 */
export interface DrillLineStep {
  // On the river kind every step is theirs. On the bet-or-check kind a flop or
  // turn `bet` is yours and they called it, and the river `check` is theirs:
  // the line is what they did with the chips, which is what their range reads.

  street: 'flop' | 'turn' | 'river'
  action: 'check' | 'bet'
  /** Chips bet, on a bet. */
  amount?: number
  potBefore: number
}

/**
 * The range a river bet is facing, counted against the hero's hand, at the
 * bluffing rate the explanation quotes. Weighted counts, so the bluffs can be
 * fractional (see lib/drills/riverRange.ts): the felt draws proportions from
 * these, never a list of hands.
 */
export interface RiverRangeSummary {
  /** Hands they bet for value. */
  value: number
  /** Of those, the ones the hero beats (a tie counts half). */
  valueBeaten: number
  /** Hands that missed, weighted by how often they bet them. */
  bluffs: number
  /** Of those, the ones the hero beats. */
  bluffsBeaten: number
  /** The weakest hand in the value half, in words: "a pair of queens". */
  weakestValue: string
  /** The hero's share of the pot against all of it. The number the grade came from. */
  equity: number
}

/**
 * The hands that call a river value bet, counted against the hero's hand, at
 * the calling rate the explanation quotes (see lib/drills/valueRange.ts).
 * Unweighted counts of two-card hands: the felt draws these as they are.
 */
export interface CallingRangeSummary {
  /** The bet on offer, and the pot it goes into, in chips. */
  pot: number
  bet: number
  /** Hands that call it. */
  calls: number
  /** Of those, the ones the hero beats (a tie counts half). */
  callsBeaten: number
  /** Hands that fold to it. */
  folds: number
  /** The calling hands grouped the way a player reads them, strongest first. */
  groups: { label: string; hands: number; beaten: number }[]
  /** The hero's share of the pot against the calling hands. The number the grade came from. */
  equity: number
}

/** A turn bet against a check, at the typical calls (lib/drills/turnRange). */
export interface TurnBetSummary {
  pot: number
  bet: number
  /** How often they fold to it. */
  folds: number
  /** Your share of the pot against the hands that call. */
  called: number
  /** What betting is worth over checking, in chips. The number the grade came from. */
  gain: number
}

/**
 * A short-stack shove, priced at the Nash callers the explanation quotes (see
 * lib/drills/shoveRange.ts). Everything in big blinds or shares.
 */
export interface ShoveSummary {
  /** The hero's stack, in big blinds. */
  stack: number
  /** What shoving is worth over folding. The number the grade came from. */
  ev: number
  /** The chance everybody behind folds. */
  foldAll: number
  /** The hero's equity when called, averaged over who calls. */
  equityCalled: number
  /** Each player behind, in turn order: how often it reaches them and they call, and the hero's equity then. */
  callers: { seat: SeatId; calls: number; equity: number }[]
}

/** A generated spot: everything the runner draws and the grader needs. */
export interface Drill {
  kind: DrillKindId
  /**
   * The seed this spot was generated from, and the load-bearing property of the
   * whole contract: same seed, same spot, same grade, forever. The grader, the
   * explanation and the tests all read one generation rather than re-deriving
   * anything, so they cannot drift apart.
   */
  seed: number
  /** The community cards. */
  board: Card[]
  choices: DrillChoice[]
  /**
   * Holdings the spot shows without asking about, drawn above the choices.
   * Absent for a kind whose choices are the hands (see {@link DrillHand}).
   */
  hands?: DrillHand[]
  /**
   * The pot and the price, for a kind that asks about one. Absent everywhere
   * else, and the runner draws nothing rather than drawing a zero.
   */
  stakes?: DrillStakes
  /**
   * The betting that led here, for a kind that asks about a line. Absent
   * everywhere else, like `stakes`.
   */
  line?: DrillLineStep[]
  /** What the bet in front of you is made of, for the river kind. */
  range?: RiverRangeSummary
  /** Who calls a value bet, for the bet-or-check kind. */
  calling?: CallingRangeSummary
  /** What betting the turn is worth over checking it, for the when-to-check kind. */
  turnBet?: TurnBetSummary
  /** What a shove is worth, for the shove-or-fold kind. */
  shove?: ShoveSummary
  /**
   * The seat it folded round to, for the kinds that are asked before the flop.
   * Absent everywhere else: a spot with a board has no seat that matters to it.
   */
  seat?: SeatId
  /** Who raised in front of you, for the facing-a-raise kind. */
  raiser?: RaisingSeat
  /** The id of the correct choice. */
  answer: string
  /**
   * Every id that is correct, where more than one is.
   *
   * Absent on a kind with a single right answer, which is most of them, and the
   * grader treats an absent list as `[answer]` — so nothing that shipped before
   * this field existed behaves differently for it being here.
   *
   * It exists for `which-five-play`, where it is a fact about poker rather than
   * a kindness: with two kings on the board and a king in your hand, which king
   * you keep does not change what you have. Marking one of two identical hands
   * wrong would be the drill asserting something the engine does not agree
   * with, which is the failure this whole folder is arranged against.
   *
   * **A split pot is not this.** There, both hands really do win and the
   * correct button is still only `split`; `DrillChoice.winning` is what marks
   * the two hands for the reveal. Correct answers and winning cards are
   * different questions and they are kept in different places.
   */
  answers?: readonly string[]
  /**
   * What settled it, taken from the same evaluation that set `answer` and wrote
   * `explanation`. One reading of the hand feeds the grade, the sentence and
   * the difficulty, so none of the three can disagree with the other two.
   */
  settledBy: SpotKind
  /**
   * What this spot is rated, on the same scale as the player's rating. Carried
   * on the drill rather than recomputed by whatever is scoring, for the same
   * reason the seed is: the spot answers for itself, forever.
   */
  difficulty: number
  /**
   * Why, in one sentence, written at generation time out of the same evaluation
   * that set `answer`. A drill that cannot explain its own answer is not a
   * drill we ship, so the generator throws that spot away instead.
   */
  explanation: string
}

/** What the runner shows once a choice is made. */
export interface Grade {
  correct: boolean
  /** The id of the correct choice, whether or not it was picked. */
  answer: string
  explanation: string
  /** What the spot was rated. What the answer is worth is arithmetic on this. */
  difficulty: number
}

/**
 * Why a generated spot was thrown away instead of shown. Generation is a
 * filtered stream, not a raw one, and this is the filter's vocabulary.
 *
 * - `one-sided`: the spot is a look rather than a question. On the ranking kind
 *   that means the two hands are more than one category apart. On the pricing
 *   kind it means no bet this pot could carry would make the answer the one the
 *   spot set out to ask for. On the strength kind it means one hand takes more
 *   than nine runouts in ten, so the other is drawing close to dead. All three
 *   are the same defect in different clothes: nothing on the screen is deciding
 *   anything.
 * - `unexplainable`: the winner cannot be explained from the same evaluation
 *   that graded it. Silence over noise, at generation time.
 *
 * The next three belong to "count your outs", and all three are about the
 * question being well posed rather than about the answer being computable. The
 * answer is always computable there, because it is a count of 44 showdowns.
 *
 * - `already-ahead`: the hero is winning or tied on the turn. "How many cards
 *   win it for you" has no honest answer when you are already there.
 * - `chop-possible`: some river splits the pot. Whether a chop counts as an out
 *   is a real disagreement between reasonable players, so the spot goes in the
 *   bin rather than the player being marked wrong for the other reading. The
 *   strength kind reuses it for a softer version of the same trouble: chops are
 *   normal on a flop and are counted as a half each, but a spot that splits more
 *   often than a third of the time is not asking which hand is the favourite.
 * - `drawing-dead`: nothing wins it. A true and useful fact about a hand, and a
 *   bad multiple-choice question: it makes "the lowest number" a free guess.
 *   The pricing kind rejects it too, where it means there is no draw left to
 *   put a price on.
 *
 * The last one belongs to "pot odds" and to "hand strength", and it means the
 * same thing on both: the two quantities the spot is about are inside four
 * points of each other.
 *
 * - `ambiguous`: on the pricing kind, what the hand gets there and what the pot
 *   is charging sit inside {@link https://github.com/playpip/cto/issues/55
 *   the margin}, where calling and folding are worth the same to within a
 *   rounding. On the strength kind it is the two hands themselves: a favourite
 *   by less than four points is a coin flip, and a coin flip has no answer a
 *   player could have read off the cards. In both cases a player who reads it
 *   the other way is not wrong, so the spot is not asked. The number is a
 *   judgement and wants play-testing, not theory.
 *
 * **This vocabulary was written before there was a kind that needed the last
 * one**, with two rules attached: that the rng handed to `estimateEquity` be
 * `mulberry32(drill.seed)`, and that iterations go up rather than down. Neither
 * applies, because the kind that arrived grades by enumeration instead — 44
 * showdowns, no rng at all. The margin survived the change and the rest did
 * not, which is the right way round: it is about the question being fair, not
 * about the estimate being steady.
 */
/**
 * The last one belongs to "which five play", and it is the same objection the
 * others make in a form only a kind with several right answers can have.
 *
 * - `free-guess`: too many of the twenty-one ways to take five from seven tie
 *   the best hand, so picking at random is a decent strategy. A spot where
 *   guessing does most of the work is not asking anything, which is exactly
 *   what `one-sided` means on the other kinds — it is spelled differently here
 *   because what is wrong with it is countable and that count is worth naming.
 */
export type RejectReason =
  | 'one-sided'
  | 'unexplainable'
  | 'already-ahead'
  | 'chop-possible'
  | 'drawing-dead'
  | 'ambiguous'
  | 'free-guess'

/** The result of generating at one seed: a spot, or the reason there isn't one. */
export interface Generated {
  drill: Drill | null
  rejected: RejectReason | null
}

/** Helpers so a generator reads as accept/reject rather than as null-juggling. */
export const accept = (drill: Drill): Generated => ({ drill, rejected: null })
export const reject = (rejected: RejectReason): Generated => ({ drill: null, rejected })
