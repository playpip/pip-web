# Roadmap

Where Pip is going, in the open. This is **direction, not a promise** — priorities shift,
and dates aren't listed on purpose. If something here matters to you,
[open an issue](https://github.com/playpip/pip-web/issues) or a discussion and help shape it.

## Shipped

- Single-player Texas Hold'em against a cast of AI regulars
- The ten-venue ladder, plus side tables (turbo, deep, heads-up, bounty) with the membership
- The Daily Deal — one free date-seeded tournament a day, identical for everyone
- A streak for days played, with a reward to claim each day and items the streak unlocks,
  the Regulars' Table among them
- Hand permalinks — share any hand as a URL that replays step by step
- The Chip Shop — earned cosmetics (style, never edge) + collectible award chips
- The Kitchen Table freeroll — win your way back when you're broke
- Ambient help — live equity, hand strength, opponent reads, last-hand review
- Sound, desktop + mobile, installable PWA, and an iPhone app on the App Store
- One dark look, with the felt behind every screen; every screen holds at 200% text
- Keyboard shortcuts at the table
- Local-first: your profile lives in your browser (versioned, exportable), with an
  optional account if you want it on more than one device
- Written guides at `/learn`, with every figure on them computed rather than typed
- A free poker odds calculator that prints the margin of error next to the answer
- Drills: short spots with a right answer, graded by the engine, never metered
- A card at the end of a tournament that reads the run you just played, and stores nothing
- **Pot-Limit Omaha** — four cards, use exactly two, pot-limit betting. Same engine
- **Short Deck, Omaha Hi-Lo, Five-Card Draw and blackjack** — the other games at the side tables
- **Lessons with Webb** — five levels of interactive lessons on the real felt, each with a
  practice pack; Level 1 free
- **Play Bots** — forty opponents from beginner to advanced, each showing the rating they play
  at. Pick one or fill a table, for chips or for nothing; members also set the stacks, the
  blinds and the bounties
- **Deep Stack** — three times the chips and a slow clock, at five prices, with three
  regulars you only meet there
- **Bigger tables** — six, seven or eight seats from The Riverboat up, and a choice of how
  many sit down at a cash table
- **Multiplayer** — open a room of up to eight, send your friends the code, and play at a
  real table with your camera in your seat and your mic on. Friends join free with an
  account. Or open your table to anyone, and players sit down from the open tables list.
  Or make it a slow game, with an hour to a day for each move. The host can seat regulars
  from the cast, tagged as AI, in any empty chair. A free account hosts one room a week of
  up to four seats, without camera or voice
- **Friends and profiles** — add friends, challenge them to a table, and a public profile
  for every account, with the games you have played on it
- **The Pip Rating** — a public rating of how close your decisions are to the best play,
  with a leaderboard. It moves hand by hand at the table, and multiplayer hands count
- **Game review** — a game played back move by move, single player or multiplayer, with
  each of your moves rated on the cards you could see and the best move named on a mistake
- **Your mistakes, played again** — the hands you got wrong come back stopped at your
  move, with other cards each time, until you get them right
- **A report on your own play** — leaks and strengths drawn from every hand you have
  played, each one showing the sample it came from
- **Watching a tournament out after you bust**, with every hand face up
- **Quick games** — short rounds with a score, at the top of the side tables: Poker
  Solitaire, Ten Hands and Mystery Card (Hold'em where one of your two cards stays face
  down, to you too, until the river), with the membership. Poker Solitaire also has a
  Puzzle and a Daily puzzle, every one solvable
- **Play in person** — real cards and real people, with a phone in the middle of the table
  that keeps the chips, says whose turn it is and what the bets are, and splits the side pots
- **Reminders you switch on** — an opt-in email, and push when somebody passes you on the
  leaderboard, your streak is about to end, or a table opens
- **A weekly changelog** on the blog, back to the first version
- **Every painting drawn by code** — the venue and menu art comes from one generator in
  one style (`pnpm art`), so the set stays consistent as rooms are added

## Considering next

Roughly in order of interest, honestly uncertain:

- **A reason to come back** — this was the honest weak spot, and most of the first answer
  has landed: a free Daily, a streak with daily rewards, the Pip Rating, friends, and
  opt-in email and push. What is not known yet is how much of it works. Measuring that
  comes before building more of it.
- **People to play against** — open tables replaced quick match because the queue was
  never full enough at once. A table that fills quickly, at more hours of the day, is the
  thing multiplayer still lacks.
- **More table life** — more table-talk and deeper career reads. The regulars have distinct
  styles, habits and a nightly form now; the talk is still thinner than it should be.
- **Depth in the AI** — the harder tables read weighted ranges and re-raises, remember how
  you play and open by position, and Omaha's opponents read genuine Omaha ranges. A strong
  player will still out-read it. Tougher and more varied over time.
- **Learning** — Lessons with Webb is five levels deep and the drills keep a rating. Next
  is tying the report, the rating and the lessons together, so what you are told to work
  on leads straight to the thing that teaches it.

## How Pip pays for itself

Worth saying plainly, because a free product that never explains this is usually about to
surprise you.

**Pip is free to play and a large part of the game is open to everybody.** Not a trial, not
a demo, and — the part that actually matters — **the core game is free forever and never
metered.** Free, permanently: the whole ten-venue ladder, the Rail's cash
games, the challenge tables, the Daily Deal, the Chip Shop economy, the Kitchen Table
freeroll, the read on every hand as you finish it, the card at the end of a run, two drill
kinds played as often as you like, Level 1 of Lessons with Webb (a whole lesson in it), every written guide, the odds calculator, and moving your
profile between devices. You can play Pip for years and never see a price.

**There is also a membership, and it is a real fence.** It does not unlock the game above —
it adds rooms and tools beside it. We would rather say "fence" than pretend otherwise.

**Built and sitting behind the check today**: every side table and the games that are
not Hold'em (Pot-Limit Omaha, Short Deck, Omaha Hi-Lo, Five-Card Draw, blackjack); the drills called
"Which five play?", "Count your outs", "Pot odds" and "Who gets there?" plus the play-it-out
mode; playing the mistakes from your own games again; the practice packs "Calling the river", "Open or fold", "Facing a raise", "Bet or check", "When to check" and "Shove or
fold"; the interactive lessons with
Webb from Level 2 up; Deep Stack at five prices, with three regulars of its own; most of
the forty opponents at Play Bots (six are free, some at every level) and its table settings;
a report that reads your play across every hand you have ever played; watching a
tournament out after you bust; the game review past one a day (one full review a day
and the summary of every game are free); the breakdown of your Pip Rating (the
number and the leaderboard are free); building your avatar feature by feature; the members'
shelf in the Chip Shop; double daily rewards; the quick
games (Poker Solitaire, Ten Hands and Mystery Card), with one free round of each a day for everybody; and
multiplayer — opening a room for your friends or to anyone, as often as you like, with
camera and voice and up to eight seats. Joining a room needs only a free account, and any
account can host one room a week of up to four seats.

**One member game a day is free without joining** (2026-10-07): any one poker table on the
side tables shelf, Omaha and Short Deck included. Lessons are not in it.
It comes back at midnight UTC. It is a whole game, never part of one, and it is the same
table a member gets. A non-member whose report has something to say also sees its
top finding on the card at the end of a run, with a link to the rest.

The drills that shipped free stay free and unmetered, which is the paragraph above applied
to the thing most likely to test it. Two of the twelve are free, and the free pair is the pair
a beginner starts on: naming the hand you are holding, and reading two finished hands
against each other. The full list, including which parts are real, is at
[/membership](https://playpip.io/membership) — that page is generated from the same data
this paragraph is written from, and a test stops it advertising anything unbuilt.

**Nothing you buy raises your rank.** Your rank is your Pip Rating's band, which measures how
well you decide ([docs/rating.md](docs/rating.md)). Until 23 December 2026 it came from the
highest Roll you had ever reached, so a member with more tables to win at could reach a rank
sooner, and this section explained why we did not think that was pay-to-win. Now there is
nothing to explain. Winning at a member room still pays onto your Roll, the Roll has no
leaderboard, and if somebody wants to farm chips all evening, that is their evening. **The promise that holds absolutely, in every case, is that nothing you can buy
changes a hand** — not the cards, the odds, what you are shown, or a rebuy.

**We made that argument again when multiplayer shipped** (2026-10-11), because now there is
somebody to play against. Nobody at a table can see anybody else's Roll, everyone sits
with the same stack and the same clock, and the membership changes nothing once the cards are
dealt.

**All of it is built, and the till is open.** The membership check is live and everything
listed above sits behind it. `/membership` tells you the price, and checkout, billing and
cancelling run through Stripe, by the month, by the year, or once for life. We built the thing before we built the till, on purpose,
because a half-built product with a working payment button is how people get taken — so
nothing went on sale until everything above was real.

**One line moved, and you should hear it from us.** This section used to say every side
table was free permanently. On 2026-09-20 the side tables moved behind the membership —
before the till existed, so before anybody could have paid for or relied on the promise.
The promise was narrowed to the core game rather than quietly edited; the full account is
in [docs/membership.md](docs/membership.md), including why it does not happen again.

If any of this ever stops being true, this section is where you'd catch us. It has stopped
being true four times: the first version said the membership wasn't built; the correction
said one drill was behind it when it was already two; it described the membership as mostly
unbuilt on the day most of it shipped; and it still called the side tables free after they
moved and said there was no way to pay after there was one. The fifth (2026-12-04) was
staleness rather than a broken promise: it still sold quick match after open tables
replaced it, named four member rooms that had become Deep Stack, and left out what had
been added since.

One near-miss worth recording, because a correction log that only lists the times we were
wrong is not much of a log. When member rooms were ruled ranked, this section briefly
retired "pay-to-win" as no longer strictly true and reworded the landing page with it. That
was over-cautious and it was put back: the phrase means an advantage over another player,
and there is not one here to have. The reasoning is in `docs/brand.md`.

## Not planned

- **Pay-to-win — ever.** Nothing you can pay for touches the cards, the odds, the
  information on your screen, or how a hand plays out. No bought chips, no rebuys, no
  insurance, no stat boosts. Chip Shop cosmetics stay earned with chips you won, and award
  chips are earned-only forever. The membership sells access to more of the game, never an
  advantage inside a hand of it.
- **Real-money gambling.** Play money only, forever. Chips are not a currency.
- **Accounts you're forced into, ads, or tracking that identifies you.** Not happening.
  The account is optional, and Pip works fully without one.

Multiplayer is here, and the server that deals it runs the same open engine. Whatever lands
next, the open codebase is what keeps the anti-scam promise honest.
