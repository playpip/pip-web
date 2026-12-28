import { type MembersOnly, featureForDrill, included, membershipFor } from '@/config/membership'
import type { DrillKindId } from '@/lib/drills/types'

// The drills' table of contents. Each kind is a screen in the app, under
// /game/drills/<id>, and this registry drives both the index and the route's
// static params, so a new kind is a generator and one entry here.
//
// **Drills are app, not content.** They sit inside the game next to the tables
// rather than on a page of the website: a drill is something you play, and the
// prose about poker lives in /learn on the other side of the wall. Nothing here
// carries meta titles or sitemap dates for that reason.
//
// Practice, not prose: a drill generates a spot, asks you to decide, and grades
// it out of the engine. That is the line the written guides stay on the other
// side of (see src/config/learnExamples.ts): a guide's widget illustrates what
// its page already says and never generates anything.
//
// **Nothing here is metered, and that is not the same as nothing being kept.**
// A rating, a best run and an accuracy per kind live on the profile and follow
// the account (see lib/drills/rating.ts). What may never exist is a number you
// run out of: no counter of how many you have left, no lockout, no
// interstitial. "Which hand wins" is free forever by ruling (technology#38) and
// unlimited is the half of that which is easiest to erode for a good reason.
// **Unmetered applies to the paid kind too**: what the membership buys is
// another whole kind, played as often as you like, not an allowance of spots.
//
// **A kind is free or it is the membership's, and there is no third thing.**
// `membersOnly` is the whole of it: no sampling, no "three a week", no trial
// that ends mid-session. That shape is not available to us on purpose, because
// metered puzzles are the exact behaviour this app is positioned against. What
// we sell is another whole kind, never a slice of this one.

export interface DrillKind extends MembersOnly {
  /** URL segment under /game/drills, and the kind's id in the engine. */
  id: DrillKindId
  /** The kind's name, on the index tile and at the top of its screen. */
  title: string
  /** One line under the title on the index. What you are about to do. */
  blurb: string
  /** The question itself, asked once per spot above the board. */
  question: string
  /**
   * How many community cards this kind's spots deal.
   *
   * Here rather than measured off a generated spot, because the one place it is
   * needed is the frame *before* a spot exists: the runner and the room both
   * draw card backs until the client has dealt, and a placeholder of the wrong
   * width makes the spot arriving a jump rather than a deal. A finished board
   * is five, a turn is four and a flop is three.
   */
  boardCards: number
  // `membersOnly` comes from MembersOnly in config/membership.ts, which is also
  // where the argument for why an absent flag means free forever lives. It used
  // to be written out here; venues, cosmetics and formats now carry the same
  // flag and one copy of that reasoning is the point.
}

// **No seed lives here.** It used to: a `firstSeed` per kind, fixed so that the
// prerendered screen and the hydrated screen could not disagree about the
// cards. They agreed, and the cost was that every visit to the screen — and
// every tile on the index — opened on that one spot for the life of the build
// (Will, 14 Aug). Both screens deal from `randomSeed()` on mount now, and show
// card backs for the frame before it lands.

// **In ladder order, easiest first, and the order is load-bearing**
// (Will, 2026-09-21). The room used to open on "Which hand wins?", which is the
// whole ranking table applied to two seven-card hands, and a beginner's next
// step up from there was counting outs. There was no first rung. The two kinds
// at the top of this list are that rung: read the hand in front of you, then
// say exactly which five of the seven make it. Everything below them assumes
// both, and now says so by sitting below them.
export const DRILL_KINDS: DrillKind[] = [
  {
    id: 'whats-your-hand',
    title: 'What have you got?',
    blurb: 'Your two cards, a finished board. Name the hand you are holding.',
    question: 'What have you got?',
    boardCards: 5,
  },
  {
    id: 'which-five-play',
    title: 'Which five play?',
    blurb: 'Seven cards are yours to use and only five of them count. Tap the five.',
    question: 'Tap the five cards that play.',
    boardCards: 5,
    membersOnly: true,
  },
  // **The second practice pack, and the first asked before the flop**
  // (2026-09-23). It folds round to you: raise or fold. Registered as a kind
  // rather than as a mode of anything (technology#86's test) because no kind
  // asks this question — there is no board, no price and no showdown, and its
  // answer key is the starting-hand chart. A mode of "which hand wins" would
  // pour a preflop chart reading into a rating that means reading a showdown.
  //
  // Sits here, third, because the ladder is in order of difficulty and its
  // spots are rated beside the reading kinds (see OPEN_BASE): knowing which
  // hands to play is the step after knowing what you hold, and it needs no
  // arithmetic. It chooses hands rather than pricing them, which puts it on the
  // same side of the line as the Position lesson that leads into it: that is
  // the membership's (Level 2 of Lessons with Webb), and the flag is here in the
  // commit that registers it, as rule #8 requires.
  {
    id: 'open-or-fold',
    title: 'Open or fold',
    blurb: 'It folds round to you. Your seat, your two cards, a hundred big blinds: raise or fold?',
    question: 'It folds to you. Raise or fold?',
    boardCards: 0,
    membersOnly: true,
  },
  // **Facing a raise** (2026-12-27). Open-or-fold's next question: somebody got
  // there first, so fold, call or re-raise. A kind of its own because its answer
  // key is: the opening chart has nothing to say once there is a raise in
  // (config/facingRaise). Three answers and somebody else's seat to read put it
  // one step up. The membership's, like the pack it follows, flagged in the
  // commit that registers it (rule #8).
  {
    id: 'facing-a-raise',
    title: 'Facing a raise',
    blurb: 'Somebody raised before you. Look at who it was: fold, call or re-raise?',
    question: 'Somebody has raised. Fold, call or re-raise?',
    boardCards: 0,
    membersOnly: true,
  },
  {
    id: 'which-hand-wins',
    title: 'Which hand wins?',
    blurb: 'Two hands, a finished board, one question. Harder spots are worth more.',
    question: 'Which hand takes it?',
    boardCards: 5,
  },
  {
    id: 'count-your-outs',
    title: 'Count your outs',
    blurb: 'Both hands face up on the turn, one card to come. How many of them win it for you?',
    question: 'How many cards left win it for you?',
    boardCards: 4,
    membersOnly: true,
  },
  {
    id: 'pot-odds',
    title: 'Pot odds',
    blurb:
      'They have bet the turn. Both hands are face up, one card is to come: is the price right?',
    question: 'Call or fold?',
    boardCards: 4,
    membersOnly: true,
  },
  {
    id: 'hand-strength',
    title: 'Who gets there?',
    blurb: 'Two hands face up on the flop, two cards still to come. Which one wins it more often?',
    question: 'Which hand is the favourite?',
    boardCards: 3,
    membersOnly: true,
  },
  // **Shove or fold, the short-stack pack** (2026-09-24). It folds to you in a
  // tournament with three to fifteen big blinds: all in, or fold. A kind rather
  // than a mode of open-or-fold because the answer key is a different thing
  // entirely — not the starting-hand chart the free guides teach at a hundred
  // big blinds, but a line of expected value over Nash calling ranges for the
  // seat and the stack (lib/drills/shoveRange.ts). Pouring it into the
  // open-or-fold rating would make that number mean a chart and a sum at once.
  //
  // It prices a hand — the blinds against a call — so it is the membership's,
  // and the flag is here in the commit that registers it, as rule #8 requires.
  // Sits after the flop kind: preflop, but with arithmetic in it.
  {
    id: 'shove-or-fold',
    title: 'Shove or fold',
    blurb: 'A tournament, a short stack, and it folds to you. All in, or let it go?',
    question: 'It folds to you. All in or fold?',
    boardCards: 0,
    membersOnly: true,
  },
  // **Bet or check, the river pack's mirror** (2026-09-24). It is checked to
  // you on the river with a hand: bet for value, or check it back. Its own kind
  // because its answer key is its own: not a price against what bets, but a
  // half against what calls (lib/drills/valueRange.ts), and folding it into the
  // river pack's rating would make one number mean both seats.
  //
  // It prices a hand, so it is the membership's, flagged in the commit that
  // registers it (rule #8). One rung under the river call: the line it is
  // measured against is always a half, where a call has a price to work out.
  {
    id: 'bet-or-check',
    title: 'Bet or check',
    blurb:
      'It is checked to you on the river. Work out what calls, and bet if you beat most of it.',
    question: 'It is checked to you. Bet or check?',
    boardCards: 5,
    membersOnly: true,
  },
  // **When to check** (2026-12-28, Will: "a lesson and drill on when to check").
  // The turn, checked to you, with a card to come: bet it or take the card. A
  // kind beside bet-or-check because its answer key is another thing: every
  // river dealt against every hand they could have, folds and all
  // (lib/drills/turnRange), and not only the hands that pay. It prices a hand,
  // so it is the membership's, flagged in the commit that registers it.
  {
    id: 'when-to-check',
    title: 'When to check',
    blurb: 'It is checked to you with one card still to come. Bet, or see it for free?',
    question: 'It is checked to you on the turn. Bet or check?',
    boardCards: 4,
    membersOnly: true,
  },
  // **The first practice pack, and a kind rather than a mode** (2026-09-23). A
  // short lesson, then spots, graded like every kind here. It is registered
  // rather than hung off `pot-odds` the way play-it-out is (technology#86)
  // because it asks a different question with a different answer key: not "does
  // your draw get there often enough" against a hand or a sampled range, but
  // "how much of what bets like this do you beat", counted exactly against a
  // range you are shown. Folding it into the pot odds rating would make that
  // number mean two things, which is the reason play-it-out keeps its own
  // record too. As a kind it gets a rating, a ladder, a tile and a route that
  // the coaching report can link to — see RIVER_PACK_ID.
  //
  // It prices a hand, so it is the membership's (docs/membership.md: the free
  // half teaches reading a hand, the paid half pricing one), and the flag is
  // here in the commit that registers it, as rule #8 requires.
  {
    id: 'calling-the-river',
    title: 'Calling the river',
    blurb: 'They have bet the river. Work out what bets like this, weigh the price, call or fold.',
    question: 'They have bet the river. Call or fold?',
    boardCards: 5,
    membersOnly: true,
  },
]

/**
 * The river pack's id, and its route is `/game/drills/${RIVER_PACK_ID}`.
 *
 * **Stable on purpose**: the coaching report's `paying-off` and
 * `folds-to-pressure` leak cards are meant to link here, and the id is also the
 * key the pack's record is kept under on the profile, so renaming it would
 * orphan everybody's rating. Change the title freely; never this.
 */
export const RIVER_PACK_ID = 'calling-the-river' satisfies DrillKindId

/**
 * The open-or-fold pack's id, and its route is `/game/drills/${OPEN_PACK_ID}`.
 *
 * **Stable for the same reasons as {@link RIVER_PACK_ID}**: the coaching
 * report's `too-loose`, `too-tight` and `selection` cards link here, the
 * Position lesson hands into it, and the pack's record is kept under this key
 * on the profile. Rename the title freely; never this.
 */
export const OPEN_PACK_ID = 'open-or-fold' satisfies DrillKindId

/**
 * The bet-or-check pack's id, and its route is `/game/drills/${BET_PACK_ID}`.
 *
 * **Stable for the same reasons as {@link RIVER_PACK_ID}**: the course and the
 * coaching report are meant to link here, and the pack's record is kept under
 * this key on the profile. Rename the title freely; never this.
 */
export const BET_PACK_ID = 'bet-or-check' satisfies DrillKindId

/**
 * The shove-or-fold pack's id, and its route is `/game/drills/${SHOVE_PACK_ID}`.
 *
 * **Stable for the same reasons as {@link RIVER_PACK_ID}**. Rename the title
 * freely; never this.
 */
export const SHOVE_PACK_ID = 'shove-or-fold' satisfies DrillKindId

/**
 * The facing-a-raise pack's id, and its route is `/game/drills/${FACING_PACK_ID}`.
 *
 * **Stable for the same reasons as {@link RIVER_PACK_ID}**. Rename the title
 * freely; never this.
 */
export const FACING_PACK_ID = 'facing-a-raise' satisfies DrillKindId

/**
 * The when-to-check pack's id, and its route is `/game/drills/${CHECK_PACK_ID}`.
 *
 * **Stable for the same reasons as {@link RIVER_PACK_ID}**: the lesson of the
 * same name hands into it. Rename the title freely; never this.
 */
export const CHECK_PACK_ID = 'when-to-check' satisfies DrillKindId

/**
 * Your mistakes: the drill made out of your own games (lib/mistakes).
 *
 * **Not a {@link DrillKind}.** A kind is a generator with a ladder and a
 * rating, and these spots are not generated: they are the hands you played, and
 * a rating of them would only measure which mistakes you happened to make. So
 * it has its own route and its own place at the top of the shelf, and nothing
 * that walks the registry has to make an exception for it.
 *
 * It reads your play across games, so it is the membership's, like the report.
 * Mistakes are kept for everybody, so the deck is not empty on the day somebody
 * joins; playing the ones from the game you just finished is part of that
 * game's review, and as free as the review is.
 */
export const MISTAKES_DRILL: MembersOnly & { title: string; blurb: string; href: string } = {
  title: 'Your mistakes',
  blurb: 'Mistakes from your own games, asked again until you get them right.',
  href: '/game/drills/your-mistakes',
  membersOnly: true,
}

/**
 * May this player open this kind?
 *
 * One function, read by the room and by the screen, so the two cannot come to
 * different answers about the same kind. `member` comes from `useEntitlement()`
 * and nothing here knows where that got it.
 *
 * **The route still exists for every kind, member or not**, and that is
 * deliberate: the app is a static export, so a route that is not generated is a
 * 404 rather than a refusal, and a 404 is what a member sees too if their row
 * has not come back yet. The registered tables made the same call for the same
 * reason (see the note on ALL_VENUES). The refusal is a screen, not a missing
 * page.
 */
export function canPlayDrill(kind: DrillKind, member: boolean): boolean {
  return included(kind, member)
}

/**
 * A kind's entry, or a failure. Throwing rather than returning undefined
 * because the callers are a route's static params and a screen's title: a kind
 * with no entry would otherwise render an untitled screen, and nothing about
 * that fails loudly.
 */
export function drillKind(id: string): DrillKind {
  const kind = DRILL_KINDS.find((entry) => entry.id === id)
  if (!kind) throw new Error(`No registry entry for drill "${id}". Add one to config/drills.ts`)
  return kind
}

/**
 * The paid drills a tap on `/membership?for=drills&drill=<kind>` deals one
 * read-only spot from (`drillSample` in lib/drills/sample.ts). Four are a
 * board, some cards and a question, so the shared felt draws them whole; the
 * three packs that need a seat, a stack or a betting line are drawn with their
 * pack's own table (`TappedDrillSpot`). That is every paid kind under "Every
 * drill"; calling the river has its own (`TappedSpot`).
 */
export const SAMPLED_DRILLS: readonly DrillKindId[] = [
  'which-five-play',
  'count-your-outs',
  'pot-odds',
  'hand-strength',
  OPEN_PACK_ID,
  FACING_PACK_ID,
  SHOVE_PACK_ID,
  BET_PACK_ID,
  CHECK_PACK_ID,
]

/**
 * Where a tap on a locked drill goes: `/membership`, opened on its feature and
 * naming the kind. Calling the river is a feature of its own; every other paid
 * kind is "Every drill", whose blurb lists them all, so the page also says
 * which one was tapped (`tappedDrill`).
 */
export function membershipForDrill(kind: DrillKindId): string {
  const feature = featureForDrill(kind)
  const href = membershipFor(feature)
  return feature === 'drills' ? `${href}&drill=${encodeURIComponent(kind)}` : href
}

/**
 * The paid kind a `/membership?for=drills&drill=<id>` names, or null for
 * anything else: a free kind, a kind under another feature, or a typed URL.
 */
export function tappedDrill(search: string): DrillKind | null {
  const params = new URLSearchParams(search)
  if (params.get('for') !== 'drills') return null
  const kind = DRILL_KINDS.find((entry) => entry.id === params.get('drill'))
  return kind?.membersOnly && featureForDrill(kind.id) === 'drills' ? kind : null
}
