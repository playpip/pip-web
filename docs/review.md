# Session review & the report

The two coaching surfaces that read more than one hand. Both are counted for everybody.
The report comes with the membership. The review's summary is free for every game, and
going through a game move by move is free once a day (2026-12-21, below).

## What changed on 2026-12-21

Will, after reading the funnel (340 membership views, 6 presses of Join): a player without
the membership finished a game with no review button and nothing saying how they had played,
the review could mark a correct call as a Mistake, it never named the best move, and the
report was written in words only a poker player knows. Four changes, each described where it
lives below:

1. **The end of a game shows the count and the button, to everybody.** Good moves, mistakes
   and blunders, and *Game review* (`ReviewOffer.tsx`, on the single-player end card and a
   multiplayer room's alike). So do a cash table's "Out of chips" card and both leave
   dialogs, single-player and multiplayer (`LeaveReview.tsx`), since 2026-12-23.
   `tests/reviewOffers.test.ts` holds every one of them to it.
2. **One full review a day is free** (`lib/membership/freeReview`); the summary of every game
   is free. Members review every game.
3. **Your own moves are graded on what you could see, and the best move is named**
   (`lib/review/heroMove`). This replaces the hindsight chip on the player's own moves, a rule
   Will set on 2026-09-21 and withdrew on this date.
4. **The report is in plain words, leads with one thing to work on, and shows whether it is
   improving** (`lib/deepCoach`, `lib/report/focus`). The report's rule that it "never tells
   you to play more" was relaxed for the progress line.

## What changed on 2026-12-22

**Everybody's moves are graded on what they could see** (Will). Other players' moves had
stayed on hindsight, so "Mistake" meant two different things on one screen, and a sensible call
was marked down because you held better. See "Other players' moves, from their own seat".

## The coaching line, in one table

| | Reads | Who gets it | Where |
|---|---|---|---|
| **Second opinion** | one hand | everybody, free forever | the handover banner (`lib/coach.ts`) |
| **End-of-run card** | one run | everybody, free forever | the bust/win overlay (`lib/recap.ts`) |
| **Report teaser** | the report's top finding: its title and sample, nothing else | non-members, when the report has one | the same overlay (`lib/review/teaser.ts`) |
| **Review summary** | one session: the count of each rating, the hands to open | everybody | `/game/review` |
| **Game review** | one session, move by move, with the best move | members; everybody else one a day | `/game/review` |
| **Your report** | every hand you have played | members | `/game/report` (`lib/deepCoach.ts`) |

**The hand is free, the player is paid** (Will, 2026-07-30). That is the whole
split and it has not moved.

## One pass of arithmetic, three consumers

`finishHand` in `store/game.ts` scores each finished hand **once**:

```ts
const scored = scoreDecisions(record, { max: MAX_REVIEWED_DECISIONS })
set({ lastRead: handCoaching ? readFrom(scored, record) : null })   // free
appendReviewHand(record, scored)                                     // the session
profile.recordReviewHand(reviewed)                                   // the career
```

It is fifteen hundred Monte Carlo simulations per priced decision, so doing it
twice would be doing it twice. `lib/coach.ts` owns that arithmetic and **knows
nothing about entitlement** — see the note under "the import rule" below.

## Your moves are graded on what you could see

`lib/review/heroMove.ts`. One grade per move of the player's own, built when the hand finishes
(`appendReviewHand`, `reviewedHand` for rooms) and stored on the hand as `ReviewHand.moves`, so
the summary's count and the chip on each step are the same numbers. It is the Pip Rating's view
of the hand (docs/rating.md, "What counts"), a move at a time:

| Move | Graded by | Best move named |
|---|---|---|
| A call or a fold facing a bet | the pot's price against the chance to win (`lib/review/grade`) | the other one, when the price says so |
| The first move before the flop, folded round to you | the opening chart, or the shove chart on a short stack (`lib/rating/preflop`) | raise, fold or all in |
| Checked to you with a hand well ahead | `lib/rating/value` | bet |
| Any other bet or raise | ahead even if everybody calls (`scoreAggressive`, lib/coach) is Good | none: a bet that was behind if called needed folds, and the line says "No clear best move" |

**One set of five words everywhere**: Brilliant, Good, Standard, Mistake, Blunder. The summary
used to count calls and folds as Sharp / Good / Nothing in it / A touch off / Costly while the
felt used the five above. A call or fold's stored grade maps across (`sharp` is Brilliant,
`close` is Standard, `slip` is Mistake, `costly` is Blunder); a chart or missed-bet mistake
under half a big blind is Standard with the better move still named.

**Hindsight is an aside, and only where it disagrees.** "It lost this time, and it was still
right." "It worked out this time." A fold has its own two.

**There is no solver.** Bet sizes and bluffs get no best move. That is said on the screen.

A hand kept before 2026-12-21 has no `moves`; `heroMovesOf` gives it the calls, folds and first
moves, which need no simulation.

## Accuracy

A game's accuracy, 0 to 100, as on a chess site (Will, 2026-12-24). On the review's summary, on
each of your games in the list, and as an average on the stats page. `lib/review/accuracy.ts`
(`tests/accuracy.test.ts`), read off the stored grades above, so it cannot disagree with the
chips on the felt.

- **Everything given up costs**, by its share of the pot: a move scores `e^(-share / 0.05)`. A slip
  too small to be marked on the felt costs its little bit here. Giving nothing up is 100%.
- **Each move weighs the square root of its pot** in big blinds, so easy folds before the flop do
  not carry the number and one all in does not decide it.
- **An obvious call or fold counts for less**: a right one whose chance to win was far from the price
  says little, so its weight falls with the gap, to 0.15 at 26 points and more. A wrong one always
  counts in full.
- **A bet that needed folds is left out**: nobody can judge it. Under 5 judged moves there is no
  accuracy, and none is shown. Nor is a hand kept before 2026-12-21, which has no stored moves.

**The scale is from 2027-01-02** (Will: "every game is super high accuracy"). Before it only Mistakes
and Blunders cost and every right move counted the same; most moves are easy, so half of 1,364 kept
games were at 93 or over and one in ten at 100. On a sample of 154 of them, charging for slips and
discounting the obvious moved the middle game from 94 to about 80, left 6 games at 100 instead of 15,
and followed the player's Pip Rating more closely (correlation 0.67, from 0.51; the two share their
graders, so that is agreement and not proof).

`pnpm accuracy-sim` measures it: 300 hands a player, seed 1, and in brackets the lowest and
highest of its 30-hand games. One game swings a lot; it is a game's number, not a rating.

| Player | Friends' Garage | Downtown Casino | The Main Event |
|---|---:|---:|---:|
| Calls everything | 44 (34 to 51) | 34 (29 to 39) | 31 (24 to 43) |
| Folds to any bet | 42 (27 to 62) | 59 (25 to 79) | 66 (49 to 88) |
| Coin flip | 48 (40 to 66) | 44 (37 to 52) | 45 (31 to 62) |
| Proxy “beginner” | 78 (61 to 87) | 79 (63 to 93) | 79 (63 to 95) |
| Proxy “casual” | 79 (65 to 87) | 83 (70 to 93) | 89 (79 to 98) |
| Proxy “competent” | 81 (70 to 88) | 87 (76 to 96) | 90 (78 to 98) |
| Proxy “best” | 82 (68 to 94) | 90 (75 to 97) | 88 (79 to 95) |
| The table's own regulars | 71 (67 to 91) | 87 (76 to 95) | 90 (84 to 97) |

**Worked out twice.** The list cannot fetch every hand of thirty games, so the database keeps the
number on each game (`game_accuracy`, `20270102180000_accuracy_v2.sql`). Change one and change
the other, in a new migration that works the kept games out again, and apply it with the release:
in between, the list and the summary give a game two numbers.

## Other players' moves, from their own seat

`lib/review/seenMove.ts` (`tests/seenMove.test.ts`). The same graders, the same five words and
the same best move, for whoever acted.

- **The record keeps only your snapshot, so theirs is rebuilt.** `stateBefore` deals the hand
  again through the engine from the recorded stacks, cards and moves, and `heroDecision` takes
  the snapshot from their seat. It checks the chips after every move against the record; a hand
  that does not match is not graded. Nothing extra is stored, and hands kept since 2026-09-21
  work too.
- **Never hindsight as a fallback.** A move that cannot be graded this way gets no chip. That
  goes for your own as well: one with no stored grade used to fall back to `moveGrade`.
- **The line says "Doris could see about 78% to win"**, because the seat beside it shows a different
  number: the chance with every card face up.
- A bluff that worked is no longer Brilliant. It needed folds, so it is Standard, as yours is.
- Worked out for the step on screen, with `fastShowdown`, and cached per hand.
- In a multiplayer game, only a player whose cards were turned over has a view to grade.

## Your mistakes, played again

`lib/mistakes/` (`tests/mistakes.test.ts`), 2026-12-27. The review names the better move; this
asks for it. A hand is cut at your mistake and dealt again on the same table, with nothing on
the screen you could not see then.

- **From a game's summary**, *Play your mistakes again*: that game's, card for card. It is part of
  the review, so it spends today's free one like *Start review* does, and opens again all day.
- **As a drill**, *Your mistakes* at the top of the drills room (`/game/drills/your-mistakes`) and
  beside the course on `/game/learn`:
  every game's, ten at a sitting. The membership's, like the report. It is not a `DrillKind`: it
  has no generator, no ladder and no rating (`MISTAKES_DRILL` in `config/drills.ts`).
- **What goes in**: the costliest Mistake or Blunder of a hand, when it has a named better move.
  One hand is one spot. Solo and multiplayer games alike, kept for everybody, member or not.
- **What does not**: a fold before the flop that the pot's price calls a mistake. That price
  misses what a deep call loses later (docs/rating.md), so drilling it would teach calling too much.
- **When it comes back**: after 1, 3, 7, 14 and 30 days, a right answer moving it on each time and
  a miss starting it again. Right after the last, it is gone. *Not sure* and right keeps the same
  wait. Nothing is ever overdue, and the deck holds the 30 dearest.
- **The cards change** from the second time: every visible card moves up or down a rank or two and
  the suits swap (`variantOf`). It goes back through the review's own graders and is used only when
  the better move and the reason are still the same; otherwise only the suits change.
- **A miss is asked once more at the end** of the sitting, uncounted.
- **On this device** (`pip.mistakes`), not on the profile or the account.
- Events: `mistakes-started`, `mistakes-finished`.

## One free review a day

`lib/membership/freeReview.ts` (`tests/freeReview.test.ts`). The record is `profile.freeReview`,
`{ date, session }` (v38), merged on sync so a spent one stays spent.

- The summary is never gated. *Start review*, or a tap on a picked hand, spends today's.
- The session it was spent on reopens all day. Another session that day shows its summary and
  one card: "You’ve had today’s free review. Members review every game."
- It comes back at midnight UTC, the clock the Daily and the free member table run on.
- Somebody else's game, opened from their profile, is still a plain replay without the
  membership.
- Events: `free-review-started`, `review-limit-seen`, `review-limit-tapped`.

## One thing first: the report's focus

`lib/report/focus.ts` (`tests/reportFocus.test.ts`). The report leads with one finding. When a
finding becomes the focus, its two counts as they stood are kept on the profile
(`profile.focus`, v38). The card then shows the same rate counted only over the play since,
beside the rate before: "Since 21 Dec: 48%, from 71% before." Under `FOCUS_MIN_SAMPLE` (20) it
says how many more are needed. The focus stays until its finding leaves the report.

## You and a strong player

`lib/report/strongPlayer.ts` (`tests/strongPlayer.test.ts`), a card near the top of the report
(Will, 2026-12-23). Three numbers beside a strong player's, and one line on what to change for
each that is off: hands played (20% to 35%), hands raised before the flop (14% to 26%), and bets
and raises against calls (50% to 72%). The ranges hold what Pip's two hardest tables measure over
whole tournaments (27% to 30%, 18% to 21%, 67% to 68%) and the usual figures for a solid
six-handed player.

- **Raises before the flop** are counted from 2026-12-23 (`preRaiseHands` of `preHands`, v40), so
  that row says how many more hands it needs until it has 60.
- **The findings agree with it.** "You pick good hands" and "You bet your good hands" are now said
  only inside a strong player's range. "You fold too often when someone bets" starts at 75%, not
  62%: the hardest tables fold to 58% to 67%, the big blind included.

## What counts as a priced decision

A call or a fold the pot put a price on, judged against the equity the hero had
at the moment they acted, out of the `HeroDecision` snapshot the store took then.

- **Calling a short all-in before the flop is the shove chart's question.**
  Where the chart covers the spot (one all-in in front, fifteen big blinds or
  fewer at the smaller stack; `facingShoveSpot`), the equity is the hand's
  against the shover's solved range (`shoveCall` in `lib/drills/shoveRange`),
  and the chart's verdict has to agree with the price before anything is said:
  where it is close, or the two disagree, the free read is silent and the
  review marks the spot `close` (`unsettled` in `lib/coach.ts`). The bots call
  a shove off the same chart. Before this, jacks calling a twelve big blind
  shove with three players still to act, a call the chart makes every time,
  read as the wrong side of the price.
- **Bets and raises are never graded.** What makes them good is fold equity,
  which is a guess about an opponent rather than a number on the table. The
  screens say so out loud rather than letting a player infer their betting was
  fine because nothing was marked.
- **No card the player could not see.** Grading reads snapshots, never
  `record.reveals` beyond the hero's own hole cards. `tests/review.test.ts`
  targets it, as `tests/coach.test.ts` does for the free read.
- **Inside the noise floor is its own answer.** The free read goes silent there;
  the review marks the spot `close` and says the estimate cannot call it. A list
  claiming to be complete cannot go quiet.

## The screen: it is the game screen

**Not a diagram of the table — the table** (Will, 2026-09-21). `/game/review` is
full-bleed, with the same AppBar, the same seats on the same arc, the same
cards, the same `POT`, and the same hero cards and panel at the bottom. The
only thing in a different place is the row where Fold / Check / Raise sit while
a hand is live: the review puts the step arrows there.

That holds by construction rather than by care. `components/table/parts.tsx`
(`Seat`, `HeroCards`, `HeroPanel`, lifted out of `Table.tsx`) takes the engine's
own `Player` and `HandState` and nothing else — no store, no clock — so
`lib/review/handState.ts` rebuilds a real `HandState` for any step of a
recorded hand and the felt renders it. A second implementation of the table
would look right the day it shipped and be wrong by the end of the month.

Two props on those components exist only for the review, and both are additive:
`badge` (a seat's chance of taking it) and `defaultPage` / `oddsPrefix` (so the
hero's panel opens on the odds). Neither changes what a live table draws.

**Every hole card is face up, including the ones that folded and mucked.**
`HandRecord.hole` keeps every hand dealt — separate from `reveals`, which is
what the table actually turned over. A review shows everything, because the hand
is over and nothing anybody learns can be played. Same argument as "Watch it
out", and half of what a review teaches is what the hand you folded would have
made.

**Each seat carries its chance from right there, exact wherever exact is
affordable** (`showdownOdds`, lib/poker/equity). With every hole card known the
only unknown is the board: one runout on the river, forty-odd on the turn, a few
hundred on the flop, all dealt out. Preflop runs to millions, so it samples and
the figure wears `≈`.

**Every step is rated, in one place.** The line by the board leads with the
chip — *Brilliant · Good · Standard · Mistake · Blunder* — then what happened
and why, and on a mistake a pill names the best move. It names whoever made the move, so the chip needs no
second home: a copy on the seat and another above your own cards both said the
same thing twice. The seats keep their own badge for the one thing the line
does not carry, which is each player's chance of taking it from here.

**Every move gets a rating, `Standard` included**: a step that showed nothing
read as a step where the feature had failed. `Standard` wears a light green,
because it means nothing went wrong rather than nothing to say.

**Nothing is rebuilt.** Stacks, chips in front and the pot ride on each action
event, and the table as the cards landed rides on `record.start`, so step zero
is the felt after the blinds rather than a row of zeroes. A hand recorded before
those fields existed shows what it has (`tests/replay.test.ts`).

**The hand list and the session's numbers live in one sheet** (`HandPicker`),
opened from the controls or the AppBar. The felt is the screen; a scoreboard
over it is a second screen fighting the first. Its Mistakes filter, the dot on each row and the
highlight chips read the same verdicts as the count (`hasMistake`, `handVerdict` in
`lib/review/heroMove`), never the price alone. The count is of moves and the list is of hands,
so two mistakes in one hand are one row.

**A read too long for its two lines ends in "See more…"** (`ReadLine`, Will, 2026-12-23), which
opens all of it in a sheet. The box under the board never grows: that moved the whole table.

Keys: `←`/`→` step, `↑`/`↓` (or `j`/`k`) change hand, `Home`/`End` jump to the
ends of the hand, space steps forward.

## It opens on a summary

**A review opens on how the session went, not on hand 1** (Will, 2026-12-19). `ReviewSummary`
(rules in `lib/review/summary.ts`) shows the outcome, the hero's chips hand by hand with a dot
on each picked hand, the three numbers the hand list has (chips, calls right, big blinds given
up), a count of the calls and folds on each of the five grades, and the hands worth opening
first (`highlightsOf`). *Start review* goes to the felt at hand 1; a picked hand opens the felt
on that hand. Back from the felt returns to the summary.

**The numbers arrive** (Will, 2026-12-22: "it's supposed to be fun"). The badges pop in one after
another with their counts running up, and the chip line draws itself, each picked hand's dot
landing as the line passes it. The end-of-run card and the stand-up dialog share it
(`components/review/Tally.tsx`). It plays once, never on the way back from the felt, holds up no
button, and is off under reduced motion.

Nothing in it is new arithmetic: the chips are `tallySession`'s and the count is of the grades
stored with each hand (`heroMovesOf`), so it cannot disagree with the chips on the felt. Since
2026-12-21 it counts every move of yours that can be graded on what you could see, under the
five ratings the felt uses.

The plain replay (somebody else's game, opened without the membership) and a shared hand have
no summary.
Two events, at most once per tab: `review-summary-seen` and `review-started`.

## A shared hand is a public review of that hand

**The hand is free, the player is paid** — so one hand on the felt is free to
anybody the link reaches. "Share this hand" (the table's last-hand dialog, and
the review's AppBar) writes a **v2** `/hand` link (`lib/handLink.ts`): v1 plus
the seats and their avatars, every hole card, the button, the table as the cards
landed, the pot / stacks / chips in front after each move, and your graded
calls and folds, so the price note survives the trip. `/hand` renders it with
`ReviewTable shared`: the same screen, one hand, no hand list, back goes to `/`,
and a *Play free* invite where a member's share button sits. No membership
check — nothing about the viewer's session or profile is read or written.

A hand the review cannot grade (an old record with no chips on its moves, or a
non-two-card game) is written as a plain **v1** link and still plays as the
highlight reel. So are the report's evidence tokens, which ride in the synced
profile where a few kilobytes each would add up. Decoding takes both versions,
and a v2 link with any part of the table malformed is refused whole.

## Grading a move with the cards face up

Since 2026-12-22 **nobody's chip comes from this**. It decides only the aside, "It lost this
time, and it was still right." The rest of this section is how that arithmetic works. The blog's
bluff table (`config/bluffHands.ts`) reads it too.

| | Reads | Grades | Powers |
|---|---|---|---|
| `lib/coach.ts` → `lib/review/grade.ts` | only what you could see | your calls and folds | the free read, and the **report** |
| `lib/review/moveGrade.ts` | every card, face up | **every move, by everybody** | the **review's** aside |

**This grades bets, and the report never will.** What makes a bet good is
fold equity — a guess about an opponent — so a module that only knows what was
visible cannot touch one. This knows what everyone actually held and what
they actually did, so it can, and the arithmetic has no guess in it:

- **They folded.** The bet won a pot worth only `equity` of it to you, so it
  made `pot × (1 − equity)` — **worth more the worse the hand was**. That is why
  a bluff that works is genuinely good and this can prove it.
- **They called.** You are in a pot of `pot + 2B` having put in `B`, so against
  checking it back the bet made `B × (2 × equity − 1)`: profit above half,
  loss below. Betting into a better hand costs, and the number says how much.
- **A call or a fold** is `equity × (pot + toCall) − toCall`, positive or
  negative, exactly as the free read prices it — but with their cards face up
  instead of a range.
- **A check commits nothing**, so it is never a mistake. Whether a bet would
  have been better needs fold equity, and that is the one guess this refuses.

**Everybody is graded, not just you.** Watching where the table went wrong is
most of what makes a replay worth stepping through, and each player's price
comes off the same recorded `committed` maps.

| Verdict | When |
|---|---|
| **Brilliant** | worth ≥ `BRILLIANT_BB` while holding under `BRILLIANT_EQUITY` — the bluff that worked, the hero call that was right |
| **Good** | worth ≥ `FINE_BB` |
| **Fine** | inside `FINE_BB` either way, or a check |
| **Mistake** | cost more than `FINE_BB` |
| **Blunder** | cost `BLUNDER_BB` or more |

**It is hindsight, and it says so when hindsight and the price disagree.** A
call that was right on the price and lost is not a mistake; a call that was
wrong on the price and got there is not a read. Where the two part company the
line adds the price: *"To call, you needed a 29% chance to win. From the cards
you could see, you had about 35%, so calling was right. They had a better hand
this time."* A fold gets its own version: *"…so folding was right. Calling would
have won this time."* That sentence is the whole reason the review may be
results-oriented at all.

**Every line is written for a beginner** (Will, 2026-10-03). It names who
held the better hand, the chance to win as a plain percentage, and what the move
did in chips: *"Called by a better hand. Your chance to win was 22%. On average,
a raise here loses 68 chips."* No "22% of it", no shorthand that assumes the
reader already knows what equity is.

**Priced at one street.** No implied odds, no future betting — the same
simplification `lib/coach.ts` makes. A raise is read as a bet of what it added,
and a hand with no recorded pot or chips in front is not graded at all rather
than graded at zero.

## Exporting the hands

Hands leave Pip as a text file in the PokerStars hand-history format, which is
what trackers and analysers read (`lib/handHistory.ts`, pure).

- **Two buttons.** *Export hands* in the review's hand list writes the session
  on screen. *Export every hand* in Settings writes everything the device has
  kept (below), across sessions, as one file.
- **Every hand is kept, in IndexedDB** (`lib/handArchive.ts`, database
  `pip-hands`). `appendReviewHand` writes each finished hand there as well as to
  the session, cut down by `slimHand` to what the format has a line for: about a
  kilobyte a hand. No cap and no pruning; Settings shows the count and can clear
  it. The review still holds one session, and the next one replaces it; the
  archive holds all of them. Multiplayer rooms are not archived. Not in the
  backup, not synced.
- **On a phone it goes through the share sheet** (`saveTextFile` in
  `lib/handHistoryFile.ts`). A home-screen web app on an iPhone has no
  downloads; the sheet has "Save to Files". Elsewhere it is a download.
- **Exact or left out.** Each hand is checked before it is written: the chips
  that went in must equal the chips paid out. A hand that fails, a Mystery Card
  hand, one recorded before `HandRecord.payouts` existed, or one a reload
  interrupted (its opening stacks are only known at the deal) is skipped, and
  the screen says how many.
- **Play money, no currency.** A tournament is written as a freeroll with levels
  counted from the blinds; a cash table as a play-money ring game. No `$` appears.
- **Only what the table showed.** The hero's cards and hands turned over at a
  showdown. Folded opponents' cards, which the review itself can show, are not in
  the file or the archive: the format has no place for them.
- **What the record carries for it:** `payouts` (who was paid what) and `at` (when
  the hand finished), both recorded at the table rather than worked out later.

## Multiplayer games

Fast and slow multiplayer games have a session review too
(`lib/multiplayer/review.ts`), on the same screen: `/game/review?room=CODE`.

- **Only the cards you saw.** The room server never sends another seat's cards
  unless a showdown turned them over, and the review is built from those same
  views. So it shows your hand and the shown hands, nothing else. Where a live
  hand is unknown, the seats carry no odds (`everyLiveHandKnown` in
  `lib/review/handState.ts`). A move is rated when its player's own cards are
  known, from what they could see, as solo.
- **Kept on this device, as views arrive.** Each finished hand is dealt again
  (`rebuild` in `lib/multiplayer/catchUp.ts`) and written as an ordinary
  `HandRecord` with your seat renamed `hero`. A slow game's view carries its
  last few hands, so a game opened now and then still fills in; opening the
  review of a slow game you are in sits down at it to fetch them.
- **On the account too**: the room server writes every hand into each
  player's games (docs/games.md), so a slow game opened on another device, or
  not at all, is still all there.
- **One review per room on the device**, the last `MAX_ROOM_REVIEWS` rooms, in
  `localStorage` `pip.roomReviews`. Not added to the career report.
- **Where it is offered:** the end card and the leave dialog at the table (everybody, with the counts), a finished
  game's card in "Your games" (tap → *Session review*), a small button on a game
  in play, and *Game reviews* on the stats page. The page does the member check.

## Grades (the report's, on calls and folds only)

In **big blinds** — chips are meaningless across a 100-chip Garage and a
1,000,000-chip Main Event, and blinds climb inside a single tournament too.

| Grade | When |
|---|---|
| `sharp` | right, and the edge was thin (`< SHARP_EDGE`) |
| `sound` | right, comfortably |
| `close` | inside `EDGE_FLOOR` — unknowable, and said so |
| `slip` | wrong, under `COSTLY_BB` |
| `costly` | wrong by `COSTLY_BB` or more |

Chips appear beside a single decision, where they are what the player actually
pushed. **Anything summed anywhere is in big blinds** — and it is spelled out in
those words rather than as "bb", which is a sentence in a language the reader
may not speak (Will, 2026-09-21). The review's per-move lines are in chips for
the same reason: one hand is one blind level, so the two units cannot disagree
about which way a move went, and "it cost 16 chips" needs no glossary.

## Which tables are reviewed

`reviewableVenue()` in `config/venues.ts`: **every Hold'em table the Pip Rating prices
(`ratedVenue`), bar bounty tables, the Welcome Table and the hand-scoring quick games** (Will,
2026-12-20). That is the ladder, the Rail, the Daily and the freeroll, as before, plus the
Hold'em side tables, Deep Stack, the challenge tables and built tables.

Until that date it was a list of four ids, on the ruling that the review is for the game you
climb. The paid Hold'em tables were priced for the rating all along but never kept, and sitting
at one threw away the session just finished elsewhere.

Still out: Omaha, Short Deck, Hi-Lo and Draw, because the arithmetic is two-card equity and a
four-card game graded by it would be confidently wrong; Mystery Card, which hides a card from
the pricing; and bounty tables, where a call is also a shot at the bounty and the price does
not know it.

## Storage

| | Where | Lives for |
|---|---|---|
| The session | `localStorage` `pip.review` | one session — the next sit-down replaces it |
| Every game, on the account | `games` + `game_hands` (docs/games.md) | the newest 300 games |
| Multiplayer games | `localStorage` `pip.roomReviews` | one per room, the last few rooms |
| The career table | `profile.reviewStats` (v20) | forever, and it syncs |

**On the device, one session, not a library** (Will, 2026-09-20). Since
2026-11-27 the account keeps every game as well (docs/games.md, Will: "I want
to have like a game history"); this is what a guest has, and what the table's
own *Review the session* opens. No dates, nothing to fall
behind on — the call `lib/recap.ts` already made about runs. Capped at
`MAX_REVIEW_HANDS`; when it bites the screen says how many hands were dropped.

`reviewStats` keeps counters per street and per kind, plus up to three `/hand`
tokens per `EvidenceKey` — the worst hands a finding actually happened in, which
is what "See the hands" opens.

**Collected for everybody, shown to members.** The store never asks who is
paying (`tests/membershipSurfaces.test.ts` fails the build if it learns), so a
player who joins on a Tuesday gets a report with their history in it rather than
an instruction to go and play. It costs a few hundred bytes.

## The gate, and why the table never asks

`store/game.ts` is handed `member` at sit-down like it is handed the venue.
`Table.tsx` uses it to decide whether the end overlay and the leave dialog offer
**Review the session** — the same shape "Watch it out" already uses. Neither
links to `/membership` or imports `config/membership`. The one file in `components/table/`
that does is `RunRecap.tsx`, for the report teaser above, and it too is handed `member`
rather than asking (docs/membership.md).

`/game/review` and `/game/report` do the asking, with `useEntitlement()`. Without the
membership the report is a padlock, a plain line and one text link (and one free report at 120
hands); the review is its summary and one full review a day. Since 2026-12-21 the table offers
the review to everybody, and still never asks who is paying.

## The import rule, restated

docs/membership.md used to say `lib/coach.ts` and `lib/deepCoach.ts` must not
import each other. `deepCoach` now takes `PricedStreet` from `coach`, and
`lib/review/` takes `scoreDecisions` from it, because there is one set of four
streets and one piece of pricing arithmetic, and two spellings of either would be
worse.

**The property being protected is that `lib/coach.ts` never behaves differently
for a member.** It holds because there is nothing in that file to gate: no
entitlement import, no membership import, no branch. `tests/deepCoach.test.ts`
enforces exactly that — the free module may not import a paid one, and the paid
module may take a *type* from the free one and nothing else.

## Where to make changes

| Want to change… | Edit |
|---|---|
| Which tables are reviewed | `reviewableVenue` in `config/venues.ts` (+ `tests/review.test.ts`) |
| What counts as a mistake, in the report | `lib/review/grade.ts` |
| How a move is rated, in the review | `lib/review/heroMove.ts`, and `seenMove.ts` for other seats |
| A game's accuracy | `lib/review/accuracy.ts` and `game_accuracy` in the database (see [Accuracy](#accuracy)) |
| When the aside is shown | `lib/review/moveGrade.ts` (+ `tests/moveGrade.test.ts`) |
| Which mistakes come back, and when | `lib/mistakes/spot.ts`, `lib/mistakes/deck.ts` (+ `tests/mistakes.test.ts`) |
| Which hands get picked out | `lib/review/highlights.ts` |
| What the report says | `lib/deepCoach.ts` (+ `tests/deepCoach.test.ts`) |
| Where a healthy number sits | `BANDS` in `lib/deepCoach.ts` — the meters draw from it |
| The replay itself | `components/replay/` — the transport, shared with the `/hand` permalink |
| The table the hand is replayed on | `components/review/ReplayTable.tsx` + `lib/review/replay.ts` |
| How the odds are worked out | `showdownOdds` in `lib/poker/equity.ts` |
