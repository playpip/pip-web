// The rating: one number that says how well you read these spots, on the same
// scale as the spots themselves.
//
// **Why a rating rather than a streak.** Will asked for something that keeps a
// player coming back ("no score keeping, no rating, streaks or anything",
// 15 Aug) and there are two ways to build that. One is a clock: a daily streak,
// a goal, a thing you lose by not turning up. That is the exact chess.com
// behaviour this app is positioned against, and `lib/daily.ts` already refuses
// it ("no streaks, no history pressure"). The other is a mirror: a number that
// only ever reflects what you actually did, that moves both ways, and that is
// exactly where you left it whenever you come back. This is the mirror.
//
// So, three properties, and all three are held by a test rather than by this
// comment:
//
// 1. **Nothing here reads the clock.** No decay, no day, no "last played". A
//    rating cannot rot while you are away because nothing in the drills layer
//    can tell that you were away.
// 2. **Nothing here caps anything.** The rating is not a currency and not an
//    allowance; the free kind is unmetered by ruling (technology#38) and a
//    number on the screen must never become a number you run out of.
// 3. **The arithmetic is Elo and it is honest.** An easy spot answered right by
//    a strong player is worth nothing, and it says nothing rather than
//    inventing a point for turning up.

/** Where everybody starts, and roughly where a spot settled by the hand ranks sits. */
export const STARTING_RATING = 1000

/**
 * The rating cannot fall below this.
 *
 * Not a kindness, an honesty: below the floor the number stops carrying
 * information (it only means "answered a lot at random") and starts being a
 * thing to feel bad about. The ceiling is left open on purpose because the
 * spots supply their own: each kind's hardest spot is rated ({@link
 * HARDEST_SPOT} for the ranking spots, {@link HARDEST_OUTS} for counting), so
 * gains shrink to nothing above it on their own rather than by a rule.
 *
 * The floor is shared across kinds and the ceilings are not, which is the right
 * way round: the floor is a statement about a number carrying no information
 * any more, and that is true of any rating whatever earned it.
 */
export const RATING_FLOOR = 400

/**
 * How a "which hand wins" spot was settled, easiest first. This is the drill's
 * own reading of the hand, taken from the same evaluation that set the answer
 * and wrote the sentence, so the difficulty cannot disagree with the grade.
 *
 * - `category`: the two hands are different hands. You need the hand ranking.
 * - `rank`: the same hand twice, settled inside the made cards (the higher two
 *   pair, the bigger trips).
 * - `kicker`: the same hand twice, made of the same cards, settled by a kicker.
 *   The one people get wrong.
 * - `split`: neither is higher. The one people do not think to look for.
 */
export type SettledBy = 'category' | 'rank' | 'kicker' | 'split'

/**
 * How a "count your outs" spot is shaped, easiest first. Read off the same
 * enumeration that counted the outs and wrote the sentence, so, as above, the
 * difficulty cannot disagree with the grade.
 *
 * What makes counting hard is not how many outs there are, it is how many
 * different ways there are to get there. Nine hearts is one thing to see; nine
 * hearts *and* three sevens is two things to see and then add up without
 * counting a card twice.
 *
 * - `one-draw`: every card that wins makes you the same hand.
 * - `two-draws`: two different hands get you there, and they may overlap.
 * - `many-draws`: three or more. Rare, and the one nobody counts correctly.
 */
export type OutsShape = 'one-draw' | 'two-draws' | 'many-draws'

/**
 * How a "pot odds" spot is shaped, easiest first: how far apart what the hand
 * gets there and what the pot is charging turned out to be. Read off the same
 * enumeration and the same fraction that set the answer, so, as above, the
 * difficulty cannot disagree with the grade.
 *
 * What makes a price hard is not the size of the bet, it is how little room
 * there is between the two numbers. A quarter-pot bet with a flush draw is a
 * call you can make without arithmetic; the same draw against a pot-sized bet
 * is four points from being a fold and you have to actually count.
 *
 * - `clear-price`: 11 points or more between them.
 * - `close-price`: 7 to 11 points. Counting badly gets it wrong.
 * - `thin-price`: under 7, and never under the margin at which the spot is
 *   thrown away instead (see `RejectReason` in ./types).
 *
 * **The two boundaries were measured before they were chosen.** Over 6,000
 * seeds the gap has a median of 8.3 points and never exceeds 20, so 7 and 11
 * cut the spots roughly 27 / 43 / 30. Boundaries picked as round numbers
 * instead put four spots in five in one band, and a shape that nearly every
 * spot has is not a difficulty, it is a constant.
 */
export type PriceShape = 'clear-price' | 'close-price' | 'thin-price'

/**
 * How a "hand strength" spot is shaped, easiest first: how much of the flop a
 * reader has to take in before picking a side. Read off the same enumeration
 * that set the answer, so, as above, the difficulty cannot disagree with the
 * grade.
 *
 * - `clear-favourite`: the hand that is ahead on the flop takes three runouts
 *   in four or more. Read the made hands and you have it.
 * - `live-underdog`: the hand that is ahead on the flop is still the favourite,
 *   but the other one takes at least a quarter. You picked the right side
 *   without seeing how close it was.
 * - `draw-is-favourite`: the hand that is ahead on the flop is not the
 *   favourite. Reading the made hands and stopping gets this one wrong, every
 *   time, and it is the reading the kind exists for.
 *
 * **The boundary was measured before it was chosen, and so was the cut that
 * makes the spots worth asking.** Two random hands on a random flop are usually
 * a blowout: over 1,000 seeds with nothing thrown away the favourite's share has
 * a median of 76%. So the generator rejects anything above 85%, and the boundary
 * below sits on the median of what is left, which cuts the spots 53 / 44 / 2.
 *
 * `draw-is-favourite` is rare by construction, in the same way a split pot and
 * a three-draw turn are: nobody chose the rate, it falls out of accept/reject.
 */
export type StrengthShape = 'clear-favourite' | 'live-underdog' | 'draw-is-favourite'

/**
 * How a "what have you got" spot is shaped, easiest first: how much of your
 * hand is actually yours. Read off the engine's own comparison of your seven
 * cards against the five on the board, so, as above, the difficulty cannot
 * disagree with the grade.
 *
 * What makes naming a hand hard is not the hand, it is whether the cards you
 * are looking at are the cards that count. Both of yours playing is the read
 * everybody makes correctly; the board playing is the one nobody does, because
 * an ace in your hand looks like it must be doing something.
 *
 * - `uses-both`: both your cards are needed for the hand you have.
 * - `uses-one`: one of them is doing all the work and the other is dead.
 * - `plays-the-board`: neither is needed. What you have is what everybody has.
 */
export type ReadShape = 'uses-both' | 'uses-one' | 'plays-the-board'

/**
 * How a "which five play" spot is shaped, easiest first: how much choosing
 * there is once you have seen the hand. Read off the same evaluation that set
 * the answer.
 *
 * - `made-five`: the hand uses all five cards — a straight, a flush, a full
 *   house. Spot it and there is nothing left to decide.
 * - `kickers-matter`: the hand is made of fewer than five, so the rest of the
 *   five are the highest cards left and picking them is the question.
 * - `board-plays`: neither of your cards is needed, so the five are the five in
 *   front of everybody. The one people get wrong by keeping their ace.
 */
export type FiveShape = 'made-five' | 'kickers-matter' | 'board-plays'

/**
 * How a "calling the river" spot is shaped, easiest first: how much room
 * there was between what your hand wins against the range and what the call
 * costs. Read off the same count that set the answer, so, as above, the
 * difficulty cannot disagree with the grade.
 *
 * - `clear-read`: sixteen points or more apart.
 * - `close-read`: ten to sixteen.
 * - `thin-read`: under ten, and never under the margin.
 *
 * **Gaps, not hand types, and that was a correction.** The first cut rated a
 * bluff-catcher (a hand that beats only the misses) as the hardest shape. It is
 * the hardest *idea*, but every bluff-catcher the generator can defend is a
 * fold, so a ladder built on it taught "top rung means fold" and a beginner
 * aimed at the bottom rung could score nine in ten by calling everything. A gap
 * says how hard a spot is without saying which way it goes as strongly:
 * measured over 8,000 seeds (207 spots, 2026-09-23) the three rungs deal calls
 * 39%, 72% and 58% of the time and hold 53%, 26% and 22% of the spots. Not
 * even, which is why the pack deals five calls and five folds on top of it.
 */
export type RiverShape = 'clear-read' | 'close-read' | 'thin-read'

/**
 * How an "open or fold" spot is shaped, easiest first. Read off the chart that
 * set the answer, so, as above, the difficulty cannot disagree with the grade.
 *
 * - `every-seat`: the chart gives this hand the same answer from every seat
 *   that opens — aces are a raise anywhere, and a hand off the chart is a fold
 *   anywhere. Knowing the hand is enough.
 * - `seat-decides`: the answer turns on the seat. The spot the Position lesson
 *   is about, and the one a player who ignores position gets wrong half the time.
 * - `looks-wrong`: the cards look like the other answer — an ace or two
 *   picture cards that fold, or small cards that raise. Computed from the cards
 *   rather than asserted, the way `DECOY` and `MIRAGE` are.
 */
export type OpenShape = 'every-seat' | 'seat-decides' | 'looks-wrong'

/**
 * How a "bet or check" spot is shaped, easiest first: how far your share
 * against the hands that call sits from a half. Read off the same count that set
 * the answer, so, as above, the difficulty cannot disagree with the grade.
 *
 * - `clear-value`: twenty points or more from a half.
 * - `close-value`: fifteen to twenty.
 * - `thin-value`: under fifteen, and never under the margin.
 *
 * **Wider than the river's cuts, and measured before they were chosen.** A spot
 * is only asked when it is clear at every calling range in the band, so the
 * range the sentence quotes (the middle of it) is rarely near the line: over
 * 3,000 seeds the gap has a median of 18 points, and 15 and 20 cut the spots
 * roughly 34 / 30 / 36.
 *
 * Gaps rather than hand types, for the reason {@link RiverShape} gives: a rung
 * that meant "two pair" would mean "bet", and a ladder whose rungs give away the
 * answer is not measuring anybody.
 */
export type ValueShape = 'clear-value' | 'close-value' | 'thin-value'

/**
 * How a "shove or fold" spot is shaped, easiest first: how many big blinds
 * apart shoving and folding are, at the Nash callers. Read off the same line of
 * arithmetic that set the answer.
 *
 * - `clear-shove`: a big blind or more apart.
 * - `close-shove`: half a big blind to one.
 * - `thin-shove`: under half, and never under the margin.
 *
 * Named for the question rather than the answer: a `clear-shove` spot is as
 * likely to be a clear fold. The pack deals five of each on top of it.
 */
export type ShoveShape = 'clear-shove' | 'close-shove' | 'thin-shove'

/**
 * How a "facing a raise" spot is shaped, easiest first. Read off the chart that
 * set the answer.
 *
 * - `any-raise`: the same answer whoever raised and wherever you are: aces.
 * - `raiser-decides`: the answer turns on who raised, or on your seat.
 * - `habit-is-wrong`: a hand you would raise yourself if it folded to you, and
 *   a fold now; or small cards that look like a fold and are not.
 */
export type FacingShape = 'any-raise' | 'raiser-decides' | 'habit-is-wrong'

/**
 * How a "when to check" spot is shaped, easiest first: how much of the pot
 * separates a bet from a check, at the typical calls.
 *
 * - `clear-turn`: 24% of the pot or more.
 * - `close-turn`: 19% to 24%.
 * - `thin-turn`: under that, and never so thin the band disagrees with itself.
 */
export type TurnShape = 'clear-turn' | 'close-turn' | 'thin-turn'

/**
 * Any spot's shape, whichever kind dealt it.
 *
 * One union rather than a field per kind, because everything downstream of a
 * spot (the rating arithmetic, the ladder, the record on the profile) cares
 * only that a spot has a shape and a number, never which kind's vocabulary the
 * shape is drawn from.
 */
export type SpotKind =
  | SettledBy
  | OutsShape
  | PriceShape
  | StrengthShape
  | ReadShape
  | FiveShape
  | RiverShape
  | OpenShape
  | ValueShape
  | ShoveShape
  | FacingShape
  | TurnShape

/**
 * What each shape is rated.
 *
 * These are a judgement about the spots, not a measurement of players: nobody
 * has played this yet, so calibrating from real answers is not available and
 * pretending otherwise would be the invented-authority failure the whole build
 * avoids. The ordering is the defensible part and it is the part that matters
 * (a kicker asks more than a flush against a pair). Re-derive the numbers from
 * real accuracy per shape once there is any, and expect them to move.
 */
const BASE: Record<SettledBy, number> = {
  category: 820,
  rank: 1010,
  kicker: 1240,
  split: 1400,
}

/**
 * Added when the hand that loses holds the higher card, so the spot reads like
 * the wrong answer at a glance. The only adjustment there is, because it is the
 * only one that can be computed from the cards rather than asserted about them.
 */
const DECOY = 120

/** The least a spot can be rated. Two different hands, and the higher card wins. */
export const EASIEST_SPOT = BASE.category

/** The most a spot can be rated, and therefore where the rating flattens out. */
export const HARDEST_SPOT = BASE.split

/**
 * What each shape of an outs spot is rated.
 *
 * The same judgement, with the same caveat as {@link BASE}: the ordering is
 * defensible and the numbers are not measured, because nobody has answered one
 * of these yet. Re-derive them from real accuracy per shape once there is any.
 *
 * Pitched above the ranking spots on purpose. "Which hand wins" asks you to
 * read two finished hands; this asks you to read every card that has not come
 * yet and decide, one at a time, whether it wins. The floor here sits above the
 * floor there because there is no version of counting outs that is settled by
 * looking.
 */
const OUTS_BASE: Record<OutsShape, number> = {
  'one-draw': 950,
  'two-draws': 1180,
  'many-draws': 1380,
}

/**
 * Added when the cards that improve your hand and still lose are at least twice
 * as many as the cards that win.
 *
 * The one adjustment, and the same rule as {@link DECOY}: computed from the
 * cards rather than asserted about them. It is the miscount that actually costs
 * money at a table (counting every card that pairs you as an out when most of
 * them leave you second best), so a spot full of those is genuinely harder than
 * one where everything that helps you wins.
 *
 * **Twice is a judgement and it was measured before it was chosen.** Over 4,000
 * seeds the ratio of improve-but-lose cards to real outs has a median of 1.8, so
 * this threshold fires on about 44% of accepted spots. A looser rule fires on
 * nearly all of them and stops carrying information: "any card that improves you
 * and loses" is true of 99% of spots, which is a constant, not a difficulty.
 */
const TRAP = 140

/** The least an outs spot can be rated. One draw, and nothing much to mislead you. */
export const EASIEST_OUTS = OUTS_BASE['one-draw']

/** The most an outs spot can be rated. */
export const HARDEST_OUTS = OUTS_BASE['many-draws'] + TRAP

/**
 * What each shape of a pricing spot is rated.
 *
 * Same judgement, same caveat: the ordering is the defensible part and the
 * numbers are not measured, because nobody has answered one of these either.
 *
 * Pitched above both other kinds on purpose, and the reason is arithmetic
 * rather than taste. Counting the outs is the *first* half of one of these
 * spots: you then have to turn the count into a percentage and hold it against
 * a fraction of a pot. A player who can do the counting kind perfectly still
 * has a step left here, so the floor sits above that kind's floor.
 *
 * **No adjustment on top, and that is deliberate.** The other two kinds each
 * carry one (a decoy, a trap) because there was something computable about the
 * cards that made a spot harder than its shape. Here the gap between the two
 * numbers *is* that thing, and it is already the shape. A second adjustment
 * would be asserting something about the spot rather than reading it.
 */
const PRICE_BASE: Record<PriceShape, number> = {
  'clear-price': 1060,
  'close-price': 1280,
  'thin-price': 1460,
}

/** The least a pricing spot can be rated. Both numbers a long way apart. */
export const EASIEST_PRICE = PRICE_BASE['clear-price']

/** The most a pricing spot can be rated. */
export const HARDEST_PRICE = PRICE_BASE['thin-price']

/**
 * What each shape of a hand-strength spot is rated.
 *
 * Same judgement and same caveat as the other three: the ordering is the
 * defensible part, the numbers are not measured, and they should be re-derived
 * from real accuracy per shape the moment there is any.
 *
 * **The floor sits below the counting kind's on purpose.** An easy spot here
 * asks you to pick a side between two hands you can see, which is one bit;
 * counting outs asks for a number, and there is no version of that settled by
 * looking. The ceiling sits above both other floors for the opposite reason: a
 * flop where the hand that is behind is the favourite is the spot the rest of
 * the set has been building towards, and it is the one where reading the made
 * hands and stopping gets you the wrong answer every time.
 *
 * **No adjustment on top**, for the same reason the pricing kind has none: the
 * thing that would be an adjustment (the flop leader losing) already *is* the
 * shape. A second one would be asserting something about the spot rather than
 * reading it.
 */
const STRENGTH_BASE: Record<StrengthShape, number> = {
  'clear-favourite': 900,
  'live-underdog': 1150,
  'draw-is-favourite': 1420,
}

/** The least a hand-strength spot can be rated. A favourite that is obvious. */
export const EASIEST_STRENGTH = STRENGTH_BASE['clear-favourite']

/** The most a hand-strength spot can be rated. */
export const HARDEST_STRENGTH = STRENGTH_BASE['draw-is-favourite']

/**
 * What each shape of a "what have you got" spot is rated.
 *
 * Same judgement and same caveat as the four above: the ordering is the
 * defensible part and nobody has answered one of these yet.
 *
 * **The whole ladder sits below every other kind's, and that is the point of
 * the kind.** Naming the hand in front of you is the first thing a player can
 * do and the thing every other kind silently assumes: you cannot count the
 * cards that win it for you until you can say what winning would look like.
 * A player who tops this ladder out is still under the floor of the counting
 * kind, which is the honest shape of a beginner's rating and is why the
 * rating's own floor ({@link RATING_FLOOR}) sits below all of it.
 */
const READ_BASE: Record<ReadShape, number> = {
  'uses-both': 620,
  'uses-one': 760,
  'plays-the-board': 900,
}

/**
 * Added when four of the seven cards are one suit, or four run in sequence,
 * without the hand being the flush or the straight that nearly arrived.
 *
 * The one adjustment, and the same rule as {@link DECOY} and {@link TRAP}:
 * computed from the cards rather than asserted about them. Four hearts on the
 * screen is the misread that makes a beginner say "flush" out loud, and a spot
 * carrying one genuinely asks more than its shape does.
 */
const MIRAGE = 120

/** The least a reading spot can be rated. Both your cards play, nothing to mislead. */
export const EASIEST_READ = READ_BASE['uses-both']

/** The most a reading spot can be rated. */
export const HARDEST_READ = READ_BASE['plays-the-board'] + MIRAGE

/**
 * What each shape of a "which five play" spot is rated.
 *
 * Pitched a little above the reading kind on purpose, and the reason is what
 * the two ask for. Naming the hand is one word and the five cards are implied;
 * picking the five is that same read, said exactly, with the kickers settled.
 * A player who can do the first cannot always do the second, and the gap
 * between the two ladders is that step.
 *
 * **No adjustment on top**, for the reason the pricing and strength kinds have
 * none: the thing that would be one — having to choose at all — already *is*
 * the shape.
 */
const FIVE_BASE: Record<FiveShape, number> = {
  'made-five': 700,
  'kickers-matter': 880,
  'board-plays': 1010,
}

/** The least a "which five play" spot can be rated. */
export const EASIEST_FIVE = FIVE_BASE['made-five']

/** The most a "which five play" spot can be rated. */
export const HARDEST_FIVE = FIVE_BASE['board-plays']

/**
 * What each shape of a river spot is rated.
 *
 * Same judgement and same caveat as every table above: the ordering is the
 * defensible part and nobody has answered one of these yet.
 *
 * **Pitched at and above the pot odds kind, on purpose.** Its hardest spot is
 * this kind's first step: the price is the same arithmetic, and then the equity
 * has to be read off a range of hands rather than counted off two you can see.
 */
const RIVER_BASE: Record<RiverShape, number> = {
  'clear-read': 1180,
  'close-read': 1360,
  'thin-read': 1520,
}

/** The least a river spot can be rated. */
export const EASIEST_RIVER = RIVER_BASE['clear-read']

/** The most a river spot can be rated. */
export const HARDEST_RIVER = RIVER_BASE['thin-read']

/**
 * What each shape of an "open or fold" spot is rated.
 *
 * Same judgement and same caveat as every table above: the ordering is the
 * defensible part and nobody has answered one of these yet.
 *
 * **Pitched low, beside the reading kinds.** It is the second step a beginner
 * takes — which hands to play at all — and it asks for no arithmetic: a player
 * who has learned the chart and the seats answers every spot. What makes the
 * top rung hard is the cards arguing with the chart, not a sum.
 */
const OPEN_BASE: Record<OpenShape, number> = {
  'every-seat': 700,
  'seat-decides': 860,
  'looks-wrong': 1020,
}

/** The least an open-or-fold spot can be rated. */
export const EASIEST_OPEN = OPEN_BASE['every-seat']

/** The most an open-or-fold spot can be rated. */
export const HARDEST_OPEN = OPEN_BASE['looks-wrong']

/**
 * What each shape of a "bet or check" spot is rated.
 *
 * Same judgement and same caveat as every table above: the ordering is the
 * defensible part and nobody has answered one of these yet.
 *
 * **A step under the river call, on purpose.** It is the same range read from
 * the other side, but the line you are measuring against never moves: a value
 * bet wants more than half of the hands that call, whatever the size, where a
 * river call wants a price worked out from the pot first. One less piece of
 * arithmetic is one step down.
 */
const VALUE_BASE: Record<ValueShape, number> = {
  'clear-value': 1140,
  'close-value': 1320,
  'thin-value': 1480,
}

/** The least a bet-or-check spot can be rated. */
export const EASIEST_VALUE = VALUE_BASE['clear-value']

/** The most a bet-or-check spot can be rated. */
export const HARDEST_VALUE = VALUE_BASE['thin-value']

/**
 * What each shape of a "shove or fold" spot is rated.
 *
 * Same judgement and same caveat as every table above.
 *
 * **Pitched between the preflop chart and the pricing kinds.** It is asked
 * before the flop like open-or-fold, but its answer is not a chart you can
 * learn by heart from the free guides: it moves with the stack and the seat, and
 * the close ones need the blinds weighed against a call.
 */
const SHOVE_BASE: Record<ShoveShape, number> = {
  'clear-shove': 1080,
  'close-shove': 1260,
  'thin-shove': 1420,
}

/** The least a shove-or-fold spot can be rated. */
export const EASIEST_SHOVE = SHOVE_BASE['clear-shove']

/** The most a shove-or-fold spot can be rated. */
export const HARDEST_SHOVE = SHOVE_BASE['thin-shove']

/**
 * What each shape of a "facing a raise" spot is rated. Same judgement and same
 * caveat as every table above.
 *
 * **A step over open-or-fold**: the same kind of knowledge, with somebody
 * else's seat to read as well as your own, and three answers instead of two.
 */
const FACING_BASE: Record<FacingShape, number> = {
  'any-raise': 880,
  'raiser-decides': 1040,
  'habit-is-wrong': 1200,
}

/** The least a facing-a-raise spot can be rated. */
export const EASIEST_FACING = FACING_BASE['any-raise']

/** The most a facing-a-raise spot can be rated. */
export const HARDEST_FACING = FACING_BASE['habit-is-wrong']

/**
 * What each shape of a "when to check" spot is rated. Same judgement and same
 * caveat as every table above.
 *
 * **A step over the river's bet or check**: the same question with a card to
 * come, so the hands that fold count too, and so does the free card.
 */
const TURN_BASE: Record<TurnShape, number> = {
  'clear-turn': 1180,
  'close-turn': 1360,
  'thin-turn': 1520,
}

/** The least a when-to-check spot can be rated. */
export const EASIEST_TURN = TURN_BASE['clear-turn']

/** The most a when-to-check spot can be rated. */
export const HARDEST_TURN = TURN_BASE['thin-turn']

/**
 * What this spot is worth. Splits take no decoy adjustment: with two winners
 * there is no losing hand to be misled by.
 */
export function spotDifficulty(settledBy: SettledBy, decoy: boolean): number {
  return BASE[settledBy] + (decoy && settledBy !== 'split' ? DECOY : 0)
}

/** What an outs spot is worth: its shape, plus the trap adjustment if it has one. */
export function outsDifficulty(shape: OutsShape, trap: boolean): number {
  return OUTS_BASE[shape] + (trap ? TRAP : 0)
}

/** What a pricing spot is worth. Its shape, and nothing else — see {@link PRICE_BASE}. */
export function priceDifficulty(shape: PriceShape): number {
  return PRICE_BASE[shape]
}

/** What a hand-strength spot is worth. Its shape, and nothing else. */
export function strengthDifficulty(shape: StrengthShape): number {
  return STRENGTH_BASE[shape]
}

/** What a reading spot is worth: its shape, plus the mirage if it has one. */
export function readDifficulty(shape: ReadShape, mirage: boolean): number {
  return READ_BASE[shape] + (mirage ? MIRAGE : 0)
}

/** What a "which five play" spot is worth. Its shape, and nothing else. */
export function fiveDifficulty(shape: FiveShape): number {
  return FIVE_BASE[shape]
}

/** What a river spot is worth. Its shape, and nothing else. */
export function riverDifficulty(shape: RiverShape): number {
  return RIVER_BASE[shape]
}

/** What an open-or-fold spot is worth. Its shape, and nothing else. */
export function openDifficulty(shape: OpenShape): number {
  return OPEN_BASE[shape]
}

/** What a bet-or-check spot is worth. Its shape, and nothing else. */
export function valueDifficulty(shape: ValueShape): number {
  return VALUE_BASE[shape]
}

/** What a when-to-check spot is worth. Its shape, and nothing else. */
export function turnDifficulty(shape: TurnShape): number {
  return TURN_BASE[shape]
}

/** What a facing-a-raise spot is worth. Its shape, and nothing else. */
export function facingDifficulty(shape: FacingShape): number {
  return FACING_BASE[shape]
}

/** What a shove-or-fold spot is worth. Its shape, and nothing else. */
export function shoveDifficulty(shape: ShoveShape): number {
  return SHOVE_BASE[shape]
}

/**
 * How many spots a player is given to settle before the kind stops holding
 * back.
 *
 * The rating's own settling-in window ({@link kFactor}) is fifteen and this is
 * ten, which is deliberate: the rating should still be moving freely by the
 * time the spots stop being chosen gently, or the two would finish together and
 * the tenth spot would be a cliff.
 */
export const SETTLING_SPOTS = 10

/**
 * What to aim the next spot at, for a player with this record on this kind.
 *
 * **This is the difference between a rating that describes you and a set of
 * spots that meets you** (Will, 2026-09-21: "I'm new to poker and I want the
 * drills to teach me"). Until now every kind dealt the first spot its filter
 * accepted, so a player's second-ever hand could be a split pot or three draws
 * at once — the shapes the ladder in ./standing calls the top of the kind. The
 * rating existed and selected nothing.
 *
 * Everybody starts at {@link STARTING_RATING}, which is above the bottom of
 * every ladder, so aiming straight at the rating would hand a beginner the
 * middle of the kind on their first spot and call it calibration. Instead the
 * aim opens at the easiest shape the kind deals and walks to the rating across
 * {@link SETTLING_SPOTS} answers. After that it is the rating and only the
 * rating, in both directions: a player who is better than the kind gets its
 * hardest shapes, which is the same mechanism read the other way.
 *
 * Pure, like everything in this folder: the caller reads the record off the
 * profile and passes the two numbers in. Nothing here can tell how long anybody
 * has been away, and there is no version of this that speeds up or slows down
 * with the clock.
 */
export function aimFor(easiest: number, rating: number, answered: number): number {
  const settled = Math.min(answered, SETTLING_SPOTS) / SETTLING_SPOTS
  return Math.round(easiest + (rating - easiest) * settled)
}

/** Elo's expectation: the share of spots at this difficulty you should get right. */
export function expectedScore(player: number, difficulty: number): number {
  return 1 / (1 + 10 ** ((difficulty - player) / 400))
}

/**
 * How far one answer can move the rating.
 *
 * High while the number means nothing, so the first twenty spots find roughly
 * the right level instead of grinding towards it, then settling so that a
 * distracted five minutes does not undo a month.
 */
export function kFactor(answered: number): number {
  if (answered < 15) return 48
  if (answered < 50) return 32
  return 20
}

/**
 * The rating after one answer. `answered` is the count *before* this spot.
 *
 * Rounded, floored, and deliberately capable of returning the number it was
 * given: an easy spot answered right by somebody well above it is worth a
 * fraction of a point, and rounding that to zero is the honest outcome. A
 * guaranteed +1 for every answer would make this a counter of how much you
 * played rather than a reading of how well, which is the whole distinction.
 */
export function nextRating(
  player: number,
  difficulty: number,
  correct: boolean,
  answered: number,
): number {
  const delta = kFactor(answered) * ((correct ? 1 : 0) - expectedScore(player, difficulty))
  return Math.max(RATING_FLOOR, Math.round(player + delta))
}
