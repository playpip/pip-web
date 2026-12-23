import type { LifetimeStats, RollPoint, VenueRecord } from '@/store/profile'
import type { SeatStats } from '@/lib/reads'
import type { PricedStreet } from '@/lib/coach'
import { bbPer100, emptyReviewStats, type EvidenceKey, type ReviewStats } from '@/lib/review/stats'
import { rollTrend } from '@/lib/rollRange'
import { venueById } from '@/config/venues'
import { STRONG } from '@/lib/report/strongPlayer'

// Coaching across hands — the membership's half of the coaching line.
//
// **The split, settled long before this file (Will, 2026-07-30): the hand is
// free, the player is paid.** `lib/coach.ts` reads one hand and stays
// `HandRecord -> HandRead | null`, and it must not grow a paid branch inside
// it. This module reads what you have done across every hand you have ever
// played and names what it costs you.
//
// The rule used to be written as "nothing here imports it", and that was a
// proxy for the real one rather than the thing itself. This file now takes the
// `PricedStreet` type from there, because there is one set of four streets and
// two spellings of it would be worse. **The property being protected is that
// `lib/coach.ts` never behaves differently for a member** — it holds by there
// being nothing in that file to gate, not by an import graph. See
// docs/membership.md.
//
// **This was left unspecced on purpose** (technology#56) until there was data
// to write it against, because a spec written first would have been a list of
// features we hoped the numbers supported. So everything below is derived from
// fields that are already persisted and already counted:
//
// - `tendencies`  — lifetime SeatStats for the hero. VPIP, aggression,
//   fold-to-bet and showdowns, counted hand by hand since v9.
// - `stats`       — lifetime counters, including showdowns actually won.
// - `venueRecords`— entries, wins and best finish per table.
// - `rollHistory` — the Roll sampled at every result since v7.
// - `reviewStats` — every priced decision, scored at the moment it was made
//   and summed in big blinds, since v20 (see lib/review/stats). The one input
//   that can say *where* the money goes rather than how often you fold.
//
// Nothing here is a model, a simulation or a guess. Every number is a ratio of
// two things that were counted.
//
// **Two rules this file holds itself to, and they are the reason it is worth
// paying for rather than just longer:**
//
// 1. **A leak carries its own sample.** Every finding says how many hands it is
//    drawn from, and none appears below its own minimum. A confident sentence
//    about eleven hands is worse than silence — it is the same mistake the
//    odds calculator prints an error bar to avoid.
// 2. **Every finding says one thing to do, in words a new player knows**
//    (Will, 2026-12-21). No "range", "showdown", "priced" or "big blinds per
//    hundred": the report read like its own source code, and the people it is
//    for could not follow it. The old rule 2 was that it never asks for more
//    hands; Will relaxed it the same day, so the report can name one thing to
//    work on and show whether it is improving (lib/report/focus), which needs
//    hands played since.

/** How many hands before this file will say anything at all about your play. */
export const DEEP_MIN_HANDS = 120
/** How many showdowns before the showdown findings are worth reading. */
export const DEEP_MIN_SHOWDOWNS = 25
/** How many results before the trend is a trend rather than a fortnight. */
export const DEEP_MIN_RESULTS = 12
/** How many priced decisions on a street before its cost is worth naming. */
export const DEEP_MIN_PRICED = 25
/**
 * Big blinds per hundred hands before a street is worth naming as *the* one.
 *
 * Under this it is noise dressed as a finding: the estimates behind it each
 * carry a band, and a street that has cost you a blind and a half over two
 * hundred hands has told you nothing you can act on.
 */
export const COSTLY_STREET_BB100 = 1.5

/**
 * Where a healthy number sits, per thing this file measures.
 *
 * **Named, because the report draws them.** Each finding below used to compare
 * against a literal, and the screen showed the sentence the comparison
 * produced. It now shows the number *on the band as well*, and a band typed out
 * a second time in a component is a band that disagrees with the sentence
 * beside it the first time somebody tunes one. So the meter and the verdict
 * read the same four numbers.
 *
 * `scale` is how much of the axis to draw — not a judgement, just the range a
 * human number lives in, so a marker at the far right means something.
 */
export const BANDS = {
  /** Hands entered voluntarily. */
  vpip: { band: [0.16, 0.55] as const, costlyAbove: 0.68, scale: [0, 1] as const },
  /** Share of continues that are bets or raises. */
  aggression: { band: [0.28, 0.72] as const, costlyBelow: 0.2, scale: [0, 1] as const },
  /**
   * Share of bets faced that get folded to, the big blind before the flop
   * included. So a player who picks their hands folds a lot: Pip's hardest
   * tables measure 58% to 67%. The top was 62% until 2026-12-23, which told a
   * strong player they fold too often.
   */
  foldToBet: {
    band: [0.3, 0.75] as const,
    costlyAbove: 0.85,
    costlyBelow: 0.2,
    scale: [0, 1] as const,
  },
  /** Share of showdowns reached that are won. */
  showdown: { band: [0.4, 0.75] as const, costlyBelow: 0.32, scale: [0, 1] as const },
} as const

export type LeakSeverity = 'watch' | 'costly'

/**
 * The number behind a finding, ready to draw.
 *
 * Optional because not every finding has one: "you have entered The Pub nine
 * times and never won it" is a fact, not a position on a scale, and a meter
 * under it would be decoration.
 */
export interface LeakMetric {
  /**
   * What is being measured, in two or three words.
   *
   * Not the finding's title: that is a verdict ("you enter too many pots") and
   * a verdict is the wrong thing to write beside a marker on a scale. The
   * meter says *what* is plotted; the card around it says what it means.
   */
  label: string
  value: number
  /** Where a healthy number sits, from `BANDS`. */
  band: readonly [number, number]
  /** The axis to draw it on. */
  scale: readonly [number, number]
  unit: 'percent' | 'bb'
}

export interface Leak {
  id: string
  /** What it is, in four or five words. */
  title: string
  /** The number, stated plainly, with the sample it came from. */
  finding: string
  /** What to do differently. One sentence, actionable at a table. */
  advice: string
  severity: LeakSeverity
  /** Hands (or showdowns, or results) this is drawn from. */
  sample: number
  metric?: LeakMetric
  /**
   * Which bucket of kept hands proves it, if any.
   *
   * The report's answer to "says who?" — the worst few hands this has actually
   * happened in, kept as `/hand` tokens (see lib/review/stats). A finding with
   * none is not weaker, it just is not the kind of claim a single hand can show.
   */
  evidence?: EvidenceKey
  /**
   * The two counts behind the finding and which way is better, for the
   * focus's progress (lib/report/focus): how often it has happened since the
   * player started working on it, against how often before.
   */
  counts?: { hit: number; of: number; better: 'lower' | 'higher' }
}

export interface DeepCoachInput {
  tendencies: SeatStats
  stats: LifetimeStats
  venueRecords: Record<string, VenueRecord>
  rollHistory: readonly RollPoint[]
  /**
   * The career table of priced decisions. Optional so a caller that predates it
   * — or a profile synced from a device that does — still gets a report, minus
   * the findings that need it.
   */
  reviewStats?: ReviewStats
}

/** One street's share of what the priced decisions cost. */
export interface StreetCost {
  street: PricedStreet
  /** Big blinds given up per hundred hands. */
  bbPer100: number
  /** Decisions the price could settle: right plus wrong, never the close ones. */
  settled: number
  right: number
}

export interface DeepRead {
  /** Findings, worst first. Empty when there is nothing worth saying. */
  leaks: Leak[]
  /** What is going right, so a report is not only a list of faults. */
  strengths: Leak[]
  /** Hands counted. Null when there are too few to say anything. */
  hands: number | null
  /**
   * Why there is nothing to report, when there is nothing to report. Null once
   * the sample is there. A blank screen with no explanation is the worst thing
   * a paid feature can render.
   */
  waitingFor: string | null
  /**
   * What the priced decisions have cost, in big blinds per hundred hands, and
   * the sample under it. Null until there are enough of them.
   */
  cost: {
    bbPer100: number
    right: number
    wrong: number
    /** Inside the noise floor — neither right nor wrong, and said so. */
    close: number
    hands: number
  } | null
  /** The same, split by street, worst first. Empty below the sample. */
  streets: StreetCost[]
}

const pct = (n: number) => `${Math.round(n * 100)}%`

/** When in a hand, in words: "the river" means nothing in a player's first week. */
export const STREET_WHEN: Record<PricedStreet, string> = {
  preflop: 'before the first three cards',
  flop: 'on the first three cards',
  turn: 'on the fourth card',
  river: 'on the last card',
}

/**
 * Read a player across every hand they have played.
 *
 * Pure: it is handed the four persisted shapes and returns findings. No store,
 * no clock, no randomness, so the same profile always produces the same report
 * and it can be tested without a browser.
 */
export function deepRead(input: DeepCoachInput): DeepRead {
  const { tendencies: t, stats, venueRecords, rollHistory } = input
  const review = input.reviewStats ?? emptyReviewStats()
  const hands = t.handsDealt

  if (hands < DEEP_MIN_HANDS) {
    return {
      leaks: [],
      strengths: [],
      hands: null,
      cost: null,
      streets: [],
      waitingFor: `Your report opens at ${DEEP_MIN_HANDS} hands. You have played ${hands}. Before that there is too little to go on.`,
    }
  }

  const leaks: Leak[] = []
  const strengths: Leak[] = []

  // --- how many hands you enter --------------------------------------------
  // The bands are the ones `lib/reads.ts` already uses on opponents, so the
  // coach and the player dialog cannot describe the same behaviour two ways.
  const vpip = t.vpipHands / hands
  const vpipMetric: LeakMetric = {
    label: 'Hands played',
    value: vpip,
    band: BANDS.vpip.band,
    scale: BANDS.vpip.scale,
    unit: 'percent',
  }
  if (vpip > BANDS.vpip.band[1]) {
    leaks.push({
      id: 'too-loose',
      title: 'You play too many hands',
      finding: `You played ${pct(vpip)} of the hands you were dealt, over ${hands} hands. A strong player plays ${pct(STRONG.played[0])} to ${pct(STRONG.played[1])}.`,
      advice:
        'Before the first three cards come, fold your weak hands unless you are one of the last to act. Two low cards that do not match are a fold.',
      counts: { hit: t.vpipHands, of: hands, better: 'lower' },
      severity: vpip > BANDS.vpip.costlyAbove ? 'costly' : 'watch',
      sample: hands,
      metric: vpipMetric,
      evidence: 'preflop-call',
    })
  } else if (vpip < BANDS.vpip.band[0]) {
    leaks.push({
      id: 'too-tight',
      title: 'You fold too many hands',
      finding: `You played only ${pct(vpip)} of the hands you were dealt, over ${hands} hands. Aim for at least ${pct(BANDS.vpip.band[0])}.`,
      advice:
        'When everyone before you has folded and you are one of the last to act, raise with more hands: any pair, any ace, or any two cards ten or higher.',
      counts: { hit: t.vpipHands, of: hands, better: 'higher' },
      severity: 'watch',
      sample: hands,
      metric: vpipMetric,
    })
  } else if (vpip <= STRONG.played[1]) {
    // Between here and the leak above there is nothing to say: it is not a
    // strength, and the comparison with a strong player shows it.
    strengths.push({
      id: 'selection',
      title: 'You pick good hands to play',
      finding: `You play ${pct(vpip)} of the hands you are dealt, which is a healthy amount.`,
      advice: 'Nothing to change here.',
      severity: 'watch',
      sample: hands,
      metric: vpipMetric,
    })
  }

  // --- betting versus calling ----------------------------------------------
  const actions = t.raises + t.calls
  if (actions >= 40) {
    const aggression = t.raises / actions
    const aggressionMetric: LeakMetric = {
      label: 'Bets and raises',
      value: aggression,
      band: BANDS.aggression.band,
      scale: BANDS.aggression.scale,
      unit: 'percent',
    }
    if (aggression < BANDS.aggression.band[0]) {
      leaks.push({
        id: 'passive',
        title: 'You call when you could bet',
        finding: `When you stay in a hand, you bet or raise only ${pct(aggression)} of the time and call the rest, over ${actions} moves.`,
        advice:
          'When you think you have the best hand, bet. A call only wins if your cards are best at the end. A bet also wins when they fold.',
        counts: { hit: t.raises, of: actions, better: 'higher' },
        severity: aggression < BANDS.aggression.costlyBelow ? 'costly' : 'watch',
        sample: actions,
        metric: aggressionMetric,
      })
    } else if (aggression > BANDS.aggression.band[1]) {
      leaks.push({
        id: 'over-aggressive',
        title: 'You bet with almost everything',
        finding: `When you stay in a hand, you bet or raise ${pct(aggression)} of the time, over ${actions} moves.`,
        advice:
          'Players who do not fold cannot be bluffed. On the last card, bet only when you expect a worse hand to call, and check the rest.',
        counts: { hit: t.raises, of: actions, better: 'lower' },
        severity: 'watch',
        sample: actions,
        metric: aggressionMetric,
      })
    } else if (aggression >= STRONG.betting[0]) {
      strengths.push({
        id: 'aggression',
        title: 'You bet your good hands',
        finding: `When you stay in a hand, you bet or raise ${pct(aggression)} of the time.`,
        advice: 'Nothing to change here.',
        severity: 'watch',
        sample: actions,
        metric: aggressionMetric,
      })
    }
  }

  // --- folding to bets ------------------------------------------------------
  if (t.betsFaced >= 40) {
    const foldRate = t.foldsToBet / t.betsFaced
    const foldMetric: LeakMetric = {
      label: 'Folds to a bet',
      value: foldRate,
      band: BANDS.foldToBet.band,
      scale: BANDS.foldToBet.scale,
      unit: 'percent',
    }
    if (foldRate > BANDS.foldToBet.band[1]) {
      leaks.push({
        id: 'folds-to-pressure',
        title: 'You fold too often when someone bets',
        finding: `You folded to ${pct(foldRate)} of the bets made against you, over ${t.betsFaced} bets.`,
        advice:
          'A small bet into a big pot is cheap to call. When the bet is less than half the pot and you have a pair or better, call.',
        counts: { hit: t.foldsToBet, of: t.betsFaced, better: 'lower' },
        severity: foldRate > BANDS.foldToBet.costlyAbove ? 'costly' : 'watch',
        sample: t.betsFaced,
        metric: foldMetric,
        evidence: 'tight-fold',
      })
    } else if (foldRate < BANDS.foldToBet.band[0]) {
      leaks.push({
        id: 'cannot-fold',
        title: 'You call too many bets',
        finding: `You folded to only ${pct(foldRate)} of the bets made against you, over ${t.betsFaced} bets.`,
        advice:
          'Before you call, ask which hands you beat. If you only beat a bluff, and the bet is big, fold.',
        counts: { hit: t.foldsToBet, of: t.betsFaced, better: 'higher' },
        severity: foldRate < BANDS.foldToBet.costlyBelow ? 'costly' : 'watch',
        sample: t.betsFaced,
        metric: foldMetric,
        evidence: 'loose-call',
      })
    } else {
      strengths.push({
        id: 'discipline',
        title: 'You fold about the right amount',
        finding: `You fold to ${pct(foldRate)} of the bets made against you, over ${t.betsFaced} bets.`,
        advice: 'Nothing to change here.',
        severity: 'watch',
        sample: t.betsFaced,
        metric: foldMetric,
      })
    }
  }

  // --- what happens when you get there -------------------------------------
  // Both directions are real findings, and the high one is the counter-intuitive
  // one worth paying for: winning almost every showdown means the hands you
  // folded on the way were winners too.
  if (t.showdowns >= DEEP_MIN_SHOWDOWNS) {
    const winRate = stats.showdownsWon / t.showdowns
    const showdownMetric: LeakMetric = {
      label: 'Won at the end',
      value: winRate,
      band: BANDS.showdown.band,
      scale: BANDS.showdown.scale,
      unit: 'percent',
    }
    if (winRate < BANDS.showdown.band[0]) {
      leaks.push({
        id: 'paying-off',
        title: 'You lose too often when the cards are shown',
        finding: `You won ${pct(winRate)} of the ${t.showdowns} hands you played to the end, where the cards are turned over.`,
        advice:
          'The last call costs the most. On the final card, when they bet big and you have one pair or less, fold.',
        counts: { hit: stats.showdownsWon, of: t.showdowns, better: 'higher' },
        severity: winRate < BANDS.showdown.costlyBelow ? 'costly' : 'watch',
        sample: t.showdowns,
        metric: showdownMetric,
        evidence: 'river-call',
      })
    } else if (winRate > BANDS.showdown.band[1]) {
      leaks.push({
        id: 'too-selective-late',
        title: 'You fold hands that would have won',
        finding: `You won ${pct(winRate)} of the ${t.showdowns} hands you played to the end. That is so high that you must be folding winning hands before the end.`,
        advice:
          'With a middling hand like one pair, stay in to the last card more often when the bets are small.',
        counts: { hit: stats.showdownsWon, of: t.showdowns, better: 'lower' },
        severity: 'watch',
        sample: t.showdowns,
        metric: showdownMetric,
      })
    } else {
      strengths.push({
        id: 'showdown',
        title: 'You win your share at the end',
        finding: `You won ${pct(winRate)} of the ${t.showdowns} hands you played to the end.`,
        advice: 'Nothing to change here.',
        severity: 'watch',
        sample: t.showdowns,
        metric: showdownMetric,
      })
    }
  }

  // --- where the money actually leaves by -----------------------------------
  //
  // **This is the finding none of the rates above can make.** "You win 38% of
  // your showdowns" is true and it does not say that the river is costing four
  // big blinds a hundred hands while the flop is costing nothing. Every number
  // here is a sum of decisions that were each priced at the moment they were
  // made (lib/review/stats) — counted, not modelled.
  const streets: StreetCost[] = (['preflop', 'flop', 'turn', 'river'] as const)
    .map((street) => {
      const tally = review.byStreet[street]
      const rate = bbPer100(tally, review.hands)
      // Settled, not priced: a spot the estimate could not call is in neither
      // column, so "51 of 80" would be quietly counting it as a failure.
      const settled = tally.priced - (tally.close ?? 0)
      return rate === null ? null : { street, bbPer100: rate, settled, right: tally.right }
    })
    .filter((s): s is StreetCost => s !== null && s.settled >= DEEP_MIN_PRICED)
    .sort((a, b) => b.bbPer100 - a.bbPer100)

  const leakiest = streets[0]
  if (leakiest && leakiest.bbPer100 >= COSTLY_STREET_BB100) {
    leaks.push({
      id: `leaky-${leakiest.street}`,
      title: `Most of your mistakes come ${STREET_WHEN[leakiest.street]}`,
      finding: `You got ${leakiest.right} of your ${leakiest.settled} calls and folds ${STREET_WHEN[leakiest.street]} right. The wrong ones cost you more than at any other point in a hand.`,
      advice:
        leakiest.street === 'river'
          ? 'On the last card there is nothing left to hope for. Fold hands that only beat a bluff.'
          : `Before you call ${STREET_WHEN[leakiest.street]}, compare the bet with the pot. A big bet needs a strong hand or a strong draw to call.`,
      counts: { hit: leakiest.right, of: leakiest.settled, better: 'higher' },
      severity: leakiest.bbPer100 >= 4 ? 'costly' : 'watch',
      sample: leakiest.settled,
      evidence: leakiest.street === 'river' ? 'river-call' : undefined,
    })
  }

  // Which way the mistakes go, when there are enough of them to have a shape.
  const calls = review.calls
  const folds = review.folds
  if (calls.priced + folds.priced >= DEEP_MIN_PRICED * 2) {
    const callCost = calls.bbLost
    const foldCost = folds.bbLost
    if (callCost > foldCost * 2) {
      leaks.push({
        id: 'costly-calls',
        title: 'Your mistakes are mostly calls',
        finding: `Of what your mistakes cost you, ${pct(callCost / (callCost + foldCost))} went on calls you should have folded, over ${calls.priced + folds.priced} calls and folds.`,
        advice:
          'You do not fold too much. You call too much. Fold one more time a game with the hand you are unsure about.',
        severity: 'watch',
        sample: calls.priced + folds.priced,
        evidence: 'loose-call',
      })
    } else if (foldCost > callCost * 2) {
      leaks.push({
        id: 'costly-folds',
        title: 'Your mistakes are mostly folds',
        finding: `Of what your mistakes cost you, ${pct(foldCost / (callCost + foldCost))} went on folds you should have called, over ${calls.priced + folds.priced} calls and folds.`,
        advice:
          'When the pot is big and the bet is small, calling is usually right, even with a weak hand.',
        severity: 'watch',
        sample: calls.priced + folds.priced,
        evidence: 'tight-fold',
      })
    }
  }

  // --- the table you keep going back to ------------------------------------
  // Entries and wins are counted per venue, so this is arithmetic rather than a
  // judgement. Only fires on a real sample at one table, because "0 from 3" is
  // not a pattern.
  const worst = Object.entries(venueRecords)
    .filter(([, r]) => r.entered >= 10)
    .map(([id, r]) => ({ id, ...r, rate: r.won / r.entered }))
    .sort((a, b) => a.rate - b.rate)[0]
  if (worst && worst.won === 0) {
    leaks.push({
      id: 'wrong-table',
      title: 'One table keeps beating you',
      // The record is keyed by id; the player knows the table by its name.
      finding: `You have entered ${venueById(worst.id)?.name ?? 'one table'} ${worst.entered} times and not won it.`,
      advice:
        'Drop down a table and win there first. The players are easier and the lessons cost less.',
      severity: 'costly',
      sample: worst.entered,
    })
  }

  // --- which way it is going ------------------------------------------------
  // The Roll at every recorded result. Halves compared rather than a fitted
  // line: a line implies a precision this sample does not have.
  if (rollHistory.length >= DEEP_MIN_RESULTS) {
    // The same function the graph's own sentence uses (lib/rollRange), so a
    // finding here and the line above the chart cannot disagree about which
    // way a run of results went.
    const trend = rollTrend(rollHistory)
    if (trend === 'up') {
      strengths.push({
        id: 'trending-up',
        title: 'Your chips are going up',
        finding: `Over your last ${rollHistory.length} games, you had more chips in the second half than in the first.`,
        advice: 'Whatever changed, keep doing it.',
        severity: 'watch',
        sample: rollHistory.length,
      })
    } else if (trend === 'down') {
      leaks.push({
        id: 'trending-down',
        title: 'Your chips are going down',
        finding: `Over your last ${rollHistory.length} games, you had fewer chips in the second half than in the first.`,
        advice: 'Play a cheaper table until the mistakes above come down, then move back up.',
        severity: 'watch',
        sample: rollHistory.length,
      })
    }
  }

  // Worst first, and within a severity the bigger sample first: a finding drawn
  // from 400 hands outranks one drawn from 45.
  const rank = (a: Leak, b: Leak) =>
    a.severity === b.severity ? b.sample - a.sample : a.severity === 'costly' ? -1 : 1
  leaks.sort(rank)

  const close = (calls.close ?? 0) + (folds.close ?? 0)
  const settled = calls.priced + folds.priced - close
  const cost =
    settled >= DEEP_MIN_PRICED
      ? {
          bbPer100: ((calls.bbLost + folds.bbLost) / review.hands) * 100,
          right: calls.right + folds.right,
          wrong: settled - (calls.right + folds.right),
          close,
          hands: review.hands,
        }
      : null

  return { leaks, strengths, hands, waitingFor: null, cost, streets }
}
