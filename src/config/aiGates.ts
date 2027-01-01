// The postflop gates the AI bets and raises on, in one place so that anything
// quoting them imports them instead of typing them.
//
// They live in config rather than beside the code that uses them for one
// reason: `src/lib/poker/ai/policy.ts` pulls in the equity simulator and the
// engine, so a page importing a number out of it would ship the whole AI to a
// reader who only wanted the number. Nothing here imports anything.
//
// Same rule as src/config/potOdds.ts: the heads-up absolutes are derived, not
// written down, so a change to a multiple moves everything quoting it.

/**
 * Each gate as a multiple of a fair share of the pot, `1 / (opponents + 1)`,
 * which is what "ahead of this field" means. An equity number is not the same
 * size against one opponent as against three, and these used to be absolutes
 * written for a heads-up pot. See `decideAction` for the defect that caused.
 */
export const POSTFLOP_GATE = {
  /** Bet an unbet pot above this. */
  lead: 1.24,
  /** Raise for value above this. */
  raiseValue: 1.56,
  /** Raise thin above this. */
  raiseThin: 1.2,
  /** Bluff only below this. */
  bluffCeiling: 0.8,
} as const

/**
 * The band between `bluffCeiling` and `lead` is every holding too good to be a
 * bluff and not good enough to be value, which heads-up is 0.40 to 0.62: draws
 * and marginal made hands, the hands semi-bluffing exists for. `decideAction`
 * had no branch for it, so it could not be bet at any table, at any aggression,
 * ever. `pnpm lead-band` measures how wide it is (technology#79).
 *
 * How often the AI bets it, before position damps it. Deliberately below the
 * value-bet frequency (`0.35 + aggression * 0.55`) at every aggression the
 * ladder ships, because a hand that is not worth value is not bet like one, and
 * deliberately above the bluff frequency, because it holds something.
 *
 * **These two numbers are the tuning knob and nothing else is.** Measured over
 * 300 hands a venue with every seat on its shipped profile, they take the flop
 * lead rate from 15.6% to 21.6% at Friends' Garage and 31.1% to 39.5% at The
 * Main Event, and the turn from 12.1% to 17.6% and 22.5% to 30.9%. Whether that
 * is the right amount is a question about how the table *feels*, which no
 * simulation here can answer: re-run `pnpm lead-band` after moving either.
 */
export const SEMI_BLUFF = {
  /** Frequency floor, before aggression and position. */
  base: 0.18,
  /** What aggression adds to it. */
  perAggression: 0.45,
  /** Size as a fraction of the pot, under a value bet's 0.55 to 0.80. */
  size: 0.45,
} as const

/** A fair share of the pot heads-up, which is exactly a half. */
export const HEADS_UP_FAIR_SHARE = 1 / (1 + 1)

/**
 * The same four gates as the heads-up equity absolutes they replaced: 0.62,
 * 0.78, 0.6 and 0.4. Every multiple reproduces its absolute exactly, which is
 * why the change moved no heads-up pot and could ship without a playtest of
 * all 29 tables. `tests/ai.test.ts` pins all four.
 */
export const POSTFLOP_GATE_HEADS_UP = {
  lead: POSTFLOP_GATE.lead * HEADS_UP_FAIR_SHARE,
  raiseValue: POSTFLOP_GATE.raiseValue * HEADS_UP_FAIR_SHARE,
  raiseThin: POSTFLOP_GATE.raiseThin * HEADS_UP_FAIR_SHARE,
  bluffCeiling: POSTFLOP_GATE.bluffCeiling * HEADS_UP_FAIR_SHARE,
} as const

/**
 * Preflop the gates are holding quality, not equity, so they are a different
 * quantity from the four above and do not scale with the field. `raiseValue`
 * reading 0.62 here is a coincidence, not the same 0.62.
 */
export const PREFLOP_RAISE_STRENGTH = 0.62

/** The widening band a loose or aggressive seat also comes in with. */
export const PREFLOP_RAISE_THIN_STRENGTH = 0.55

/**
 * What the AI does with the story of the hand (`lib/poker/ai/line.ts`). Every
 * frequency here is multiplied by `skill`, so the soft end of the ladder plays
 * each street on its own, as it always has, and the top plays the hand.
 *
 * Tuned against `pnpm ai-stats`, whose reference column is a solid regular.
 */
export const LINE = {
  /**
   * Extra chance the preflop raiser bets a flop it would otherwise check, heads
   * up (halved multiway). Moves The Main Event's c-bet from 52% toward the
   * 55-70% a regular bets.
   */
  cbet: 0.2,
  /** Its size, before `disguised` blends it toward value at the top. */
  cbetSize: 0.4,
  /**
   * Chance a monster checks to the preflop raiser behind it on the flop or
   * turn, to raise when they bet. Equity has to clear `trapGate` times a fair
   * share of the pot, which heads-up is 0.875.
   */
  trap: 0.2,
  trapGate: 1.75,
  /**
   * River bluff frequency, as a multiple of the profile's `bluff`, for a seat
   * that has led every street before it: the bet that finishes the story.
   */
  storyBluff: 1.5,
  /** How much a check-raise adds to the read of the raiser's range. */
  checkRaiseRead: 0.15,
} as const

/**
 * Betting a hand that is well ahead (`AiExperiment.sureValue`). The value-bet
 * frequency is a personality number, `0.35 + aggression * 0.55`, whatever the
 * hand: so the top of the ladder checked the nuts back on the river one time
 * in four, and the middle one time in three, which is chips left on the table
 * with nothing bought for them (the Pip Rating's calibration found it,
 * docs/rating.md, 2026-12-07).
 *
 * Past `gate` times a fair share of the pot (0.75 heads-up), the frequency
 * closes the gap to always by `skill`: all of it when the check would end the
 * street or it is the river, `early` of it with players still to act on the
 * flop or turn, where a check can still be a trap.
 */
export const SURE_VALUE = {
  gate: 1.5,
  early: 0.5,
} as const

/** How strongly each character habit shows (see `Habit` in ai/policy). */
export const HABIT = {
  /** Chance the barreler bets a checked turn, whatever it holds. */
  barreler: 0.5,
  /** The caller's continue threshold, as a share of everybody else's. */
  caller: 0.75,
  /** Chance the trapper checks a big hand to the raiser, and the gate for it. */
  trapper: 0.6,
  trapperGate: 1.5,
  /** Chance the positional player bets a checked pot it is last to act in. */
  positional: 0.3,
  /**
   * The shifter plays against its own image. `shifter` is how far its bluffing
   * moves for a full step of image (seen betting everything: that much less;
   * seen betting only the goods: that much more), and `shifterValue` how far
   * its value bets thin out or tighten up the other way.
   */
  shifter: 0.9,
  shifterValue: 0.12,
  /** And how far its draws and continuation bets move with its bluffs. */
  shifterPress: 0.4,
  /** Added to the chance the three-bettor re-raises an open with a playable hand, and its wider range. */
  threeBettor: 0.22,
  threeBettorShare: 1.45,
  /** The small-ball player's bets as a share of everybody else's, and how much wider it opens and continues. */
  smallBall: 0.6,
  smallBallOpen: 1.2,
  smallBallCbet: 1.2,
  /** The overbettor's turn and river bets as a multiple, and how much more hand its value bets need. */
  overbettor: 1.8,
  overbettorGate: 1.1,
  /** Chance the check-raiser raises a bet it checked to with a hand worth raising, and its bluff multiple. */
  checkRaiser: 0.5,
  checkRaiserBluff: 2,
} as const

/**
 * First-in opening (see `decideAction`): the share of all starting hands a
 * seat opens, by how many players are still to act behind it. The base is a
 * solid regular's six-handed ranges, under the gun at 15% out to the button
 * at 42%, scaled by `loosest - perTightness * tightness` and never past them.
 *
 * The scale is steep on purpose. The ladder enters fewer pots at every rung
 * (`tests/ai.test.ts`), the top rungs sit 0.02 to 0.05 of tightness apart, and
 * a higher rung reaches for these ranges more often because it has more
 * skill. A scale that left them near a regular's made the Penthouse play more
 * hands than the Casino. So the top of the ladder stays the nits it was
 * designed as, just ones that raise or fold: The Main Event (0.6) opens about
 * half the reference, 8% under the gun and 21% on the button.
 */
export const OPENING = {
  /** Index = players behind: 1 is the small blind, 5 is under the gun. */
  shareByBehind: [0.42, 0.38, 0.42, 0.26, 0.19, 0.15],
  loosest: 1.5,
  perTightness: 1.65,
} as const

/**
 * Opening by the chart (`AiExperiment.chartOpens`). First in from the four
 * seats the opening chart covers, with `fromBb` big blinds or more behind,
 * a seat opens exactly the hands the chart the guides teach opens there
 * (`opensHand` in config/positions) and folds the rest. It is the chart the
 * Pip Rating grades a first move against (`lib/rating/preflop`), so a seat
 * that plays it gives nothing away there.
 *
 * How often a seat reaches for the chart rises with skill: never at
 * `fromSkill` or below, always at a skill of 1. Otherwise it opens as it
 * always has, by `OPENING` scaled down by its tightness.
 */
export const CHART_OPENS = {
  fromBb: 25,
  fromSkill: 0.7,
} as const

/**
 * Re-raises before the flop, under the `preflopRanges` experiment (see
 * `lib/poker/ai/preflopRanges.ts`). Every range is a share of all starting
 * hands; each raise level is a fraction of the one before it, the way a
 * regular's 3-bet range is a slice of the opens it faces.
 */
export const PREFLOP_RANGES = {
  /** A 3-bet range is this share of the opener's range, plus `threeBetFloor`. */
  threeBetOfOpen: 0.3,
  threeBetFloor: 0.02,
  /** And never wider than this, against a button that opens everything. */
  threeBetMax: 0.15,
  /** A 4-bet range is this share of the 3-bet range it answers. */
  fourBetOf3Bet: 0.35,
  /** The narrowest range anybody raises with: about QQ+ and AK. */
  floor: 0.02,
  /** The widest a known maniac's raise is ever read as. */
  widest: 0.6,
  /**
   * What share of its showdown equity a call before the flop gets to keep. A
   * call that buys a flop does not realise all of it: out of position, against
   * the range that raised, it gives some up on every later street.
   */
  realize: 0.85,
  /** Extra equity a tight seat asks for, before the field scale. */
  perTightness: 0.06,
  /**
   * Bluff re-raises, as a multiple of the profile's `bluff`. The shipped
   * branch fires at half of it, which at the top of the ladder re-raised one
   * folding hand in ten. Lower than this, the big blind folded to steals more
   * than it already does (`pnpm ai-stats`).
   */
  bluff: 0.3,
} as const

/**
 * Raised pots before the flop, under `AiExperiment.raisedPots` (issue #385):
 * which seat opened decides how much of the big blind plays on, how often a
 * seat in position re-raises, and what the opener does when that happens.
 *
 * How often a seat plays this way rises with skill, as `CHART_OPENS` does: never
 * at `fromSkill` or below, always at a skill of 1. It is worth 4 big blinds per
 * 100 hands at The Main Event and nothing at Downtown Casino (0.64).
 */
export const RAISED_POTS = {
  fromSkill: 0.7,
  /** With this many big blinds or more behind, both ways; shorter plays as before. */
  fromBb: 25,
  /**
   * The big blind plays on with `defend * sqrt(open)` of its hands against one
   * raiser, at the price of a raise to 2.5 big blinds, and fewer the worse the
   * price. A root, because a wider open is answered wider but never one for
   * one: 41% against under the gun's 15%, 68% against the button's 42%.
   */
  defend: 1.05,
  defendPrice: 0.27,
  /** In position, a re-raise is this share of the open, less `reRaiseLess`. */
  reRaiseOfOpen: 0.6,
  reRaiseLess: 0.01,
  /** The floor under a re-raiser's range before the flop, in place of `TUNED_FLOOR`. */
  floor: 0.003,
  /** `PREFLOP_RANGES.realize` split by who acts last after the flop. */
  realizeInPosition: 0.97,
  realizeOutOfPosition: 0.8,
} as const

/**
 * The lowest table skill (`AiProfile.skill`, read off the venue) that plays
 * with ranged reads: weighted opponent ranges, re-raises read by 3-bet rate
 * and the rest of `RANGED_AI` (`lib/poker/ai/tableAi.ts`). Every table below
 * it, and the Daily at any tier, plays the AI it always has, decision for
 * decision.
 *
 * The line is drawn by measurement (`pnpm bot-duel`, the same cards dealt to
 * both versions with seats swapped). The Pool Hall (0.44) is the softest rung
 * where ranged reads beat the old AI on both seeds, and the gain grows with
 * skill up to The Main Event; at The Pub (0.36) it was too small to tell, and
 * at the Garage there was none, while both gave more away to a player who
 * shoves every decent hand.
 */
export const RANGED_AI_FROM_SKILL = 0.44
