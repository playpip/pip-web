# The Pip Rating

> **Status: live since 2026-11-04; second scale 2026-11-05** ([The scale, v2](#the-scale-v2)); **third scale 2026-12-21** ([The scale, v3](#the-scale-v3)). The migration is applied, `submit-rating` is deployed, and
> the repo Variable `NEXT_PUBLIC_RATING=1` is set. [To go live](#to-go-live) is kept as the
> record of how, and for a fresh project.

A number on a chess-like scale for **how well you decide**, not how much you win (Will,
2026-11-04). It is called the **Pip Rating**, never "Elo". It is public, with a live
leaderboard. The number is free for everyone; members also get the breakdown.

## Public, by decision

Pip's old rule was that nobody sees anybody else's rank. **The Pip Rating is public by Will's
decision of 2026-11-04.** The Roll (your chip balance) stays private. A
player can hide themselves from the leaderboard from the rating sheet at any time.

It is not pay-to-win (docs/membership.md rule 3): the rating measures the quality of each
decision, so more tables, more hands or more chips cannot raise it, and nothing you can buy
changes a hand. What a member gets is the breakdown, which is coaching about their own play.

## The maths

All of it is `src/lib/rating/maths.ts`, one file with no imports and no secret, run by the
browser and the tests. The Edge Function runs an exact copy, `supabase/functions/_shared/rating.ts`
(the browser may not import from that folder), and `tests/rating.test.ts` fails if the two differ.
Edit `maths.ts` and copy it across.

1. **What a decision cost.** Every priced call or fold the hero makes, as `finishHand` in
   `store/game.ts` already scores it for the read (`scoreDecisions` then `gradeDecision`). The
   loss is the big blinds it gave up against the other choice, from the cards the player
   could see; **a right decision costs 0 whatever the cards did next**, so a bad beat costs
   nothing. A spot inside the noise floor (`close`) costs 0. One decision costs at most 20 big
   blinds. A first move when it folds round to you is graded off the charts instead
   ([What counts](#what-counts)), and so is betting or checking a hand well ahead; bluffs are
   not rated. Its **stake**
   is the pot plus the price, in big blinds, capped at 200.
2. **Recent play counts more.** `loss = Σ w·cost / Σ w·stake`, where each new decision
   multiplies every earlier one's weight by `1 − 1/600`. So it is the share of what was at
   stake that you gave away, over roughly your last 600 decisions (300 until the third
   scale, 2026-12-21). Weighting by stake is what
   stops a player who folds every hand rating well on hundreds of cheap, correct folds.
3. **The scale.** `rating = 1000 − 600 × log2(loss / 0.025)`, clamped to 100..3000. 1000
   gives away 2.5% of the stake; every halving of that is 600 points. So 100 is 7% or more
   and 3000 is 0.25% or less. Drawn to read like a chess rating (Will, 2026-12-21,
   [The scale, v3](#the-scale-v3)): under 1000 a beginner, 1000 to 1500 intermediate, 1500 to
   2000 strong, 2000 and up very strong, 2500 and up the best there is.
4. **New players** start at 1000: a prior worth 100 big blinds of stake (about twenty
   decisions) that fades like any old decision. **Provisional** until 50 rated decisions;
   the sheet says "Rated after N more hands" (N is the decisions left, an upper bound on
   hands for a player who calls or folds every hand). The **peak** starts at the first
   established rating: a provisional number is never a peak (fixed 2026-12-07; before that
   the first submission's provisional rating stayed as a floor under it).
5. **Experience caps** (`EXPERIENCE_CAPS`). The number shown is held under Strong (1499)
   until 300 rated decisions, under Expert (1999) until 1,000, and under Master (2499) until
   2,500. The play underneath counts in full (`rawRatingOf`), so the number catches up when a
   cap lifts, and the server's 100-point limit is applied to the uncapped number so a cap
   lifting is never clamped. The sheet says when a cap is holding someone back.

### Where the numbers come from

`pnpm rating-calibrate` seats a hero at a real table against that table's own AI and rates its
hands exactly as the store does (`ratedDecisionsOf`). The table's players decide as they do in
the store: through `tableAi` (ranged reads from `RANGED_AI_FROM_SKILL` up) with the table's
memory. Named characters' own profiles and habits are not seated; every opponent plays the
venue's profile.

Run 2026-12-21, 1,500 hands a run, seeds 1 and 7, about 770 to 1,400 rated decisions a run
(the player who calls everything, 2,400 to 3,500, and one seed at the Micro Ring). Each range is the two seeds, and for the
scripted players the three tables. A single run is ±100 or so, and more when a few large pots
carry it (the Riverboat's two seeds are 500 apart). Ratings are to the nearest 10, on the
third scale: the shares are as measured, and each rating is the scale's reading of its share.

The rows from the Riverboat up, and the Mid, Big and High Rings, were measured after the top
tables began opening by the chart the same day (`chartOpens`, docs/poker-engine.md); the
"before" column is the same run without it. The switch changes nothing at a softer table.

**Each table's own regulars, at their own table**
(`--hands 1500 --seed 1 --venue <id> --hero regulars`):

| Table | Skill | Share given away | Rating | Before `chartOpens` |
|---|---:|---:|---:|---:|
| Friends' Garage | 0.28 | 3.8% to 4.2% | 550 to 650 |  |
| The Pub | 0.36 | 3.6% to 3.9% | 630 to 680 |  |
| The Pool Hall | 0.44 | 2.7% to 2.9% | 890 to 930 |  |
| The Card Room | 0.54 | 2.2% to 2.6% | 980 to 1100 |  |
| Downtown Casino | 0.64 | 2.1% to 2.3% | 1080 to 1150 |  |
| The Riverboat | 0.74 | 0.92% to 1.7% | 1360 to 1870 | 1410 |
| The Penthouse | 0.84 | 0.96% to 1.1% | 1720 to 1830 | 1700 to 1910 |
| Monte Carlo | 0.91 | 0.66% to 0.85% | 1930 to 2150 | 1730 to 1860 |
| Vegas Championship | 0.95 | 0.60% to 0.61% | 2220 to 2240 | 1650 to 1870 |
| The Main Event | 1 | 0.40% to 0.45% | 2480 to 2590 | 1900 to 2140 |
| Micro Ring | 0.24 | 4.1% to 5.1% | 390 to 580 |  |
| Small Ring | 0.36 | 3.9% to 4.0% | 590 to 620 |  |
| Low Ring | 0.49 | 3.3% to 4.1% | 580 to 770 |  |
| Club Ring | 0.61 | 2.5% to 3.0% | 830 to 1010 |  |
| Mid Ring | 0.74 | 1.7% | 1320 to 1350 | 870 to 1030 |
| Big Ring | 0.82 | 1.2% to 1.5% | 1470 to 1620 | 1120 to 1300 |
| High Ring | 0.89 | 0.99% to 1.5% | 1450 to 1800 | 1210 to 1430 |
| Million Ring | 0.95 | 0.89% to 1.5% | 1420 to 1890 |  |
| Gold Ring | 0.97 | 0.67% to 0.96% | 1830 to 2140 |  |

The High, Million and Gold Rings are six runs each (2026-12-23), pooled to 1.24%, 1.19% and
0.81%, about 1600, 1650 and 2000. The High Ring's first two runs had said 1690 to 1780; four
more, on the same seeds as the two new rooms, came out lower. Two runs are not enough at a
table this deep.

On 2026-12-22 the ranged tables began reading a river bet more sharply (`riverReads`,
docs/poker-engine.md). Re-run the same way, the Main Event's regulars give away 0.47% to 0.51%
and rate 2370 to 2450, and Vegas's 0.46% to 0.65% and 2160 to 2470: about 100 lower at the Main
Event, inside a run's noise, though the new AI beats the old one on the same cards. The other
rows were not run again and are the AI before it.

On 2026-12-31 the tables from The Riverboat up began playing raised pots by which seat opened them
(`raisedPots`, docs/poker-engine.md). The Main Event's regulars win 4 big blinds per 100 hands more
against the AI before, and **rate about 500 lower**: 1750 to 2210 over five seeds (mean 1960, 0.84% given
away) where the same seeds gave 2300 to 2840 before it (mean 2500, 0.45%). In the run broken down by
kind, 69% of the loss is folding before the flop: a call is priced by the pot's odds, which do not
price the streets that follow, so the grader marks down folds that win chips. One seed each at Monte
Carlo (2050 to 1600), the Penthouse (1800 to 1970), Vegas (2310 to 2340) and the High Ring (1490 to
1680), and five at the Riverboat (mean 1480 to 1690, 1400 to 1910), move both ways inside a run's
noise. The table above is the AI before this, and so is the scale, which was drawn with the Main
Event's regulars near 2500.

**Scripted players, at the Garage, the Pub and the Micro Ring**
(`--hands 1500 --seed 1 --venue garage,pub,ring-micro --hero <name>`):

| Hero | Share given away | Rating |
|---|---:|---:|
| Calls everything | 7.9% to 9.3% | 100 |
| Folds to any bet | 4.8% to 7.6% | 100 to 440 |
| Coin flip | 6.4% to 7.8% | 100 to 180 |
| Proxy "beginner" | 2.7% to 3.9% | 630 to 950 |
| Proxy "casual" | 1.9% to 2.6% | 980 to 1230 |
| Proxy "competent" | 1.3% to 1.9% | 1260 to 1570 |
| Proxy "best" | 0.65% to 1.2% | 1630 to 2170 |

At the Main Event and the High Ring (`--venue mainevent,ring-high`) "competent" rates 1510
to 1900 and "best" 1870 to 2180.

What it shows (`--kinds` prints where each hero's loss comes from):

- **Where the top sits.** The Main Event's regulars rate about 2500, Vegas's about 2200 and
  Monte Carlo's about 2000, and the "best" proxy from 1600 to 2200. That is what the third
  scale was drawn for. On the second scale the same play read 1870 to 1930 for the Main
  Event and nothing Pip had reached 2000: that scale was drawn on 2026-11-05 so that 2000
  sat at the edge of the best proxy, and grading value bets (2026-12-07) then moved every
  proxy down.
- **Before `chartOpens` the top of the ladder gave most away before the flop**: half to two
  thirds of the loss from the Penthouse up was opening, folding and calling against the
  charts, a third of it on the first move alone, because those rungs opened about half what
  the chart opens (`OPENING` in config/aiGates). The Penthouse, Monte Carlo and Vegas could
  not be told apart. Opening by the chart takes the first move's share to nothing at the
  Main Event and puts the top four rungs in ladder order. What is left there is folding and
  calling to a raise before the flop (55% to 70% of the Main Event's loss), where the
  tables' AI reads its opponents as weighted ranges and the grader does not.
- **The Rail rates lower than the ladder at the same skill** (High Ring about 1600 at 0.89,
  Monte Carlo 1930 to 2150 at 0.91). A ladder run has 220 to 250 shove-chart spots, which
  these bots play at almost no cost and which carry weight; a Rail table is always 100 big
  blinds deep and has 3 to 18. The Rail's bots also give more away folding the turn and river.
- **The "best" proxy's loss is mostly unbet value** (60% to 70% of it at the soft tables): it
  checks a hand that is well ahead about a third of the time. The tables' own AI bets them
  (`SURE_VALUE`).
- **Folding to any bet rates 400 to 440 at the Pub** and is at or near the floor elsewhere.

### Checked against results

Does a higher rating win? `pnpm bot-duel --layout solo` seats one player at a table of
another's on the same cards, once in every chair, so the luck of the deal cancels. Run
2026-12-21: 100 big blinds, the stack reset every hand, sims capped at 300, 6,000 deals
(24,000 for the two marked). Big blinds per 100 hands for the one seat, with the 95% interval.

| One seat of | At a table of | Result |
|---|---|---:|
| The Pub's regulars | the Garage's | +8.1 (-1.1 to 17.3) |
| The Pool Hall's | the Pub's | +12.1 (1.7 to 22.4) |
| The Card Room's | the Pool Hall's | +8.5 (-0.7 to 17.6) |
| The Casino's | the Card Room's | +12.3 (3.3 to 21.3) |
| The Riverboat's | the Casino's | +1.8 (-8.6 to 12.2) |
| The Penthouse's | the Riverboat's | -1.0 (-11.8 to 9.8) |
| Monte Carlo's | the Penthouse's | -5.2 (-16.2 to 5.8) |
| Vegas's | Monte Carlo's | +6.5 (-3.9 to 16.8) |
| The Main Event's | Vegas's (24,000) | +2.0 (-3.6 to 7.6) |
| The Main Event's | the Riverboat's (24,000) | +12.4 (6.5 to 18.4) |
| The Main Event's | the Casino's | +12.7 (0.1 to 25.2) |
| The Main Event's | the Garage's | +90.8 (72.1 to 109.5) |

| One seat of | At the Garage | At the Casino | At the Main Event |
|---|---:|---:|---:|
| Proxy "beginner" | +16 | -42 | -89 |
| Proxy "casual" | +39 | -23 | -60 |
| Proxy "competent" | +47 | -23 | -53 |
| Proxy "best" | +75 | -21 | -43 |

(Each ±14 to ±20.)

- **In order, where it can be told.** The scripted players finish in rating order at all
  three tables, each rung from the Garage to the Casino beats the one below, and the Main
  Event's regulars beat the Riverboat's and the Casino's tables.
- **From the Riverboat up, adjacent rungs cannot be told apart on results** at this sample,
  though their ratings run from about 1400 to 2500.
- **The rating under-rates the tables' own AI against the proxies.** The "best" proxy rates
  1630 to 2170 and loses 21 big blinds per 100 at the Casino, whose regulars rate 1080 to
  1150; "competent" and "casual" lose as much. The Casino's bots are several hundred points
  stronger than their rating says. The proxies play the AI with no switches and the tables
  from the Pool Hall up play ranged reads, sure value bets and the story of the hand, most
  of which the rating does not grade (bluffs and thin bets), or grades with a cruder read of
  opponents than the bots have (calls and folds). That holds for deep cash; see the
  sit-and-go table below before reading it as the whole story.
- A caveat on the comparison: this is deep cash with capped sims, and the ratings above come
  from sit-and-gos with the shove chart in them. The next table is the same check in the
  ladder's own format, and there the order holds.

**As sit-and-gos** (`--mode sng --layout solo --venue casino`, 600 deals each, the Casino's
own blinds): one seat of each player among the Casino's regulars, as the return on an entry.
0 is the Casino's regulars themselves.

| One seat of | Rating | Return an entry |
|---|---:|---:|
| The Garage's regulars | 550 to 650 | -50% (-55 to -44) |
| The Pub's | 630 to 680 | -36% (-42 to -30) |
| Proxy "beginner" | 630 to 950 | -28% (-34 to -22) |
| The Pool Hall's | 890 to 930 | -27% (-33 to -21) |
| Proxy "casual" | 980 to 1230 | -5% (-12 to 2) |
| The Casino's | 1080 to 1150 | 0 |
| The Riverboat's | 1360 to 1870 | +12% (4 to 19) |
| Proxy "competent" | 1260 to 1900 | +15% (8 to 23) |
| Proxy "best" | 1630 to 2180 | +20% (12 to 28) |
| Vegas's | 2220 to 2240 | +23% (15 to 30) |
| The Main Event's | 2480 to 2590 | +26% (18 to 33) |

- **In a sit-and-go the rating orders all eleven as their results do.** That includes the
  "best" proxy, which wins here and loses the cash game above.
- **The cash loss is a deep-stack leak the grader cannot see.** At 100 big blinds the "best"
  proxy folds to a 3-bet 0.5% of the time (the Casino's regulars 26%) and gives up its big
  blind to a steal 11% (31%). Each of those calls is right on its price and loses over the
  streets that follow, which pot odds do not price.
- **At the top the rating separates players more than this table's results do**: from the
  "best" proxy to the Main Event's regulars is some 600 points and 5 points of return, inside
  the interval. A table of the Casino's regulars is a poor yardstick for the top.

**Was the grader's read of opponents the gap? No** (`--read ranged`, an experiment in
`scripts/rating-calibrate.ts`, seed 1). A call or fold is priced against one selectivity
number per opponent; the ranged tables' AI reads each opponent as a weighted range. Pricing
with that read moves the ranged tables' regulars up (the Casino's 1150 to 1270, the
Riverboat's 1360 to 1570, Vegas's 2220 to 2450, the Main Event's 2480 to 2810, the High
Ring's 1780 to 2180) and leaves the Garage's, the Pub's and the proxies where they were.
Both reads put the eleven above in the same order, so it would cost a ranged estimate at
every decision, on the device and the room server, for no better order. Not shipped.

The proxies decide with the same equity estimate that grades them, so they agree with the
grader more than a person would; real players will sit lower than their proxy. A sound human
beginner will sit below the beginner proxy, roughly 300 to 850. The ladder's regulars rate
below what they win (above), because their difficulty is partly aggression, which this does
not grade; that is why the bands are not named after venues.

Earlier runs, for the record, in the second scale's numbers. 2026-11-04 (calls and folds only): "best" gave away 1.5% to
1.6%. 2026-11-05 (first moves graded off the charts, 400 hands, the AI before ranged reads):
regulars from 710 to 950 at the bottom three rungs up to 1300 to 1400 at the Riverboat, and
"best" 1670 to 2160, which the scale was drawn from. Those rows are not comparable with the
table above: value bets were not yet graded and the tables played the older AI.

**Bands** (`RATING_BANDS`): Novice (under 600; "Learning" until 2026-12-06, which was too long for the ladder), Steady (600), Solid (1000), Strong (1500),
Expert (2000), Master (2500). The band is a player's one rank, everywhere (Will, 2026-12-23); the Roll's own titles were removed that day. The edges are the
chess ladder Will asked for on 2026-12-21 (under 1000 beginner or amateur, 1000 to 1500
intermediate, 1500 to 2000 strong intermediate, 2000 very strong, 2500 the best); Novice and
Steady split the first of those so the ladder keeps six steps. On the second scale they were
800, 1200, 1600, 2000 and 2400.

## What counts

Every Hold'em hand dealt through `store/game.ts`: the ladder, the Rail, the Daily, the freeroll,
Hold'em side tables and quick games that deal through the store, and **every multiplayer game**:
private rooms, open tables and slow games (Will, 2026-11-27: "slow games don't seem to affect
rating... it should"). Not other variants (the pricing is two-card equity), not drills. `ratedDecisionsOf`
(`src/lib/rating/hand.ts`) turns a finished hand into its rated decisions, and both the store and
`pnpm rating-calibrate` call it, so the calibration measures exactly what the table rates.

Three families of decision (Will, 2026-11-05: "measure more factors too, like raising"):

1. **Calls and folds facing a bet**, by street, priced as above (`preflop-call` … `river-fold`).
2. **Your first move when it folds round to you before the flop**, graded off the two charts
   the app already teaches (`src/lib/rating/preflop.ts`). These replaced the call-or-fold
   pricing for those spots, which treated a first-in fold or limp as a call against every
   player at the table and could not see a raise at all.
   - **15 big blinds or fewer, `preflop-shove`:** the shove chart (`lib/drills/shoveRange`)
     solves shove-or-fold for every seat and stack from 3 to 15 big blinds, and `shoveEv`
     prices any hand against the solved calling ranges behind. A shove or a fold has an exact
     value in big blinds; inside the chart's sampling margin it costs nothing. The callers are
     the equilibrium ones, not Pip's bots, so nothing is a guess about opponents. A raise of
     half your stack or more counts as a shove; a smaller raise or a limp is not graded.
   - **25 big blinds or more, `preflop-open`:** the opening chart the guides teach
     (`opensHand` in config/positions). It says raise or fold and not by how much, so the costs
     are fixed sizes (`OPEN_COST`): 0.4 big blinds for each band a raised hand sits past where
     the seat opens, 0.3 plus 0.4 a band for folding a hand the seat opens, 2 for folding jacks
     or better or ace-king, 0.3 for limping a hand worth a raise. This is a stated
     simplification, not solver output; the limp was measured ([below](#what-a-limp-costs)).
   - **Limps where no chart covers the spot** (2026-12-23): between 15 and 25 big blinds a limp
     costs what it does deep, and from the small blind past 15 it costs 0.4 with a strong hand
     (the chart's first two bands) and 1 with jacks or better or ace-king. Raising those hands
     there counts as right.
   - **Not graded:** folds and loose raises in those spots, a limp with a weaker hand from the
     small blind, a limp at 15 big blinds or fewer, and clear folds:
     junk deep, or a hand that loses more than a big blind shoved. Counting thousands of free,
     obvious folds would let a player who never plays a hand rate well on them.
   #### What a limp costs

   `pnpm limp-cost` (2026-12-23) folds a deal round to a player and plays it out limped, raised
   to 2.5 big blinds and folded, with the Card Room's AI in every seat afterwards. 2,500 deals a
   cell; big blinds a raise makes over a limp, 95% intervals:

   | Hand | Small blind, 20 / 33 / 100 deep | Button, 20 / 33 | Cutoff and first to act, 20 / 33 |
   |---|---|---|---|
   | Jacks or better, ace-king | 1.1 / 1.1 / 1.4 (±0.3 to 0.8) | 0.6 / 0.4 (±0.5) | 0.1 to 0.3 (±0.5 to 0.8) |
   | Opens from any seat | 0.5 / 0.4 / 0.3 (±0.3 to 0.6) | 0.1 / 0.0 (±0.5) | 0.3 to 0.6 (±0.4 to 0.6) |
   | Middle onwards | 0.3 / 0.3 / 0.3 (±0.2 to 0.4) | 0.2 / 0.1 (±0.4) | 0.2 to 0.5 (±0.4 to 0.5) |

   So a limp is a small mistake everywhere but the small blind, and a premium is not a special
   case outside it. The AI plays on well after limping; a player who limps and then calls too
   much loses more, and those calls are graded where they happen. Grading the same hands both
   ways moved no table's regulars by more than 11 points, so the shares above stand. It takes
   about 60 points off a player who limps nearly every hand they play.

3. **Betting your good hands** (`flop-value`, `turn-value`, `river-value`; 2026-12-07,
   `src/lib/rating/value.ts`). When it is checked to you after the flop and your hand is
   well ahead of what they can hold (an equity of 75% or more, from the same estimate and
   ranges as a call), a bet costs nothing and counts, and a check costs a share of the pot:
   nothing at 75%, rising to 30% of the pot with a hand that cannot lose. A check with
   players still to act costs half that (they may bet for you); a check that ends the street
   cannot be a trap. Below 75% nothing is graded, check or bet. A stated simplification, like
   the opening chart's costs. The snapshot carries `checkedTo` for it; older records have none
   and are not graded.

   Why (ratings here are on the second scale): a simulation on 2026-12-07 (2,000 to 2,500 hands a player, the same deals) seated a
   proxy that makes the best proxy's calls and folds but never bets. It rated 1450 to 1600
   and won 17 big blinds per 100 hands at the weakest ring table and lost 34 at the Casino's,
   less than the "casual" proxy, which rated 1100 to 1240. With this it rates about 980 to
   1170, level with what it wins. Every proxy that bets drops too, because the proxies check
   a hand that is well ahead a third of the time: "best" from about 1830-1970 to 1470-1670,
   "competent" by about 100, "casual" by about 70. The scale was not redrawn.
4. **Bluffs, and any bet with a hand that is not well ahead, are not rated.** Their value
   depends on how often opponents fold. Pip could measure that against its own bots, but then
   the rating would reward beating Pip's bots rather than good poker. The hand review shows
   them as Standard with "No clear best move" (docs/review.md).

**Only what the player could see.** The cost comes from the `HeroDecision` snapshot, taken
when the player acted, and the hero's own hole cards. A format that hides a card from the
player (Mystery Card) must leave it out of the snapshot or mark the venue `unrated`.

### Multiplayer: rated by the room server

A room hand is never priced on a device. When it finishes, the room server builds each
person's copy from what their seat saw (`lib/multiplayer/games.ts`), runs the same
`ratedDecisionsOf`, and writes the decisions to `public.rating_inbox` (service role only,
`record_room_hands`). `submit-rating` counts the inbox with every submission, and on a read
with an empty queue (`decideSubmission`'s `served`): first, outside the client's rate and
timing checks, because the server saw them dealt and they finish at their own pace beside the
device's hands. They still go through the shape checks and the 100-point limit. The device asks
three seconds after a hand finishes in front of the player, and three seconds after they open
a table (a slow game finishes hands while they are away), so the move lands at the table
(`readRatingSoon(true)`, Will 2026-12-04: a slow table "didn't move from 1086"). It asks again
about 20 seconds after a room deals, which catches a write the first read was too early for,
and adopts what comes back. Home reads the row each time it opens, at most once a minute.

A hand in which the server moved for you because your time ran out (`RoomPlayer.movedFor`) is
kept in your games but not rated (Will, 2026-11-29): a check or fold you never chose is not a
decision.

## Storage

- On the device: `profile.rating` (persisted, synced; the side with more rated decisions wins
  the merge, like a drill rating) and a queue of unsent hands in `localStorage`
  `pip.ratingQueue` (at most 1,500 hands, sent 200 at a time, 20 seconds apart). A guest's
  hands queue too and go up only once they sign in, so the server replays them rather than
  starting the account at one hand. Hands still waiting are played on top of the server's
  answer (`adoptServer`), so the number on the device does not fall back while a backlog goes up. Before a
  send, hands within an hour of the 14-day limit are dropped and only the oldest that fit
  under the hourly limit go, because one refused hand refuses the whole submission.
- On the server: `public.ratings`, the board (name, face, rating, peak, rated decisions,
  week start, hidden, flagged), readable by anyone where not hidden or flagged, and always by
  its owner; `public.rating_state`, the arithmetic and rate limits, readable by nobody. Only
  the Edge Function writes either, with the service role.

## Anti-cheat: what the server checks, and what it cannot

**Said plainly: hands against the AI are dealt, played and priced on the player's device.** The
server never sees a hand, only the list of decisions and their costs. A determined cheat can
send decisions that never happened, and no check below can prove otherwise. The checks make
that slow, bounded and visible, not impossible.

`submit-rating` (`decideSubmission`):

- **Signed in only**; it rates the caller's own row and nothing else.
- **It recomputes.** The client's rating is never read; the decisions are replayed onto the
  server's stored state.
- **Shape**: at most 200 hands a submission, 1 to 8 decisions a hand, a known kind, a loss
  from 0 to 20 big blinds and never more than its stake, a stake from 1 to 200. One bad
  value refuses the whole submission.
- **Timing**: hands in order, at least 2 seconds apart, no more than 2 minutes in the future,
  no more than 14 days old. **No hand counts twice**: the server remembers the finish times of
  the last 500 hands it counted (`rating_state.counted`) and takes everything at or before
  `counted_from` as counted. A counted hand is left out, not refused, so the new hands sent
  with it still count; a submission with nothing new is refused as `already-counted`. So a
  second device's unsent hands, or a guest's backlog brought to an account that has played
  since, still count once (2026-12-07; before that anything older than the newest hand
  counted was dropped).
- **A wrong device clock is corrected** (2026-12-07). The device sends its own clock
  (`sentAt`); more than 30 seconds from the server's, every hand's time is moved by the
  difference before the checks. Before this a clock a few minutes fast had every hand
  refused as `from-the-future`. The server also keeps each counted hand's time as the
  device sent it (`counted.sent`), so a hand sent again after a lost answer is known by
  that and counts once, even when the correction came out different the second time
  (2026-12-16).
- **Rate**: one submission per 15 seconds, at most 900 decisions an hour.
- **Max change**: once established, one submission moves the rating at most 100 points
  (60 on the second scale; the same share of a halving).
- **Flag**: after 200 decisions, a record that gives away less than 0.105% of the stake
  (`IMPLAUSIBLE_LOSS`; the Main Event's regulars, the best play measured, give away four
  times that) flags the row off the board until a person clears it. The line is a share and
  not a rating because it is past the top of the scale, where 3000 is 0.25%: it is the
  share that 2600 was on the second scale. Rejections are
  counted in `rating_state.rejected` for whoever reviews it.
- Names and faces are cleaned (length, control characters, avatar shape).

A cheat who sends plausible-looking decisions slowly will not be caught by this. Review the
top of the board by hand; if it becomes a problem the upgrade is rating only server-dealt
hands (multiplayer).

## Who sees what

| | Guest | Free account | Member |
|---|---|---|---|
| Own rating, peak, band | yes, local | yes | yes |
| On the leaderboard | no ("Make an account to join the leaderboard") | yes, unless hidden | yes, unless hidden |
| History graph, what is moving it | no | no (one line to `membershipFor('rating')`) | yes |

Events: `rating-sheet-opened`, `leaderboard-opened` (once a tab).

## On Home

The Pip Rating is the big number on Home by default (`menu/HomeNumber`, Will 2026-11-29). It
took the spot from the Roll: the Roll is spent at every buy-in, so a headline made of it
shrinks each time you sit down, and the rating is only earned.

**Tapping the big number swaps it with the Roll** (Will, 2026-11-30), with a short slide, and
the choice is kept on the device (`lib/homeNumber`, `pip.homeNumber`). Whichever is not big
sits in the quiet row beside the streak, with its own "today". Both faces are stacked in one grid cell
and cross-fade, so a swap moves what is below only when one number has a line and the other has none. The big Roll has its peak under
it, the way the rating has its band and peak. The sparkline is short (10rem, last 30 points). A
number with no line yet keeps no space for one (Will, 2026-12-27).

- No decisions yet: **Unrated**, "Rated after 50 more hands".
- Provisional: the number, a Provisional pill, "Rated after N more hands".
- Established: the number, "▲18 today", the band, the peak when it is above the number,
  and a sparkline of the rating by day.
- "Today" is measured from the rating before the UTC day's first rated decision. For hands the
  server rated (multiplayer), that is the number this device last had (`adoptServer`), so a
  device that has been away counts what it missed. It is hidden when nothing has moved.

The rating sheet opens from the band line under the big rating, or from the rating in the
quiet row when the Roll is big. A build without `NEXT_PUBLIC_RATING` has only the Roll.

## Where else it shows

Added 2026-12-05 (Will: "explain it and make it as clear as possible during onboarding, and
things to make people look at it and covet it. Like chess.com").

- **Your colour**: the ladder, the rating sheet's glow and graph, and the share picture are
  drawn in your avatar's background colour (`lib/useAccent`), like the charts on Stats.
- **The band ladder** (`rating/BandLadder`): the six bands as one row, the ones you have
  passed filled and yours part filled. On the welcome flow's save step, in the rating sheet
  and on the leaderboard's "Your Pip Rating" card.
- **Welcome flow, save step** (`onboarding/WelcomeFlow` → `FirstRating`): the number the
  first game started, the ladder, and one line on what moves it, above the account card. Kept
  short so the account button stays in sight. "Your Pip Rating on the leaderboard" is one of
  the account's reasons (`SavePlayer`).
- **Sidebar** (`nav/Sidebar` → `Who`): the rating and its band at the end of your row. The
  Roll's rank is no longer there: beside an unlabelled number it read as the rating's band.
  On a phone the line under your name in the nav bar is "Rating 1,163" (`AppBar`).
- **Home**: the band line also says how far the next band is, "Solid · 197 to Strong".
- **End of a tournament** (`table/RunRecap` → `RatingLine`): the rating now and the run's
  move, "▲12". The game store notes the rating as the run starts (`RunTally.ratingAtStart`)
  and the line shows only when the run had a rated decision.
- **Stats** (`profile/StatsPage`, 2026-12-23): the page leads with the number, its peak, the
  band ladder and the points to the next band, with ways to the rating sheet and the
  leaderboard. Members see the rating by day. The Roll is a card further down.
- **The Daily's tier** is the band ([game-flow.md](./game-flow.md)).
- **Leaderboard**: "Your Pip Rating" card with your place, band, points to the next band and
  the ladder; "How it's graded" opens the rating sheet.

- **A table's page** (`menu/TableScreen` → `Players`, 2026-12-21, Will: "it'll quantify what
  to pick a bit better"): beside the difficulty word and dots, "Rated about 2,250", the
  rating that table's regulars were measured at. The numbers are `lib/rating/tables.ts`:
  each table's measured share of the stake given away
  ([Where the numbers come from](#where-the-numbers-come-from)), read through the scale and
  rounded to 50, so a change of scale moves them. Only the ladder and the Rail were
  measured, so only they show a number; a side table, a challenge, the Daily, a built table
  and any game but Hold'em show none. Re-measure and update the shares when a table's AI
  changes. `tests/tableRatings.test.ts` holds every rung and Rail table to having one, and
  to never rating below the table under it.

- **Play Bots** (`/game/bots`, 2026-12-23): every bot shows its rating, from the share it was
  measured at (`config/bots.ts`), rounded to 50 the same way. Each was measured heads-up at a
  friendly table (75 big blinds) against the Garage's, the Casino's and the Main Event's AI in
  turn (`pnpm rating-calibrate --bots`), 500 or 600 hands against each, over two to six seeds
  pooled by the blinds at stake. The bots near the top or near a level's edge had the most.
  A single seed swings by 150 or so and by 400 at the top, so two bots a hundred apart up
  there are not reliably in order. One yardstick for all forty-two, so the numbers compare with
  each other; they are not a ladder table's number at the same skill, which was measured
  against its own players at its own size. Your own rating counts at Play Bots, at a friendly
  table too: it grades decisions, and those are as real there.

- **Other people's ratings** (2026-12-06), under one rule everywhere: only a rating that is
  on the board (not hidden, not flagged), past provisional, and that its owner shows on their
  profile.
  - **At a multiplayer seat**: after the name on the nameplate ("Ben 1,412"), beside
    Host / Here in the room's lobby, and with its band in the player's sheet. The room server
    reads it as somebody sits down or comes back (`rooms/src/rating.ts`) and it travels on the
    seat (`SeatView.rating`); the account id still never leaves the server. Left off the
    plate at a crowded phone table and under the dealer button on a phone.
  - **In the friends list**: at the end of a friend's row with its band. `my_friends()`
    returns it (`20261206120000_friend_ratings.sql`).

### The share card (2026-12-06)

The leaderboard's "Your Pip Rating" card has a **Share** button, and so does
the rating sheet on Home (without your place, which the sheet does not load).
It opens a
square picture of the rating: your face and name, the number, your band in a
pill (or "Provisional"), the six-band ladder with where you stand, your place on
the board if you have one, and `playpip.io`.

- Drawn on a canvas in the browser by `lib/rating/shareCard.ts`; the dialog is
  `components/rating/ShareRating.tsx`. Nothing is uploaded.
- **Share** hands the picture and one line of text to the system's share sheet
  where the browser can share a file. Where it cannot, the button is **Save
  picture**. **Copy text** copies the line ("My Pip Rating is 1,403 (Solid).
  playpip.io").
- A provisional rating says "provisional" and never names a band.
- Events: `rating-share-opened`, `rating-shared`.

## At the table

Your rating is in your own panel at every live table, solo and multiplayer, under the stack:
"Rating 1,412" (`rating/TableRating`, Will 2026-12-03: "see their rating update per hand like
you can on chess.com when you do puzzles"). When a hand moves it, the number counts to its new
value and the move sits beside it for six seconds, green "▲2" or red "▼14".

- It watches the rating in the profile store and nothing else. A solo hand is rated on the
  device as it finishes, so the move lands with the result. A room hand is rated by the server,
  so its move lands when the number is read back, about three seconds after the hand finishes.
  A slow-game hand that finished while you were away moves it just after you open the table.
- A hand with no rated decision, or one that rounds to no change, shows no move.
- Nothing is shown before the first rated decision, in the review, in lessons or in a build
  without `NEXT_PUBLIC_RATING`.

## The scale, v2

Shipped 2026-11-05 (Will: "Some people will never reach 2000 in chess"). Three changes, one
re-map: first moves graded off the charts ([What counts](#what-counts)), the scale redrawn
from the new calibration (1000 at 2.5%, 350 a halving; it was 4.5% and 700), and the
experience caps. The play behind every rating (`core`) carried over; only the numbers
derived from it changed.

- **Device**: `PERSIST_VERSION` 32 keeps `core` and clears the peak, the graph and today's
  start, which were numbers on the old scale.
- **Server**: `20261105010808_ratings_v2_scale.sql` works every board row out again from
  `rating_state.core` by the same rule as `ratingOf`, and resets the peak and this week's
  start to it.
- **The two new kinds** (`preflop-open`, `preflop-shove`) are new values the server must
  know before any client sends them, or the whole submission is refused as `bad-kind` and
  dropped.

**Order to ship it**, from `pip-web/`: deploy the function first
(`supabase functions deploy submit-rating`), then apply the migration
(`pnpm supabase:db:push:dry-run`, check it lists only `20261105010808_ratings_v2_scale.sql`,
then `pnpm supabase:db:push`), then push the app to main.

Done 2026-11-05 in that order: `submit-rating` version 2 deployed, the migration applied (the
three rows on the board then went from 1681 / 1590 / 1385 to 1043 / 998 / 896), then the app.

## The scale, v3

Built 2026-12-21 (Will: "I want the ratings to reflect a chess rating", and Vegas "should be
2000+"). The ladder asked for: under 1000 beginner or amateur, 1000 to 1500 intermediate,
1500 to 2000 strong intermediate, 2000 and up very strong, 2500 and up the best in the world,
3000 an engine.

What led to it, all on 2026-12-21 and all in [Where the numbers come from](#where-the-numbers-come-from):
every rung measured (the Main Event's regulars at 1530 to 1670 on the second scale), the top
tables retuned to open by the chart (1870 to 1930), and the rating checked against results,
where in a sit-and-go it orders eleven players as their results do. So the grader was left
alone and the scale was stretched.

- **The scale**: 1000 stays at 2.5% of the stake; a halving is 600 points, not 350
  (`STEP`). A rating `r` on the second scale is `1000 + (r − 1000) × 600 / 350` on the
  third, until it meets the floor or the ceiling: 100 is now 7% or more (it was 15%), 3000
  is 0.25% or less (it was 0.025%). Calling every bet, and a coin flip, are at the floor.
- **Bands** to 600, 1000, 1500, 2000 and 2500, and the **experience caps** with them (1499,
  1999, 2499, at the same 300, 1,000 and 2,500 decisions).
- **Limits**: 100 points a submission (it was 60). The flag is now a share
  (`IMPLAUSIBLE_LOSS`), the same play it always was.
- **The memory is 600 decisions, not 300** (`DECAY`). Measured with `--wobble` (6,000 hands,
  seed 3): with its play held the same, the middle 80% of a settled rating on the new scale
  spanned 180 points for the Garage's regulars, 340 for the Casino's and 720 for the Main
  Event's at 300 decisions; 110, 160 and 460 at 600; 80, 70 and 320 at 1,000. Will chose 600:
  about half the swing, and an improvement still shows within some 800 hands. A stored
  `core` carries over as it is and fades at the new rate from here.
- **Not changed**: what is graded, the play behind every rating (`core`), the starting
  rating of 1000.
- **Device**: `PERSIST_VERSION` 39 keeps `core` and clears the peak, the graph and today's
  start, which were numbers on the old scale.
- **Server**: `20261221220000_ratings_v3_scale.sql` works every board row out again from
  `rating_state.core` by the same rule as `ratingOf`, and resets the peak and this week's
  start to it.

**Order to ship it**, from `pip-web/`, as for v2: deploy the function first
(`supabase functions deploy submit-rating`), then apply the migration
(`pnpm supabase:db:push:dry-run`, check it lists only `20261221220000_ratings_v3_scale.sql`,
then `pnpm supabase:db:push`), then push the app to main. A device still on the old build
shows its own number on the old scale until it updates; the board is right from the migration.

## To go live

For Will or the lead, in this order, from `pip-web/`:

1. Apply the migration: `pnpm supabase:db:push:dry-run`, check it lists only
   `20261104090000_ratings.sql`, then `pnpm supabase:db:push`.
2. Deploy the function: `supabase functions deploy submit-rating`. It needs no new secret
   (`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided).
3. Check it answers: sign in on a test account in a preview, play a few hands, and see a row
   appear in `public.ratings`.
4. Turn the screens on: add the repo Variable `NEXT_PUBLIC_RATING=1`
   (`gh variable set NEXT_PUBLIC_RATING --body 1 -R playpip/pip-web`) and redeploy (push to
   main, or re-run "Build and Deploy to Cloudflare Pages").
5. Update the copy that still says there is no leaderboard: README.md, ROADMAP.md, docs/brand.md
   and `Landing.tsx` (the membership page already switches on the flag).
