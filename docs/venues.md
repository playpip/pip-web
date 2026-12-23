# Venues

The venue ladder is the progression spine of Pip: 10 **sit-and-go tournaments** from a
100-buy-in garage up to the 1,000,000 Main Event, each with tougher AI. Defined in
`src/config/venues.ts`.

Several arrays live there, and `ALL_VENUES` is the union every route and lookup reads:
`VENUES` (the ladder), `SIDE_TABLES`, `RING_TABLES` (the Rail), `CHALLENGE_TABLES`,
**`DEEP_STACK_TABLES`** and **`BIG_POT`** (the membership's), plus the Kitchen Table, the
Daily, and the custom-table route placeholder.

## The ladder

| # | id | Name | Buy-in | Blinds | Prize | AI feel |
|---|----|------|-------:|-------:|------:|---------|
| 1 | `garage` | Friends' Garage | 100 | 1/2 | 300 | loosest, forgiving |
| 2 | `pub` | The Pub | 300 | 3/6 | 1,500 | Friday-night amateurs |
| 3 | `poolhall` | The Pool Hall | 750 | 5/10 | 3,750 | hustlers, semi-loose |
| 4 | `cardroom` | The Card Room | 2,000 | 15/30 | 12,000 | tight, positional |
| 5 | `casino` | Downtown Casino | 5,000 | 25/50 | 30,000 | aggressive, bluff-aware |
| 6 | `riverboat` | The Riverboat | 15,000 | 75/150 | 90,000 | float & barrel |
| 7 | `penthouse` | The Penthouse | 40,000 | 200/400 | 240,000 | patient killers |
| 8 | `montecarlo` | Monte Carlo | 100,000 | 500/1000 | 600,000 | balanced pros |
| 9 | `vegas` | Vegas Championship | 300,000 | 1500/3000 | 1,800,000 | elite |
| 10 | `mainevent` | The Main Event | 1,000,000 | 5000/10000 | 6,000,000 | near-optimal |

The **buy-in is your starting stack** (everyone sits equal); it's deducted from your Roll
and a venue is playable when `roll >= buyIn`. Prizes are winner-take-all (≈ buy-in × seats).

### The Invitational

`THE_INVITATIONAL`, past the ladder (Will, 2026-12-23): 10,000,000 to sit, 60,000,000 to win,
six seats, blinds 50,000/100,000 rising every 9 hands. Only for a player who has **won the Main
Event** (`requiresWin`, refused as `not-invited` in `lib/sitDown.ts` before the money is asked
about). It sits at the end of the ladder page, locked, for everybody, and Home's Next up offers
it once every rung is won.

**It is not rung 11, and must not become one.** The daily reward pays in buy-ins at the lowest
rung not yet won and holds at the top rung after that (`yourTable`), so a 10M rung would give
everyone who had cleared the ladder 10M or more free chips a day. Multiplayer stakes and Play
Bots read their prices off `VENUES` too. `tests/invitational.test.ts` holds it off the ladder.

The regulars play the Main Event's own profile, because skill 1 is the top of the scale. What
changes is the money and the slower blinds.

### Bigger tables at the top

From The Riverboat (rung 6) up, the dialog offers **6, 7 or 8 seats** (`LADDER_SEATS`,
`seatChoices` in `config/venues.ts`), starting on the rung's own six. The size rides the
same `?seats=` route and snapshot resume as the Rail's picker (`playPath`, `withSeats`; see
[game-flow.md](./game-flow.md)).

- **The prize follows the count, one buy-in per chair** (`withSeats` sets
  `prize = buyIn × seats`, which is what every one of these rungs already is at six). The
  winner nets one buy-in per player beaten at any size, so beating the rung's field is worth
  the same per opponent, and a fuller table is a longer, higher-variance run for a bigger
  prize rather than a cheaper one.
- **Only upwards.** Fewer than six would be a smaller field for a prize priced on a bigger
  one; scaling it down instead would make a rung's win worth less than it says on the card.
  So the rung's own number is the floor.
- **One record per rung.** `venueRecords` (entries, wins, best finish, fastest win) and the
  `venue-<id>` award are not split by size: every size on offer is the rung's field or more
  of it, so a record set at eight is never an easier one. A fuller table only makes a win
  slower and a best finish no better; the run recap names the size (`of 8`).
- **Below rung 6 nothing changes.** The lower rungs are where the game is learnt, at the
  sizes they were built at; the Daily, the side tables, challenges and rooms are untouched.
- At eight, from The Penthouse up, the high band's six regulars are one fewer than the table
  has opponents, so `draftCast` tops it up from the rest of the cast — at the rung's own AI
  profile, as on the Rail. The Riverboat's band has ten, so it never needs to.

## Side tables (formats)

Off the ladder, **`SIDE_TABLES`** offers the same game under different pressure —
all pure venue config, no engine changes:

| id | Name | Format | Buy-in | Twist |
|----|------|--------|-------:|-------|
| `redeye` | The Red-Eye | Turbo | 500 | `handsPerLevel: 3` — blinds up every 3 hands |
| `study` | The Study | Deep | 1,000 | `startingStack: 2000` + `handsPerLevel: 9` |
| `duel` | The Duel | Heads-up | 750 | `seats: 2`, winner-take-all |
| `docks` | The Docks | Bounty | 2,000 | `bounty: 500` paid instantly per knockout |
| `allnighter` | The All-Nighter | Hyper | 1,500 | shallow `startingStack: 900` + `handsPerLevel: 2` |
| `chopshop` | The Chop Shop | Bounty | 5,000 | `bounty: 1500` + `handsPerLevel: 3` — turbo bounty |
| `vault` | The Vault | Heads-up | 25,000 | `seats: 2`, sharp AI (skill 0.78) — the side-table boss |

**A `startingStack` that isn't the buy-in is an exchange rate.** The Study sells a 2,000
stack for 1,000, the All-Nighter a 900 stack for 1,500, so those chips are not Roll chips
and leaving converts them back (`cashOutValue`). Paying a stack back at face value printed
1,000 chips for sitting down and standing up at one table and ate 600 at the other, whether
or not a hand was played (technology#89). Any new venue that overrides `startingStack`
inherits the conversion; `tests/cashOut.test.ts` holds every venue to it.

The `format` field is a display tag (`FORMAT_LABELS`); mechanics come from the
overrides (`handsPerLevel`, `startingStack`, `seats`, `bounty`). Bounties are paid
the moment you take every chip in a hand that busts an opponent (the same seam as
The Bouncer chip) and show on the handover banner. Side-table prizes are budgeted
like the ladder (≈ buy-in × seats, minus the bounty pool on bounty tables).

**The page (`/game/side`) shows families, not venues** (`SIDE_SHELF` in `config/venues.ts`).
Each card leads with `game`, the game's real name (Omaha, Five-Card Draw), with the house
`name` (The Big Pot) small above it where it is a different word (`houseName`), then `short`,
one plain line on what is different, the cheapest buy-in, and one pill that is both the state
and the action: Play, Play free (today's free member table), Members, or Need N
(`ShelfCard.tsx`). A non-member with today's free table unspent gets one card at the top with
a button to the first game their Roll covers. Phone shows the cards as rows, wider screens as a
grid, so a new family or quick mode is one more entry in `SIDE_SHELF`.

## What the membership adds

Two cards on the side tables, not a category of their own. This started as five member
rooms with their own lobby tile and browser page, and that made the home screen six 16:10
tiles wide — which shrank every table on the row, the opposite of what that row is for
(Will, 2026-09-19). The rooms were mostly variations on stack depth, so they collapsed into
one card that asks how deep you want to play for. **The lobby does not grow a tile per
feature.**

Both are ordinary tables in every way that touches a hand: same engine, same shuffle, same
AI policy, `prize = buyIn × seats` exactly as on the ladder. A win pays onto the **Roll** like any other, and that
is not pay-to-win — see [membership.md](./membership.md).

### Deep Stack

`DEEP_STACK_TABLES` — **five registered venues wearing one card.** The side-tables page
shows `DEEP_STACK_DEFAULT` (2,000) and the Deep family's page (`/game/side/deep`, `TableScreen`) lists every
stake as an option.

| id | Buy-in | Stack | Blinds | Opposition |
|----|-------:|------:|-------:|------------|
| `deepstack-750` | 750 | 2,250 | 5/10 | The Pool Hall's |
| `deepstack-2000` | 2,000 | 6,000 | 15/30 | The Card Room's |
| `deepstack-5000` | 5,000 | 15,000 | 25/50 | Downtown Casino's |
| `deepstack-15000` | 15,000 | 45,000 | 75/150 | The Riverboat's |
| `deepstack-40000` | 40,000 | 120,000 | 200/400 | The Penthouse's |

Six seats, three times the buy-in in chips, and a twelve-hand level at every stake: deep is
the point, so it is the thing that does not vary.

**Why five venues rather than one with a dynamic buy-in.** Every route is generated at build
time under the static export, nothing new has to persist, `venueById` resolves a deep link
on its own, and `tests/ai.test.ts` bands each profile the day it lands. A dynamic buy-in
would have bought a persisted field, a migration and a resolution step in `PlayClient` to
save four declarative config entries.

**The stake picks the opposition**, taken whole from the ladder rung at the same price —
the same rule a built table follows. There is no difficulty setting, and the dialog says so.

### The Big Pot

`BIG_POT` — 5,000 buy-in, 10,000 stack, six seats, and the only table in the app that deals
a different game: **`variant: 'omaha'`**. Deep on purpose, because Omaha is a drawing game
and short stacks turn it into a coin flip. See
[poker-engine.md → Variants](./poker-engine.md#variants) for the rules and for the known
approximation in its opponents' personalities.

### The regulars

Bev, Dez and Winnie are pinned to these tables, so `rosterFor` returns them instead of the
band's and `draftCast` tops up from the wider cast. Being pinned is also what keeps them out
of the challenge pool, so no free player's scalp shelf grows because they exist — see
[cast.md](./cast.md).

## The Rail (cash / ring tables)

Also off the ladder, **`RING_TABLES`** is a short ladder of **cash games** — the fast,
low-commitment mode. Unlike a sit-and-go they never end and have no prize: you sit down
with a stack (a slice of your Roll), play any number of hands, and **stand up with whatever's
in front of you** — no clock, no forfeit. Opponents rebuy so the table stays full; bust and
you can rebuy or walk. All pure venue config (`cash: true` + `escalation: false`), no engine
changes.

| id | Name | Blinds | Sit-down (100bb) | AI skill | Feel |
|----|------|-------:|------:|:--:|------|
| `ring-micro` | Micro Ring | 1/2 | 200 | 0.24 | loose-passive: calls too much, rarely bluffs |
| `ring-small` | Small Ring | 3/6 | 600 | 0.36 | loose, with a bit more bite |
| `ring-low` | Low Ring | 10/20 | 2,000 | 0.49 | Friday-night regulars |
| `ring-club` | Club Ring | 30/60 | 6,000 | 0.61 | thinking players, still exploitable |
| `ring-mid` | Mid Ring | 100/200 | 20,000 | 0.74 | solid, bluff-aware |
| `ring-big` | Big Ring | 300/600 | 60,000 | 0.82 | sharp, patient, hard to bluff |
| `ring-high` | High Ring | 1,000/2,000 | 200,000 | 0.89 | sharks |
| `ring-million` | Million Ring | 5,000/10,000 | 1,000,000 | 0.95 | for big Rolls |
| `ring-gold` | Gold Ring | 25,000/50,000 | 5,000,000 | 0.97 | the biggest cash game |

Every step up to High is ~3x, and the two above it (2026-12-23) are 5x. The canon four (Micro / Low / Mid / High) each sat 10x apart, which left a
player who had ground a Micro roll up to 800 with nowhere honest to sit. Small, Club and Big
fill the geometric midpoints and interpolate their AI profiles from their neighbours.

**The "Feel" column describes how these bots play, not how well you will do against them.**
Style is guarded: `tests/ai.test.ts` bands every table in `ALL_VENUES` on VPIP and PFR, ring
rooms included, so "loose-passive" fails the build if the profile drifts. **Beatability is
not, and has never been simulated for any room on the Rail.** `scripts/sim.ts` plays every
venue as a freezeout and reads EV off `prize`, and a cash table has no elimination and a
`prize` of 0, so both of its outcome columns are meaningless here; it now blanks them and
says so (technology#81). Until a cash measurement exists, no row above should be given a verb
about the player.

**Each ladder and Rail table's page shows what its regulars rate** on the Pip Rating
("Rated about 1,750"), from `lib/rating/tables.ts`; see [rating.md](./rating.md).

**Difficulty is the stake.** There's no difficulty toggle: the AI sharpens as the stakes
rise (`skill` 0.24 → 0.89), and rooms unlock by affordability (`roll >= buyIn`), so a player
of any level self-sorts into an honest game just by picking a stake they can afford. Every
room is 100 big blinds deep and blinds never escalate. Cash tables aren't tournaments — they
don't record venue results or count as entries, and there are no cash-table souvenirs.

Reached from the main menu via the **The Rail** card, which opens its own page
(`/game/rail` → `RailBrowser`) — framed as a place you sit rather than an event you enter.
See [game-flow.md](./game-flow.md) for the cash-mode orchestration.

Off the ladder also sits **The Kitchen Table** (`kitchen`) — a **freeroll** that opens only
while you can't afford the Garage (`freerollOpen(roll)`): no buy-in, **heads-up** vs the
softest AI, a nominal 100 stack (`startingStack`), **no blind escalation**
(`escalation: false`), and a 150 prize so the winner buys back into the ladder. It's
deliberately a speed bump, not a wall — a decent player wins it more often than not.
There is no free top-up, and the table stack is the house's — **leaving a freeroll
cashes out nothing**; only the winner's prize pays.

See [game-flow.md](./game-flow.md) for the economy and blind escalation.

## Challenge tables

**`CHALLENGE_TABLES`** is where a cast member's standing challenge gets played out:
one heads-up table per band, `seats: 2`, paying **~2.5x** where a ladder duel pays 2x.

| id | Buy-in | Blinds | Prize | AI skill |
|----|-------:|-------:|------:|:--:|
| `challenge-low` | 500 | 5/10 | 1,250 | 0.40 |
| `challenge-mid` | 8,000 | 60/120 | 20,000 | 0.62 |
| `challenge-high` | 50,000 | 350/700 | 125,000 | 0.80 |

Buy-ins deliberately sit **between** the ladder rungs. On a rung, a table paying 2.5x
would leave that rung with nothing to offer. Putting `challenge-low` at 750 would
retire The Duel.

**The character is not in the venue config.** `lib/challenge.ts` derives who is waiting
from two persisted fields (`challengeWins`, `challengesPlayed`, `PERSIST_VERSION` 12)
and nothing stores the current challenger, so two devices compute the same one with no
coordination and there is no pending-challenge object for sync to reconcile. The band
comes from the highest ladder venue you have actually **won**, stepped down if your Roll
can't cover the buy-in.

**Home has a Play Bots card in its place** (2026-12-23): the challenger waits at the top of
`/game/bots`, and leads Home when `nextUp` picks it.

**The way in is the card, not the URL.** These tables are in `ALL_VENUES`, so they
resolve and they prerender, because the card's link would 404 under static export
otherwise. Reaching one any other way is turned around: `PlayClient` sends you back to
`/game` unless the table matches the challenge you actually have standing. Without that
guard, `/play/challenge-high` is a repeatable 2.5x heads-up game two bands above your
play, found by anyone who guesses a URL once.

`sitDown` fills the one opposite chair from `challengerFor(venue, profile)` rather than
from `draftCast`, so a reload, a deep link and the card all seat the same face. The
result is recorded by `recordChallenge` at both terminal branches of `finishHand`:
**any completed challenge rotates the challenger, only a win records the scalp.**
Standing up mid-tournament is not a completed challenge, so the same face is still
waiting, the same way an abandoned ladder run leaves that rung unbeaten.

## The `Venue` shape

```ts
interface Venue {
  id: string            // stable; used for routes and image mapping
  name: string
  tagline: string
  buyIn: number         // entry cost (from Roll) AND your starting stack
  smallBlind, bigBlind: number
  seats: number         // total incl. the human
  prize: number         // winner-take-all, added to Roll on a win
  ai: AiProfile         // { tightness, aggression, bluff, iterations, skill? }
  accent: string        // hex; the tier chip colour
  membersOnly?: boolean // comes with the membership; absent means free forever
  variant?: Variant     // 'omaha' deals four and plays pot-limit; absent means Hold'em
  guests?: string[]     // named characters who sit here and bring their own rung (built tables only)
}
```

**`guests` is the one thing that can move a seat off this venue's `ai`,** and it can only
move it *up*. A character named here is seated before the draw and plays their home rung's
profile whenever that is harder than this table's (`profileFor`, `homeRungFor` — both in
`config/cast.ts`). `botsVenue` sets it too, with `seatAi`, so there each bot plays their own game (docs/cast.md).
Otherwise only `customVenue` sets it: a built table's price still buys its own
opposition, and inviting the Penthouse's regulars to a 100-chip table makes a harder game
for the same prize rather than a cheaper one. See [membership.md](./membership.md) and
`tests/customTable.test.ts`, which fails the build if a guest ever softens a table.

**`membersOnly` absent is not a default anyone may change later.** Rule 1 is that we never
charge for something that shipped free, so a venue registered without the flag has given
itself away. A new paid table must carry it in the same commit that registers it, and
`tests/sitDown.test.ts` pins the exact set of paid venue ids so that neither adding nor
removing one can land quietly.

`AiProfile` scales up the ladder on two axes. **Personality** — higher
`tightness`/`aggression`/`bluff` and more equity `iterations` (sharper reads) at
higher venues. **Soundness** — `skill` climbs from 0.28 at the Garage (players who
just learned: misread hands, fold under pressure) through 0.95 at Vegas to 1.0 at
the Main Event (plays its best game, no manufactured mistakes). The Kitchen Table
freeroll sits below the ladder at 0.3. **Reads** — a table whose `skill` reaches
`RANGED_AI_FROM_SKILL` (`config/aiGates.ts`) reads its opponents as weighted ranges
and re-raises by percentile ranges (`lib/poker/ai/tableAi.ts`); softer tables, and the
Daily at every tier, play the AI with no switches. A new venue gets one or the other by
its `skill` alone. See `docs/poker-engine.md`.

## Adding / editing a venue

1. Add an entry to the right array in `config/venues.ts` — `VENUES` for a ladder rung
   (keep it ordered low→high), `SIDE_TABLES` / `RING_TABLES` otherwise.
   Pick a unique `id`; set `buyIn` (~50–100× the big blind reads well) and a `prize`
   (`buyIn × seats`, minus `bounty × (seats − 1)` on a bounty table).
2. Give it an `accent` and an `AiProfile` that fits its position on the ladder.
3. **If it is paid, set `membersOnly: true` in the same commit**, and add its id to the
   pinned list in `tests/sitDown.test.ts`. If it is free, do neither.
4. Add art (below). Until an image exists it falls back to a geometric SVG scene.
5. No other code changes needed — the menu, routing, unlock logic, and economy
   are all data-driven from `ALL_VENUES`.

**`tests/ai.test.ts` will measure it the moment it lands in `ALL_VENUES`** — every table is
held to a VPIP/PFR band, and a profile that plays like a calling station fails the build
without anybody editing a test. It costs about a second a table.

> Changing an existing `id` orphans its image mapping — prefer adding over renaming.

## Venue art

Every painting is **drawn by code**, in one house style, by the art generator in
`scripts/art/`. Nothing is AI-generated or hand-exported, so the set cannot drift: the same
code paints the same pixels.

```bash
pnpm art                     # paint everything into public/venues and public/menu
pnpm art garage pub          # paint only these
pnpm art --out /tmp/x --sheet  # paint somewhere else, with a contact sheet, to look first
```

- **`scripts/art/kit.ts` is the style.** A 1000×1000 scene on near-black (`#0A0A0A`), one
  palette derived from the venue's one accent (five tones sinking into the dark, two rising
  to paper), one warm light source cutting a cone through the room, flat shapes in two or
  three tones, a vignette and film grain. It also holds the shared props: pendant lamps,
  chip stacks, cards, tables, chairs, windows, skylines. Change the look here and re-run;
  every painting moves together.
- **`scripts/art/scenes/*.ts` is the content.** One function per painting that only says
  what is in the room. `scenes/index.ts` lists them with their accent and output folder.
- **`scripts/art/render.ts`** rasterises each scene to a 1280px JPEG.
- **Files:** `public/venues/<id>.jpg`, and `public/menu/<id>.jpg` for the home tiles.
- **Registration:** `VENUE_IMAGES` in `components/menu/VenueArt.tsx` (`CATEGORY_IMAGES` in
  `CategoryArt.tsx` for tiles). Missing or failed images fall back to the SVG scene in the
  same file.
- **Rendering:** `VenueArt` renders the image `object-cover` inside a `#0A0A0A` frame. Tier
  chip and champion/lock badges are overlaid by the tile, not by `VenueArt`.

### Adding a painting

1. Write a scene function in `scripts/art/scenes/` using the kit. Reach for the kit's props
   before drawing your own, and never pick a colour outside `k.c` (the palette).
2. Register it in `scenes/index.ts` with the venue's `accent` from `config/venues.ts`.
3. `pnpm art <id> --out <dir> --sheet`, look at it beside its neighbours, then `pnpm art <id>`.
4. Add the id to `VENUE_IMAGES` / `CATEGORY_IMAGES`.

Rules that keep the set coherent:
- **One accent, one light.** The lamp is the only warm thing in the room.
- **No text, no logos, no people, no faces.** Cards show pips, never letters.
- Keep the subject centred: tiles crop to 16:10 from the middle, banners crop tighter.
- Venues read as *places*; don't put poker in every one. The app supplies the poker.
