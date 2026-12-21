# The Pip Rating

> **Status: live since 2026-11-04; second scale 2026-11-05** ([The scale, v2](#the-scale-v2)). The migration is applied, `submit-rating` is deployed, and
> the repo Variable `NEXT_PUBLIC_RATING=1` is set. [To go live](#to-go-live) is kept as the
> record of how, and for a fresh project.

A number on a chess-like scale for **how well you decide**, not how much you win (Will,
2026-11-04). It is called the **Pip Rating**, never "Elo". It is public, with a live
leaderboard. The number is free for everyone; members also get the breakdown.

## Public, by decision

Pip's old rule was that nobody sees anybody else's rank. **The Pip Rating is public by Will's
decision of 2026-11-04.** The Roll (your chip balance) and the Roll titles stay private. A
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
   multiplies every earlier one's weight by `1 − 1/300`. So it is the share of what was at
   stake that you gave away, over roughly your last 300 decisions. Weighting by stake is what
   stops a player who folds every hand rating well on hundreds of cheap, correct folds.
3. **The scale.** `rating = 1000 − 350 × log2(loss / 0.025)`, clamped to 100..3000. 1000
   gives away 2.5% of the stake; every halving of that is 350 points.
4. **New players** start at 1000: a prior worth 100 big blinds of stake (about twenty
   decisions) that fades like any old decision. **Provisional** until 50 rated decisions;
   the sheet says "Rated after N more hands" (N is the decisions left, an upper bound on
   hands for a player who calls or folds every hand). The **peak** starts at the first
   established rating: a provisional number is never a peak (fixed 2026-12-07; before that
   the first submission's provisional rating stayed as a floor under it).
5. **Experience caps** (`EXPERIENCE_CAPS`). The number shown is held under Strong (1599)
   until 300 rated decisions, under Expert (1999) until 1,000, and under Master (2399) until
   2,500. The play underneath counts in full (`rawRatingOf`), so the number catches up when a
   cap lifts, and the server's 60-point limit is applied to the uncapped number so a cap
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
carry it (the Riverboat's two seeds are 300 apart). Ratings are to the nearest 10.

The rows from the Riverboat up, and the Mid, Big and High Rings, were measured after the top
tables began opening by the chart the same day (`chartOpens`, docs/poker-engine.md); the
"before" column is the same run without it. The switch changes nothing at a softer table.

**Each table's own regulars, at their own table**
(`--hands 1500 --seed 1 --venue <id> --hero regulars`):

| Table | Skill | Share given away | Rating | Before `chartOpens` |
|---|---:|---:|---:|---:|
| Friends' Garage | 0.28 | 3.8% to 4.2% | 740 to 800 | |
| The Pub | 0.36 | 3.6% to 3.9% | 780 to 810 | |
| The Pool Hall | 0.44 | 2.7% to 2.9% | 940 to 960 | |
| The Card Room | 0.54 | 2.2% to 2.6% | 990 to 1060 | |
| Downtown Casino | 0.64 | 2.1% to 2.3% | 1040 to 1090 | |
| The Riverboat | 0.74 | 0.92% to 1.7% | 1210 to 1510 | 1240 |
| The Penthouse | 0.84 | 0.96% to 1.1% | 1420 to 1480 | 1410 to 1530 |
| Monte Carlo | 0.91 | 0.66% to 0.85% | 1540 to 1670 | 1430 to 1500 |
| Vegas Championship | 0.95 | 0.60% to 0.61% | 1710 to 1720 | 1380 to 1510 |
| The Main Event | 1 | 0.40% to 0.45% | 1870 to 1930 | 1530 to 1670 |
| Micro Ring | 0.24 | 4.1% to 5.1% | 640 to 750 | |
| Small Ring | 0.36 | 3.9% to 4.0% | 760 to 780 | |
| Low Ring | 0.49 | 3.3% to 4.1% | 750 to 860 | |
| Club Ring | 0.61 | 2.5% to 3.0% | 900 to 1010 | |
| Mid Ring | 0.74 | 1.7% | 1180 to 1200 | 930 to 1020 |
| Big Ring | 0.82 | 1.2% to 1.5% | 1270 to 1360 | 1070 to 1180 |
| High Ring | 0.89 | 1.0% to 1.1% | 1400 to 1460 | 1120 to 1250 |

**Scripted players, at the Garage, the Pub and the Micro Ring**
(`--hands 1500 --seed 1 --venue garage,pub,ring-micro --hero <name>`):

| Hero | Share given away | Rating |
|---|---:|---:|
| Calls everything | 7.9% to 9.3% | 340 to 420 |
| Folds to any bet | 4.8% to 7.6% | 440 to 670 |
| Coin flip | 6.4% to 7.8% | 430 to 520 |
| Proxy "beginner" | 2.7% to 3.9% | 780 to 970 |
| Proxy "casual" | 1.9% to 2.6% | 990 to 1130 |
| Proxy "competent" | 1.3% to 1.9% | 1150 to 1340 |
| Proxy "best" | 0.65% to 1.2% | 1370 to 1680 |

At the Main Event and the High Ring (`--venue mainevent,ring-high`) "competent" rates 1300
to 1530 and "best" 1510 to 1690.

What it shows (`--kinds` prints where each hero's loss comes from):

- **Nothing Pip has reaches 2000.** The Main Event's regulars sit at 1870 to 1930, at the top
  of Strong, and the "best" proxy around 1400 to 1700. The scale was drawn on 2026-11-05 so
  that 2000 sat at the edge of the best proxy (then 1670 to 2160); grading value bets
  (2026-12-07) moved every proxy down and the scale was not redrawn.
- **Before `chartOpens` the top of the ladder gave most away before the flop**: half to two
  thirds of the loss from the Penthouse up was opening, folding and calling against the
  charts, a third of it on the first move alone, because those rungs opened about half what
  the chart opens (`OPENING` in config/aiGates). The Penthouse, Monte Carlo and Vegas could
  not be told apart. Opening by the chart takes the first move's share to nothing at the
  Main Event and puts the top four rungs in ladder order. What is left there is folding and
  calling to a raise before the flop (55% to 70% of the Main Event's loss), where the
  tables' AI reads its opponents as weighted ranges and the grader does not.
- **The Rail rates lower than the ladder at the same skill** (High Ring 1400 to 1460 at 0.89,
  Monte Carlo 1540 to 1670 at 0.91). A ladder run has 220 to 250 shove-chart spots, which
  these bots play at almost no cost and which carry weight; a Rail table is always 100 big
  blinds deep and has 3 to 18. The Rail's bots also give more away folding the turn and river.
- **The "best" proxy's loss is mostly unbet value** (60% to 70% of it at the soft tables): it
  checks a hand that is well ahead about a third of the time. The tables' own AI bets them
  (`SURE_VALUE`).
- **Folding to any bet rates 650 to 670 at the Pub** and 440 to 490 elsewhere.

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
  though their ratings run from about 1240 to 1900.
- **The rating under-rates the tables' own AI against the proxies.** The "best" proxy rates
  1370 to 1680 and loses 21 big blinds per 100 at the Casino, whose regulars rate 1040 to
  1090; "competent" and "casual" lose as much. The Casino's bots are several hundred points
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
| The Garage's regulars | 740 to 800 | -50% (-55 to -44) |
| The Pub's | 780 to 810 | -36% (-42 to -30) |
| Proxy "beginner" | 780 to 970 | -28% (-34 to -22) |
| The Pool Hall's | 940 to 960 | -27% (-33 to -21) |
| Proxy "casual" | 990 to 1130 | -5% (-12 to 2) |
| The Casino's | 1040 to 1090 | 0 |
| The Riverboat's | 1210 to 1510 | +12% (4 to 19) |
| Proxy "competent" | 1150 to 1530 | +15% (8 to 23) |
| Proxy "best" | 1370 to 1690 | +20% (12 to 28) |
| Vegas's | 1710 to 1720 | +23% (15 to 30) |
| The Main Event's | 1870 to 1930 | +26% (18 to 33) |

- **In a sit-and-go the rating orders all eleven as their results do.** That includes the
  "best" proxy, which wins here and loses the cash game above.
- **The cash loss is a deep-stack leak the grader cannot see.** At 100 big blinds the "best"
  proxy folds to a 3-bet 0.5% of the time (the Casino's regulars 26%) and gives up its big
  blind to a steal 11% (31%). Each of those calls is right on its price and loses over the
  streets that follow, which pot odds do not price.
- **At the top the rating separates players more than this table's results do**: from the
  "best" proxy to the Main Event's regulars is some 300 points and 5 points of return, inside
  the interval. A table of the Casino's regulars is a poor yardstick for the top.

**Was the grader's read of opponents the gap? No** (`--read ranged`, an experiment in
`scripts/rating-calibrate.ts`, seed 1). A call or fold is priced against one selectivity
number per opponent; the ranged tables' AI reads each opponent as a weighted range. Pricing
with that read moves the ranged tables' regulars up (the Casino's 1090 to 1150, the
Riverboat's 1210 to 1330, Vegas's 1710 to 1840, the Main Event's 1870 to 2050, the High
Ring's 1460 to 1690) and leaves the Garage's, the Pub's and the proxies where they were.
Both reads put the eleven above in the same order, so it would cost a ranged estimate at
every decision, on the device and the room server, for no better order. Not shipped.

The proxies decide with the same equity estimate that grades them, so they agree with the
grader more than a person would; real players will sit lower than their proxy. A sound human
beginner will sit below the beginner proxy, roughly 600 to 900. The ladder's regulars rate
below what they win (above), because their difficulty is partly aggression, which this does
not grade; that is why the bands are not named after venues.

Earlier runs, for the record. 2026-11-04 (calls and folds only): "best" gave away 1.5% to
1.6%. 2026-11-05 (first moves graded off the charts, 400 hands, the AI before ranged reads):
regulars from 710 to 950 at the bottom three rungs up to 1300 to 1400 at the Riverboat, and
"best" 1670 to 2160, which the scale was drawn from. Those rows are not comparable with the
table above: value bets were not yet graded and the tables played the older AI.

**Bands** (`RATING_BANDS`): Novice (under 800; "Learning" until 2026-12-06, which was too long for the ladder), Steady (800), Solid (1200), Strong (1600),
Expert (2000), Master (2400). None reuses a Roll title from `config/ranks.ts`.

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
     or better or ace-king, 0.25 for limping a hand worth a raise. This is a stated
     simplification, not solver output.
   - **Not graded:** the small blind's deep first move (the chart opens from four seats),
     stacks between 15 and 25 big blinds (neither chart is for them), and clear folds:
     junk deep, or a hand that loses more than a big blind shoved. Counting thousands of free,
     obvious folds would let a player who never plays a hand rate well on them.
3. **Betting your good hands** (`flop-value`, `turn-value`, `river-value`; 2026-12-07,
   `src/lib/rating/value.ts`). When it is checked to you after the flop and your hand is
   well ahead of what they can hold (an equity of 75% or more, from the same estimate and
   ranges as a call), a bet costs nothing and counts, and a check costs a share of the pot:
   nothing at 75%, rising to 30% of the pot with a hand that cannot lose. A check with
   players still to act costs half that (they may bet for you); a check that ends the street
   cannot be a trap. Below 75% nothing is graded, check or bet. A stated simplification, like
   the opening chart's costs. The snapshot carries `checkedTo` for it; older records have none
   and are not graded.

   Why: a simulation on 2026-12-07 (2,000 to 2,500 hands a player, the same deals) seated a
   proxy that makes the best proxy's calls and folds but never bets. It rated 1450 to 1600
   and won 17 big blinds per 100 hands at the weakest ring table and lost 34 at the Casino's,
   less than the "casual" proxy, which rated 1100 to 1240. With this it rates about 980 to
   1170, level with what it wins. Every proxy that bets drops too, because the proxies check
   a hand that is well ahead a third of the time: "best" from about 1830-1970 to 1470-1670,
   "competent" by about 100, "casual" by about 70. The scale was not redrawn.
4. **Bluffs, and any bet with a hand that is not well ahead, are not rated.** Their value
   depends on how often opponents fold. Pip could measure that against its own bots, but then
   the rating would reward beating Pip's bots rather than good poker. The hand review grades
   them with every card face up (`lib/review/moveGrade.ts`), which is where they belong for now.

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
device's hands. They still go through the shape checks and the 60-point limit. The device asks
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
- **Max change**: once established, one submission moves the rating at most 60 points.
- **Flag**: after 200 decisions, a record that rates 2600 or better (about 0.1% of the
  stake, some 700 points past the Main Event's regulars, the best play measured) flags the row off the board until a
  person clears it. Rejections are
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
and cross-fade, so a swap never moves what is below. The big Roll has its title and peak under
it, the way the rating has its band and peak. The sparkline is short (10rem, last 30 points).

- No decisions yet: **Unrated**, "Rated after 50 more hands".
- Provisional: the number, a Provisional pill, "Rated after N more hands".
- Established: the number, "▲18 today", the band, the peak when it is above the number,
  and a sparkline of the rating by day.

The rating sheet opens from the band line under the big rating, or from the rating in the
quiet row when the Roll is big. A build without `NEXT_PUBLIC_RATING` has only the Roll.

## Where else it shows

Added 2026-12-05 (Will: "explain it and make it as clear as possible during onboarding, and
things to make people look at it and covet it. Like chess.com").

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
- **Leaderboard**: "Your Pip Rating" card with your place, band, points to the next band and
  the ladder; "How it's graded" opens the rating sheet.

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
