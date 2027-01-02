# Architecture

## Stack

| Concern | Choice | Notes |
|---------|--------|-------|
| Framework | **Next.js (App Router)** + React 19 + TypeScript | Desktop-first; mostly client components |
| Styling | **Tailwind CSS v4** | Theme via CSS variables (`globals.css`) |
| Components | **shadcn/ui** on **Base UI** (`@base-ui/react`) | `src/components/ui/` |
| Animation | **Framer Motion** | Card deals, count-ups, transitions, overlays |
| State | **Zustand** | `profile` (persisted) + `game` (transient) |
| Icons | **lucide-react** | |
| Avatars | **DiceBear** `notionists` (`@dicebear/core` + `/collection`) | Rendered locally to SVG, offline |
| Hand ranking | **pokersolver** | Wrapped in `handEval.ts`; typed via `src/types/pokersolver.d.ts` |
| Sound | **Web Audio** (custom synth) | `src/lib/sound.ts`; `howler` is installed but the current SFX are synthesised |
| Theming | none | dark only; `dark` class fixed on `<html>` |
| Tests | **AVA** (via `tsx`) | Engine only; see [development.md](./development.md) |

Everything is installed with **pnpm**. Do not hand-pin versions — install latest and
let pnpm resolve.

## Directory layout

```
src/
  app/                      # Next.js routes
    layout.tsx              # fonts, ThemeProvider, <html>
    page.tsx                # "/" — onboarding vs home (hydration-gated)
    play/[venue]/page.tsx   # sits the player down at a venue, renders <Table>
    game/drills/[kind]/     # the drills — one screen per kind, in the app, off the menu
    game/drills/your-mistakes/ # your own mistakes, dealt again (docs/review.md)
    globals.css             # Tailwind + theme tokens (dark + pip palette)

  lib/poker/                # ── PURE ENGINE (no React, unit-tested) ──
    cards.ts                # Card types, deck, seeded RNG (mulberry32), shuffle
    handEval.ts             # typed wrapper over pokersolver; winner determination
    pots.ts                 # main + side pot construction
    engine.ts               # betting state machine: blinds, streets, actions, showdown
    equity.ts               # Monte-Carlo equity (win %)
    ai/policy.ts            # heuristic AI decision policy (equity + pot odds + personality)

  lib/drills/               # ── DRILLS (pure, unit-tested, no storage, no clock) ──
    types.ts                # the contract: a spot, its seed, its difficulty, its one-sentence grade
    whichHandWins.ts        # the free kind: generate + reject + explain, graded by determineWinners
    rating.ts               # the Elo arithmetic: what a spot is worth, what an answer moves
    index.ts                # nextDrill (a filtered stream of spots) + gradeDrill

  lib/review/               # ── COACHING ACROSS HANDS (pure; the membership's) ──
    grade.ts                # what a scored decision is worth saying, in big blinds
    handState.ts            # a finished hand rebuilt into the engine's HandState at step N
    commentary.ts           # what to say at each step
    moveGrade.ts            # every move graded against the cards they actually held
    session.ts              # the session being kept for review (localStorage `pip.review`)
    highlights.ts           # which hands are worth opening first
    stats.ts                # the career table of priced decisions (profile.reviewStats)

  lib/
    avatar.ts               # notionists render helpers + seeds
    sound.ts                # Web Audio SFX engine (cue-based)
    useHydrated.ts          # SSR-safe client-only gate (useSyncExternalStore)
    utils.ts                # cn() (clsx + tailwind-merge)
    backup.ts               # profile backup envelope: build + validate + apply (file restore)
    transfer.ts             # device-to-device transfer: compressed code + trimmed QR deep link
    useServiceWorker.ts     # SW registration + "new version ready" detection

  config/
    venues.ts               # the venue ladder (buy-ins, blinds, prizes, AI profiles)
    blinds.ts               # blind-escalation curve (levels, hands-per-level)
    cast.ts                 # the cast — opponent characters, avatars, table-talk, drafting
    opponents.ts            # AI style labels + bankroll ranges (flavour helpers)
    cardBacks.ts            # card-back colours + patterns
    drills.ts               # the drill kinds: one screen each under /game/drills, one entry each here
    handNames.ts            # display names for made hands
    shop.ts                 # the Chip Shop catalogue (earned cosmetic unlocks)

  store/
    profile.ts              # PERSISTED: name, avatar, Roll, peakRoll, currency, stats, cardBack (versioned)
    game.ts                 # TRANSIENT: current hand, seats, AI pacing, equity, economy

  components/
    menu/                   # Home (Roll hero + card-grid menu); section pages (VenueBrowser/RailBrowser), VenueArt
    onboarding/             # first-launch flow
    profile/                # AvatarEditor (shared), ProfileDialog
    settings/               # SettingsDialog (table talk + backup/transfer), RestoreConfirm, ImportHandler
    table/                  # Table, ActionBar, parts (Seat/HeroCards/HeroPanel — shared with the review)
    replay/                 # the shared hand replay: state machine + transport (/hand, the report's evidence)
    review/                 # the session review: the table, the hand sheet, the evidence dialog
    ui/                     # shadcn primitives (button, dialog)
    AppBoot.tsx             # boot work: storage.persist(), roll-graph seed
    UpdatePrompt.tsx        # "new version ready → Reload" nudge (uses useServiceWorker)
    QrCode.tsx              # scannable QR image (fixed contrast — see design note)
    PlayingCard.tsx, CardBack.tsx, PlayerAvatar.tsx, CountUp.tsx,

  types/pokersolver.d.ts    # ambient types for the CJS pokersolver module

tests/                      # AVA specs for the engine + a deck helper
scripts/                    # sim.ts, test.sh, stamp-sw.mjs (stamps the SW cache name and precache list)
public/sw.js                # hand-rolled offline service worker (cache name + precache list stamped at build)
public/venues/              # generated venue art (garage.jpg … mainevent.jpg)
```

## The three layers (and the rule for touching them)

1. **Engine** (`lib/poker/`) — pure functions + a `HandState` value. Deterministic
   given a seeded RNG. Portable to a server. **Rules live here.** Never import React
   or stores here.
2. **Orchestration** (`store/game.ts`) — wraps the engine to run a *sit-and-go tournament over
   time*: seats a human + AI, paces AI turns with timers, computes the human's ambient
   equity, resolves the economy. **Time, pacing, and money live here.**
3. **Presentation** (`components/`, `app/`) — reads stores, renders. **Look & feel
   live here.** Uses theme tokens, not hardcoded colours (see [design.md](./design.md)).

## Data flow (a hand)

```
play/[venue]/page.tsx
  └─ useGame.sitDown(venue, human)                 // pay buy-in; everyone stacks = buy-in
       └─ startHand(...)  (engine)                 // deal, blinds
            └─ progress()                          // whose turn?
                 ├─ human → compute equity, wait for act()
                 └─ AI    → setTimeout → decideAction() → applyAction() → progress()
       └─ hand complete → finishHand()             // eliminate busts; next hand OR bust/win
```

The engine is synchronous and pure. The *store* adds the asynchronous, stateful
choreography (timers, sounds, transitions) on top.

## Key decisions & rationale

- **Pure engine, delegated ranking.** We own the fiddly, bug-prone parts (betting
  flow, side pots, blinds) and unit-test them hard; we delegate 5-from-7 hand ranking
  to `pokersolver` to de-risk. Winner logic and pot math are ours and tested.
- **Deterministic RNG.** `mulberry32(seed)` makes shuffles and equity reproducible,
  which is what makes the engine testable. Live decks come from `cryptoRng` (the
  platform's CSPRNG); the Daily Deal deals from its published seed.
- **Local-only persistence.** Only `profile` is persisted (localStorage, versioned
  with a migration hook) — a clean seam to swap for a backend later. Durability is
  hardened with `navigator.storage.persist()` + PWA install; the profile is portable
  across devices with no account via a shared backup envelope (file / copyable code /
  QR deep link). See [data-and-offline.md](./data-and-offline.md).
- **Offline PWA + self-update.** A small hand-rolled service worker (`public/sw.js`)
  precaches the app's routes and assets, so it is playable offline after first visit,
  unvisited tables included. Its cache name is stamped with
  the git SHA at build (`scripts/stamp-sw.mjs`) so every deploy busts the cache; a new
  version waits for the player's next move between screens (or a Reload prompt after a
  minute on one screen) rather than swapping under them. See
  [development.md](./development.md#versioning--cache-busting).
- **AI on the main thread.** Equity sims (up to ~1800 iters) run synchronously inside
  the AI's turn timer. Fine today; the obvious future optimization is a Web Worker.
- **No account needed, no real money.** Chips are play money; the display currency is a
  cosmetic per-player choice (`config/currencies.ts`, `useMoney()`).

## Known limitations / future work

- AI equity is main-thread (see above) → Web Worker candidate.
- SFX are synthesised; `howler` is present to swap in real samples without touching callers.
- Opponent hole cards are revealed only at showdown (hidden during play).
- The game store keeps a little **module-level mutable state** (`heroLowTide`,
  `seatStatsLive`, `castFlushed`, `dailyAiRng`, `currentEvents`, the turn timer)
  outside Zustand. It's fine because exactly one table is live at a time, and it's
  reset on every `sitDown`/`resumeTable`/`leave` — but it's the seam to fold into
  the store first if we ever run two tables or need stricter test isolation.
- **The AI is stateless per decision** — equity vs pot odds, ranged opponents
  (`opponentSelectivity`) and a light positional term, but no board-texture
  bluffing. The `skill` knob makes bots *worse* convincingly. Below
  `RANGED_AI_FROM_SKILL` there is no explicit hand-reading; from it up the bots
  read each opponent as a weighted range, reweighted by every action they take
  and seeded by the table memory's rates for that player (`ai/tableAi.ts`, see
  docs/poker-engine.md).
