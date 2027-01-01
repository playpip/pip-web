# The Poker Engine

`src/lib/poker/` is a **pure, framework-free, deterministic, unit-tested** poker engine.
No React, no I/O, no globals. It is the source of truth for the rules. Everything here
is portable to a server unchanged — which is not a hypothetical: it is the property the
multiplayer plan rests on (`cto/drafts/build-multiplayer.md`).

**It plays two games.** No-Limit Hold'em everywhere, and Pot-Limit Omaha at the one
table that asks for it. See [Variants](#variants) — the difference is a single field on
`HandState`, on purpose.

## Modules

### `cards.ts`
- Types: `Suit` (`c d h s`), `Rank` (`2`–`9 T J Q K A`), `Card { rank, suit }`.
- `RANK_VALUE`, `isRed(suit)`.
- **Seeded RNG**: `mulberry32(seed): Rng`. `Rng = () => number` in `[0,1)`.
- `createDeck()`, `shuffle(items, rng)` (Fisher–Yates), `shuffledDeck(rng)`.
- String codec: `cardToString`, `cardsToStrings`, `cardFromString` (e.g. `"Ah"`, `"Td"`).
  `T` = Ten (matches pokersolver notation; the UI displays it as "10").

> Determinism is the whole game: pass a seeded `Rng` and shuffles/equity are
> reproducible, which is what makes the engine testable. The engine never picks its own
> randomness for a live deal: the game store passes `cryptoRng` (`src/lib/cryptoRng.ts`,
> the platform's CSPRNG — the multiplayer rooms use the same one) at every table except
> the Daily Deal, which deals from its published `mulberry32` seed on purpose. A
> `startHand` call with neither `rng` nor `deck` still falls back to `Math.random`, for
> tests and scripts. Equity sampling keeps `Math.random`: it estimates, it never deals.

### `handEval.ts`
Thin typed wrapper over **pokersolver** (a CommonJS module; see
`src/types/pokersolver.d.ts`).
- `Variant = 'holdem' | 'omaha'`, and `HOLE_CARDS` — how many cards each deals (2 / 4).
- `evaluateHand(hole, community, variant = 'holdem'): EvaluatedHand` — best five;
  `{ name, description, categoryRank, solved }`.
- `determineWinners(contenders, community, variant = 'holdem'): { winners, evaluations }`
  — handles ties (multiple winners share) and kickers. This is what showdown uses.

**Both default to Hold'em**, so every call site that predates Omaha is unchanged and
cannot silently acquire the other game's rules.

**The Omaha reading is enumerated here rather than delegated.** pokersolver has an
undocumented `'omahahi'` game in some versions; this project has a blog post about
trusting that library's undocumented behaviour, so the rule is implemented where it can
be tested. Sixty candidates (six ways to take two of four hole cards × ten ways to take
three of five board cards), each solved as an exact five-card hand, compared with
pokersolver's own `winners`. Sixty `solve` calls at a showdown is nothing; the equity
sim is the hot path and is bounded by its own iteration count.

**Before three board cards there is no legal Omaha hand**, so the variant falls back to
a free solve of whatever is on the table. Nothing settles a pot in that state — a
showdown always has five — and the only callers are strength estimates before a board
exists. Documented because a silent fallback inside a rules file is how a wrong showdown
ships.

### `pots.ts`
Main + side pot construction — a classic bug source, isolated and heavily tested.
- `buildPots(contributions): Pot[]` where `Contribution { id, committed, folded }`
  and `Pot { amount, eligible[] }`.
- Folded players' chips stay in the pots but they're not eligible to win.
- Adjacent layers with identical eligibility are merged. `totalPot(pots)` sums.

### `engine.ts` — the betting state machine
The heart. Operates on an immutable-ish `HandState` value via pure transitions.

Key types:
- `Street = preflop | flop | turn | river | showdown | complete`
- `PlayerStatus = active | folded | allin | out`
- `Action { type: fold|check|call|bet|raise, amount? }` — for bet/raise, `amount` is
  the **total to commit this street** (the "raise to" amount), not the delta.
- `Player`, `HandState`, `SeatConfig`. `HandState.actions` logs every action taken
  this hand (`ActionRecord`); blinds are not actions.

Key functions:
- `startHand(opts): HandState` — deals hole cards (two, or four when
  `opts.variant === 'omaha'`), posts blinds (heads-up: button = SB and acts first
  preflop; multiway: SB left of button, action starts left of BB). Accepts a seeded
  `rng` or a preset `deck` (drawn from the **end** via `pop()`).
- `legalActions(state): LegalActions | null` — what the player to act may do, with
  `callAmount`, `minRaiseTo`, `maxRaiseTo`, and can-flags. `maxRaiseTo` is the all-in
  amount at No-Limit and the **pot-limit cap** at Omaha (see Variants).
- `applyAction(prev, action): HandState` — validates, applies, advances. Enforces
  min-raise (a short all-in does **not** re-open the action), advances streets, deals
  the board, runs it out when betting is closed, resolves showdown, splits pots
  (odd chips go to earliest seats left of the button).
- Helpers: `potSize(state)`, `isHandComplete(state)`.

Results live on `state.result: HandResult` when a hand ends:
`{ showdown, payouts, potsAwarded, evaluations? }`.

### `equity.ts`
Monte-Carlo equity — how often a hand wins at showdown vs N opponents.
- `estimateEquity({ hole, community?, opponents, iterations?, rng?, opponentSelectivity? }): EquityResult`
  → `{ win, tie, equity, iterations }`. `equity` = win share incl. tie splits, in `[0,1]`.
- `opponentSelectivity` (per-opponent, `[0,1]`) weights each opponent's range toward
  stronger hands instead of two random cards — omit it for classic raw equity.
- Powers both the AI and the human's ambient "win %" readout. ~800–1800 iters is plenty.

### `ai/policy.ts`
There is **no drop-in poker bot library** worth using in JS, so the AI is ours:
equity + pot odds + a personality.
- `AiProfile { tightness, aggression, bluff, iterations, skill? }` — `skill` (default 1)
  degrades play quality with genuine mistakes: noisy self-equity reads and folding
  under pressure. Used by the Kitchen Table freeroll so it stays beatable heads-up.
- `decideAction(state, profile, rng?, memory?): Action` — always returns a **legal** action.
  Logic: estimate equity vs live opponents — **ranging each by how much they've
  backed the hand** (`opponentSelectivity`, so it doesn't over-call into aggression)
  → compare to pot odds (tightness, plus a little more when players are still to act
  behind it) → value-bet/raise strong hands, fold weak, occasionally bluff (less so
  out of position). On the **flop and turn** a pot checked to it is also bet at a
  lower frequency and a smaller size with the band in between: the draws and
  marginal made hands that are neither value nor a bluff (`SEMI_BLUFF` in
  `config/aiGates.ts`, measured by `pnpm lead-band`). The river is deliberately not
  in that list: a complete board holds no draws, so the same hand there is a thin
  value bet rather than a semi-bluff. Bet sizing is a jittered fraction of the pot,
  clamped to legal bounds. **Preflop, `tightness` is the looseness dial**: it sets a
  starting-hand-quality cutoff (`holeStrength`) below which a holding won't open-bluff
  and folds to any bet, and it scales how far the continue decision discounts (loose,
  station-y) or demands a premium over (nit) the pot odds. Raw equity vs random cards
  flatters junk — 2-3o still wins ~⅓ heads-up — so without this an equity-only bot
  limps and cheap-peels hands a real player mucks. Net effect, measured six-handed in
  `tests/ai.test.ts`: the Garage plays ~35% of hands, the Main Event ~19%, and the fall
  is monotone in between — roughly real VPIP ranges. Never
  overrides checking for free — a limped big blind still sees the flop with anything.
- `opponentSelectivity(state, opp)` is the range read behind the player's **win %**
  and the coach. Postflop, an opponent who has put nothing in this street is read
  off their earlier streets only; once they bet, every chip in counts. Measured
  against the bots' actual cards (`pnpm win-read`, 2026-10-08) that is within about
  three points either way, where counting preflop chips on an unbet flop had the
  win % twelve points low.
- `showdownField(state, heroId)` (`heroEquity.ts`) is who that win % is worked out
  against: everybody not folded, except that **facing an all-in before the flop the
  players yet to act are left out**, since they nearly always fold. Measured the same
  way (`pnpm win-read-preflop`, 2026-11-29): at twelve big blinds that moved the
  win % from 10 points low to 5 high. Facing an ordinary raise it would read 14 high,
  so there everybody still counts.
- `aiSelectivity(state, opp, memory?, skill?)` is the **bots'** read. It counts
  every chip as strength no longer: a 3bb open plus a c-bet scored as the best of
  four holdings on the flop, and the Main Event folded 71% of checked flops to a
  ⅔-pot bet (any two cards profit above 40%). A beginner beat the top of the
  ladder by simply betting. Postflop it reads the bet sized against this street's
  pot, plus a carry for earlier streets, plus a bump for a check-raise. It is
  deliberately a little generous to a bettor (five to eight points against the bots'
  own honest bets) because people bluff more than the bots do.
- `ai/memory.ts` — **table memory.** `observeAction` tallies, per player, preflop
  raise rate, postflop aggression and fold-to-bet, each shrunk toward a typical
  player's rate (`PRIOR_WEIGHT` decisions). `credibility` scales `aiSelectivity`
  and loosens the preflop junk-fold against a known over-raiser; `foldiness`
  scales bluffs and how thin a value bet goes. Both are blended by `skill`, so soft
  tables barely adapt. `store/game.ts` feeds it every action, the player's
  included, and saves it in the table snapshot; it is `decideAction`'s fourth
  argument, and without it every opponent reads as typical. Measured: the Main
  Event folds 62% of checked flops to a stranger's c-bet and 27% to a known
  maniac's. A **minimum-defence floor** (call the top `1 - alpha` of holdings on
  the board) was tried and dropped: it made the bots pay off value bets.
- `ai/line.ts` — **the story of the hand**, read off the engine's `actions` log:
  the preflop raiser, an unbet street, a check-raise, a seat that has led every
  street. `decideAction` uses it (frequencies in `LINE`, `config/aiGates.ts`, all
  scaled by `skill`) to c-bet as the preflop raiser, to check a monster to the
  raiser behind it and raise later, and to finish a bluff on the river after
  leading every street before it.
- **First in, a skilled seat raises or folds** (Hold'em): it opens a share of all
  starting hands by players left behind (`OPENING`, `preflopPercentile`), so the
  button steals and under the gun stays tight. Scaled steeply with tightness so
  the ladder still enters fewer pots at every rung; on `OPENING` alone the Main
  Event opens 8% under the gun and 21% on the button.
- **Deep, the top tables open by the chart** (`chartOpens`, `CHART_OPENS` in
  `config/aiGates.ts`, 2026-12-21): first in from the four seats the opening
  chart covers, with 25 big blinds or more, a seat opens exactly what the chart
  the guides teach opens there (`opensHand`) and folds the rest. How often it
  reaches for the chart rises with skill, never at 0.7 or below and always at
  the Main Event, so it changes nothing below the Riverboat; otherwise the seat
  opens by `OPENING` as above. This is the chart the Pip Rating grades a first
  move against, and it is why the top of the ladder now enters more pots than
  the middle (the Main Event opens 13% under the gun and 40% on the button):
  the rungs above the Riverboat are no longer the nits `OPENING` makes them.
  `tests/ai.test.ts` still measures the profiles with no switches, so its
  "tighter rung by rung" holds for `OPENING`, not for what those tables play.
- `ai/pushFold.ts` — **short stacks play the solved chart.** First in at 15bb or
  less, or facing one short shove with everyone else folded, a seat plays the
  Nash shove/call ranges the shove-or-fold drills already solve
  (`lib/drills/shoveRange`), with probability `skill²`. Shorter tables map seats
  by players left behind. Hold'em only.
- **Sizing is disguised with skill** (`disguised`): from skill 0.6 up, bluffs and
  semi-bluffs blend toward the value size, so at the top a bet's size no longer
  says what it holds. The soft end keeps the tell.
- **Habits** (`AiProfile.habit`, set per character in `config/cast.ts`, sizes in
  `HABIT`): `barreler`, `caller`, `trapper`, `positional`. Personality, not skill,
  so they hold at every table the character sits at.
- Tools: `pnpm exploit-sim` plays scripted human-shaped strategies against a
  venue's real AI, in cash (bb/100) or sit-and-go mode; `pnpm ai-stats` prints
  the tracker stats (VPIP, PFR, c-bet, fold to c-bet...) beside a regular's; `pnpm
  win-read` measures how accurate the win % is after the flop and `pnpm
  win-read-preflop` before it. `pnpm sim` and `pnpm cash-sim` play
  the AI against itself and cannot find a hole the policy shares with its own hero.
  `pnpm bot-duel` plays two AI versions on the same cards with the seats swapped
  (duplicate poker), so the deal's luck cancels and a version against itself scores
  exactly 0; `pnpm persona-stats` asks whether a tracker can tell the cast apart.
  Both, and `exploit-sim`/`ai-stats --ai <version>`, name versions from
  `ai/versions.ts`. `sim` and `cash-sim` seat the table's own AI, as
  `tableAi` picks it, unless `--ai` names one.
- **Experiments** (`AiProfile.experiment`): switches under measurement, all off by
  default. With none set the AI makes exactly the decisions it shipped with, which
  the Daily's replay rests on; `tests/aiExperiment.test.ts` pins that with a
  fingerprint. `fastShowdown` settles the Monte-Carlo showdowns with `rankHoldem`
  (`rank7.ts`): the same winners as pokersolver, so the same decisions, 12-34x sooner at The Main Event.
  `weightedRanges` (version `wrange`) reads each opponent as a weight on every one
  of the 1,326 holdings instead of one selectivity number (`ai/weightedRange.ts`,
  after the Loki/Poki opponent model): weights start from position and the
  preflop action (open, call, 3-bet), and every later action multiplies them by
  how likely that action was with that holding, judged by a fast effective
  strength per street (share of random holdings beaten via `rankHoldem`, plus a
  fixed bump for a live draw in place of exact hand potential), floored at
  `FLOOR`. So a check-call line caps a range and a river overbet polarises it.
  `estimateEquity` samples opponents from the weights (`opponentRanges`). It
  reads four more memory tallies, kept for it alone: 3-bets, folds to a c-bet,
  all-in raises before the flop, and went-to-showdown (`observeHandEnd`, fed at
  the end of every hand; a flop counts as seen only by a player who was there
  to bet it, not on a board run out to all-ins).
  `rangeTuning` (version `wrange2`, only with `weightedRanges`) is its second
  round, each part switchable for measuring alone: `halfTax` halves the
  tightness tax on continuing (the honest, lower equity of a weighted range
  folded the big blind to steals far too often), `wideReads` lets the postflop
  aggression read reach 5x typical and floors weights at `TUNED_FLOOR`,
  `flattenManiacs` raises a bet's likelihood to `1 / ratio` for a player who
  bets more than twice as often as typical (their bets say little), and a
  preflop raise's the same way by the preflop raise rate, `shoveReads` reads
  an all in before the flop by how often that player shoves rather than as a
  flattened raise, and calls one on its equity against the shover and its
  callers alone, at the whole price (a player who shoves every decent hand had
  been read narrower than it is, and called as though the players behind would
  stay in), and `riverBluffs` bluffs the river only where the shipped read would too, and
  plays an unbet river with a hand that loses to most random holdings
  (`shareBeaten` under one half) on the shipped read, so it is not bet as
  "value" against a range read as capped.
  `preflopRanges` (version `pf3`, `ai/preflopRanges.ts`) reads a re-raised pot
  before the flop by percentile ranges: the open by where it came from, each
  re-raise a slice of the range it answers (`PREFLOP_RANGES`), and the AI's own
  3-bets and 4-bets come from the same ranges. `threeBetReads` (version
  `wpf3`, with `weightedRanges` and `rangeTuning` too) reads an opponent's
  re-raise as the AI's own re-raise range scaled by that player's 3-bet rate
  over a typical 8% (`reRaiseShare`, at most `widest`) instead of by
  `credibility`, and the weighted ranges' preflop likelihoods take their
  re-raise shares from the same function. Its own re-raises stay the same
  slice of the range they answer, but of that range as read (`answerScale`),
  so against a player who re-raises half their hands it 4-bets wider.
- **Which AI sits at a table** (`ai/tableAi.ts`): a table whose skill is
  `RANGED_AI_FROM_SKILL` (`config/aiGates.ts`, the one place the line is drawn)
  or more plays `RANGED_AI`, the `wpf7` switches (`wpf3`; since 2026-12-07 `sureValue`:
  a hand well ahead is bet nearly every time, `SURE_VALUE` in config/aiGates; since
  2026-12-21 `chartOpens`, above; and since 2026-12-22 `riverReads`, and since 2026-12-31 `raisedPots`, both below); every softer table plays with
  none, decision for decision as before. The Daily keeps no switches at every
  tier, whatever its skill, so its seeded replay stands. `tableAi` is applied
  where the tables' players decide, the game store and a multiplayer room's
  bots, by the table's skill rather than the seat's, so one table plays one AI.
  Every switch acts at Hold'em only, so a ranged Omaha, Short Deck or draw
  table plays exactly as before. Lessons, drills, the coach and the odds quote
  never call `decideAction` and are untouched. `tests/tableAi.test.ts` pins both
  sides of the line without naming its value.
- **A river bet is read more sharply** (`riverReads`, `RangeReads` in
  `ai/weightedRange.ts`). Every holding keeps a small floor of weight, and after
  a line of bets the thousand on it added up to junk the reader thought it beat:
  at the Main Event a hand read as beating a river bet 45% of the time beat it
  23%. The floor drops for a river bet and more of it is read as a bluff, so the
  calls are made with better hands. The floor alone won more against the tables'
  own AI and was dropped: a pot-sized river bluff earned 9 big blinds against it,
  up from 3. It fades out against a player seen betting a lot.
- **A raised pot is played by which seat opened it** (`raisedPots`, `RAISED_POTS` in
  config/aiGates, issue #385). Four parts, each switchable alone: the big blind plays on with a
  share of its hands set by the opener's seat (`defend`; the junk cutoff used to decide alone); a
  seat in position re-raises its range without first needing the equity to call (`reRaise`); a
  re-raised opener reads the range without the junk its floor kept, and expects less from a call
  out of position (`answer`); and a raise is judged by what was known before the hand
  (`priorReads`, `readsBeforeHand`), because the table records each action as it is taken and one
  re-raise used to double the read of itself. How often a seat plays this way rises with skill from
  0.7, as `chartOpens` does. `pnpm raised-pots <venue>` prints the frequencies. At the Main Event
  an under-the-gun raiser folds to a re-raise in position about 40% of the time, up from 3%, and the
  big blind folds 55% to under the gun and 30% to the button, where it folded about 21% to both.
  Against `wpf6` it wins 4.1 bb/100 there (2.8 to 5.4, 300,000 deals, a fresh seed). Ungated at
  Downtown Casino it won 0.0 (-0.9 to 1.0), hence the gate. The scripted `stealer` of
  `pnpm exploit-sim`, who raises any two cards late, loses 196 bb/100 to it and lost 247 to `wpf6`.
- **`pnpm replay-grade`** plays every choice at a decision to the end against the
  table's own AI, to find what a player gives away, bluffs and later streets
  included. It found the river leak above. Over 2,250 hands its advice won what
  it said it would on the opponents' real cards (92 against 96 bb/100), but at
  450 hands a player it cannot rank players, so it is not a rating.
- Difficulty scales per venue via the profile (see `config/venues.ts`).

## The facing-a-raise chart

`src/config/facingRaise.ts` (2026-12-27): fold, call or re-raise when somebody raised first, at
100 big blinds and a raise to 2.5. It grades the *Facing a raise* pack and nothing else: the Pip
Rating and the review still price a preflop call by the pot's odds ([rating.md](./rating.md)).
A taught chart, not solver output, cut four ways: an early or a late raise, and you in position
or in the big blind. The small blind is not asked.

`pnpm raise-cost` checks it. A seat raises a hand its opening chart raises; the same deal is
played re-raised, called and folded, with the Main Event's AI in every seat afterwards. 100
deals a hand and seating, seed 1; big blinds against folding, 95% intervals:

| Raise, and you | The chart's | Re-raise | Call |
|---|---|---:|---:|
| Early, in position | re-raises | 12.1 ±2.2 | 12.5 ±2.3 |
| | calls | -0.8 ±0.9 | 0.6 ±0.9 |
| | folds | -1.9 ±0.4 | -0.9 ±0.4 |
| Early, big blind | re-raises | 9.6 ±3.6 | 3.3 ±2.4 |
| | calls | -1.5 ±0.7 | -0.2 ±0.5 |
| | folds | -2.5 ±0.9 | -1.0 ±0.7 |
| Late, in position | re-raises | 6.8 ±2.4 | 8.2 ±3.1 |
| | calls | 2.6 ±1.5 | 2.9 ±1.8 |
| | folds | 1.0 ±0.7 | 0.1 ±0.9 |
| Late, big blind | re-raises | 7.0 ±1.7 | 4.1 ±1.4 |
| | calls | 1.1 ±0.5 | 0.7 ±0.4 |
| | folds | -0.4 ±0.8 | -0.3 ±0.6 |

That is against `wpf7` (2026-12-31, 100 deals a hand and seating). Against `wpf6`, which hardly folded
to a re-raise, re-raising a late open with the chart's big-blind calls lost 1.1 ±0.6 and with its
in-position folds made nothing; now both make about 1. The big blind's calls against an early raise made
0.5 ±0.4 and now make nothing that can be told from folding.

What it settles and what it does not:

- **Folding is right against an early raise.** From the big blind the chart's calls are now level
  with folding. The first draft folded the weaker suited hands there; they made 0.6 ±0.5 by calling
  against `wpf6`, so they call.
- **In position, re-raising the best hands and calling with them come out level** against this AI.
  The chart re-raises because opponents who call too much pay it, not because of this table.
- **Folds to a late raise are close.** The suited ones are not asked (`tooClose`). The offsuit
  ones are still taught as folds, on the usual advice rather than on this measurement.
- Groups, not hands: one hand's interval is 2 to 8 big blinds wide.

## The turn: bet or check

`src/lib/drills/turnRange.ts` and `whenToCheck.ts` (2026-12-28) grade the *When to check* pack and
the bet-or-check questions of the lesson of that name. It is checked to you on the turn: every
river is dealt against every hand they could have, the hands that call are compared with the ones
that fold, and the two moves are priced. Who calls is measured (`pnpm turn-calls`; the table is at
the top of `turnRange.ts`). The sum treats the river as checked down.

`pnpm turn-checks` plays the drill's spots out both ways with the room's own AI, river betting
included. The sum on its own did not hold for bets: hands winning 65% to 80% of their calls lost
0.13 ±0.07 of the pot by betting at the Casino and 0.23 ±0.09 at the Main Event, and bets that
fold out better hands made nothing (0.00 ±0.03, -0.07 ±0.04). So a bet is only marked right for a
hand that wins 80% of its calls, and what lies between is not asked. On fresh hands with that rule
(600 spots a cell, 14 plays each, seed 77; a bet over a check, as a share of the pot):

| Marked | Garage | Casino | Main Event |
|---|---:|---:|---:|
| Bet | 0.48 ±0.05 | 0.17 ±0.06 | 0.35 ±0.09 |
| Check, a pair or better | -0.13 ±0.05 | -0.18 ±0.04 | -0.29 ±0.05 |
| Check, a draw | -0.07 ±0.05 | -0.10 ±0.10 | -0.18 ±0.11 |
| Check, nothing | -0.10 ±0.04 | -0.07 ±0.06 | -0.12 ±0.07 |

The Casino's and the Main Event's bets include 58 and 32 the sum had worth under 15% of the pot.
Those came to nothing (-0.08 ±0.20, -0.13 ±0.31) and have been dropped since; the Garage's were
played after that, on seeds 77 to 79. The Garage calls so much that weaker bets pay there too.

## Variants

`HandState.variant` is one field and everything that differs follows from it. It lives on
the state rather than being passed around because every rule that varies has to agree with
the deal that already happened: **a hand dealt four cards and then evaluated as Hold'em is
exactly the bug this field exists to make impossible.**

| | No-Limit Hold'em | Pot-Limit Omaha | Short Deck | Omaha Hi-Lo |
|---|---|---|---|---|
| `variant` | `'holdem'` (the default everywhere) | `'omaha'` | `'shortdeck'` | `'omahahilo'` |
| Deck | 52 | 52 | **36 — no 2s to 5s** | 52 |
| Hole cards | 2 | 4 | 2 | 4 |
| Showdown | best five of seven, free-form | **exactly two from hand + exactly three from board** | best five of seven, **re-ranked** | Omaha high **and** a separate low |
| Max raise | all-in | the pot after your call | all-in | the pot after your call |
| Where | every table | `bigpot`, members only | `shortdeck-*`, members only | `hilo-*`, members only |

**Short Deck changes the ranking, and pokersolver cannot do it.** Two rules come with the
thirty-six cards: a **flush beats a full house** (nine of each suit instead of thirteen
makes flushes the rarer hand), and **A-6-7-8-9 is a straight** — a nine-high one, because
the ace plays below the six. Ask the library and it ranks the boat over the flush and reads
the wheel as ace-high nothing, both confidently and both silently. So `lib/poker/shortDeck.ts`
owns the ranking and its own comparator, `determineWinners` routes short deck away from
`Hand.winners` entirely, and `EvaluatedHand.solved` is **absent** on a short-deck hand
because there is no pokersolver hand behind it. `tests/shortDeck.test.ts` pins both rules.
The rule set is Triton's: three of a kind does *not* beat a straight here, which is a real
variant rule elsewhere and a deliberate no.

**Five-Card Draw has no board and a street that is not a betting round.** Five cards each,
face down, one betting round, a discard, another betting round, a showdown — so `Street`
gained `draw` and `postdraw`, and `Action` gained `{ type: 'draw', discard: number[] }`. Three
things about that street are deliberate and each prevents a silent wrong hand:

- **It admits all-in players.** The draw round iterates `inHand`, not `canAct`. Routing it
  through the betting machinery would have ended the round early whenever somebody was
  all-in, and shown them down the five they were dealt after they had paid to improve.
- **The discard list is de-duplicated and bounds-checked.** The indices come off a screen,
  and `[0, 0]` would throw one card away and draw two — a deck leak, not a rendering glitch.
- **Nothing else is legal.** `legalActions` returns every betting flag false during the draw.
  Adding that turned up a missing guard on `fold`, which had been unreachable for as long as
  every street was a betting street; `tests/draw.test.ts` folds during the draw and is refused.

Five seats, and that is arithmetic: 25 cards dealt and 25 replacements is 50 against a deck
of 52. A sixth seat needs 60 and `applyAction` throws mid-hand. The equity panel shows an em
dash here — `estimateEquity` works by running out a board and a draw hand has none, so asked
anyway it would deal five community cards onto five hole cards and quote a confident
percentage of nothing.

**Omaha Hi-Lo splits every pot.** Half to the best high hand — ordinary Omaha, same
exactly-two rule — and half to the best **low**: five cards of different ranks, all eight
or lower, ace counting as one, straights and flushes not counting against it. Both halves
obey the exactly-two rule independently, and they usually want different cards. Two things
hold the arithmetic together, both in `resolveShowdown`: **no qualifying low means the high
hand scoops** (about half of all pots — awarding half a pot to an empty winner list would
delete it), and **the odd chip goes high**. `tests/hiLo.test.ts` plays a hundred hands and
asserts the chips paid out equal the chips paid in every time.

**The two-from-hand rule is the one everybody gets wrong**, including several commercial
sites historically. Four hearts in your hand is not a flush unless three hearts are also on
the board. A board that is a full house by itself does not give you that full house — you
must still play two of your own cards. `tests/omaha.test.ts` pins both, plus a property
test that deals 60 random hands and asserts the winning five is always reconstructible as
two hole cards and three board cards.

**Pot-limit, written out, because it is arithmetic with an off-by-one in it.** You may
raise by the size of the pot *after* your call, so the pot you are raising into includes
the chips you are about to put in:

```
maxRaiseTo = committedThisStreet + toCall + (pot + toCall)
```

where `pot` is every chip committed this hand on every street, including the current
round's bets. A first bet on a street has `toCall === 0`, which collapses to "bet the pot".
Capped at the stack, so pot-limit never lets you put in more than you have and never stops
you putting in all of it when the pot is bigger. One consequence worth knowing: on a short
stack the cap can fall below the minimum raise, in which case `canRaise` is false and the
only aggressive action left is calling all-in.

**Equity knows too.** `estimateEquity({ variant })` deals opponents four cards and reads
showdowns under the same rule; without it the AI would be estimating Hold'em equity for an
Omaha hand and playing a different game from the one on the table. `opponentSelectivity` is
**ignored** at Omaha rather than reused — the ranged draw weights two-card holdings by a
Hold'em notion of strength and there is no honest way to stretch that to four, so Omaha
estimates are raw equity against random hands.

**A known approximation, stated rather than hidden.** The Big Pot's opponents use the
Downtown Casino's `AiProfile`, because that is what a 5,000 buy-in seats you against
everywhere else. Their equity reading is genuinely Omaha, but their tightness, aggression
and bluff numbers were banded against two cards. It is the table most in need of a tuning
pass, and it is on the roadmap as such.

**Mystery Card is a rule on Hold'em, not a variant** (`HandState.mystery`, set from
`Venue.mystery`; the quick game `MYSTERY_TABLE`). Each player's second hole card is dealt into
`Player.mystery` instead of `hole`, face down to its owner too, and moves into `hole` as the
river is dealt (`flipMysteryCards`, also called at showdown for an all-in run-out). A hand that
folds before then keeps it face down for good. **Off `hole` is the whole design**: the AI, the
win %, the coach, the hand record and the felt all read `hole`, so none of them can see a card
that is not there. To play one card honestly, `estimateEquity` deals a short Hold'em hole's
missing card from the unseen deck on every run-out, `holeStrength`/`preflopPercentile` average
a lone card over every card it could be paired with, the push/fold chart stands down, and the
range experiments switch off for the hand. `tests/mystery.test.ts` swaps the face-down card for
another and asserts every AI decision and the win % come out identical, draw for draw. The
review masks every hand to its first card before the river (`HandRecord.mystery`) and a
Mystery hand never goes out as a review link.

**Adding a third variant** would mean: a `Variant` member, an entry in `HOLE_CARDS`, a
branch in `evaluateHand`, whatever betting rule it needs in `legalActions`, and the
`variant` threaded into `estimateEquity`. Nothing else — the store, the table and the
economy all take a `Venue` and never ask what game it is.

## Invariants worth preserving (and how they're tested)

- **Chip conservation**: total chips are constant across a hand (verified over 40
  random AI-vs-AI 6-handed hands in `tests/ai.test.ts`).
- **AI only ever returns legal actions** (else `applyAction` throws — asserted).
- **AI never folds when it can check for free.**
- **Every table in `ALL_VENUES` sits inside a real preflop band** — PFR above 5% and
  below 40%, and never calling more than 8x as often as it raises. The bands are
  measured against the profiles imported from `config/venues.ts`, so a table added or
  retuned there is covered without touching the test. Only `iterations` is overridden
  (down to 90, for suite time); read the note above `MEASURED_ITERATIONS` before
  changing that or the hand count, because both move the numbers more than they look.
- **The ladder's difficulty curve**: VPIP falls rung by rung from the Garage to the
  Main Event, and the top of the ladder raises a far greater share of the pots it
  enters than the bottom. A public claim rides on the second one — relaxing it is a
  copy change first.
- Blinds/first-to-act correct heads-up and multiway; min-raise rejection; all-in
  run-outs; side pots; kickers; ties. See `tests/*.test.ts`.

## Testing

AVA, run with `pnpm test`. Specs: `cards`, `handEval`, `pots`, `engine`, `equity`, `ai`.
`tests/helpers.ts` has `makeDeck(popOrder)` to build a deck whose `pop()` order yields
exactly the cards you want — the key to deterministic scenario tests.

```ts
// deterministic hand: hero AA, villain KK, brick board
const deck = makeDeck(['Ah','Kh','Ad','Kd','2c','7s','Ts','Jc','3d'])
let s = startHand({ seats, buttonIndex: 0, smallBlind: 5, bigBlind: 10, deck })
s = applyAction(s, { type: 'call' })   // ...
```

## Rules of engagement

- Never import React, stores, or browser APIs into `lib/poker/`.
- Any rules change ships with tests.
- Keep transitions pure: `applyAction` clones state (`structuredClone`) and returns a
  new value; callers treat `HandState` as immutable.
