# Pip — Documentation

**Pip** is a clean, modern, single-player Texas Hold'em web app — casual poker,
redesigned. No fake felt, no neon, no pop-ups. You play a local bankroll (your
**Roll**) up a ladder of venues against increasingly sharp AI.

It is inspired by [Offsuit](https://offsuit.app/) but is its own product: desktop-first,
local-first with no account needed to play (there is a free one, offered plainly: see
[sync.md](./sync.md)), free (no real money — chips are play money), and **open
source** — the deterministic engine is public, so the game is provably fair by
inspection. Openness is the trust foundation for everything we add later (paid
cosmetics, multiplayer); see [brand.md](./brand.md).

## Docs index

| Doc | What's in it |
|-----|--------------|
| [architecture.md](./architecture.md) | Stack, directory layout, data-flow, key design decisions |
| [poker-engine.md](./poker-engine.md) | The pure, tested poker engine (cards, hand eval, pots, betting, equity, AI) |
| [game-flow.md](./game-flow.md) | Runtime orchestration: the game store, the tournament loop, the economy, the freeroll |
| [brand.md](./brand.md) | The Pip brand — name, voice, positioning |
| [cast.md](./cast.md) | The cast — Pip's troupe of opponents, career reads, table talk |
| [awards.md](./awards.md) | Collectible "special chips" awards — the set, triggers, visuals |
| [shop.md](./shop.md) | The Chip Shop & earned unlocks — style, never edge |
| [review.md](./review.md) | Session review and the report — the coaching that reads more than one hand |
| [games.md](./games.md) | Game history: every game kept on the account, on profiles, free to go through, reviewed for members |
| [social.md](./social.md) | Friends, public profiles, blocking and reporting, challenges and invites, the inbox |
| [admin.md](./admin.md) | The admin panel: Team Pip's numbers, where each comes from, and the secrets it needs |
| [rating.md](./rating.md) | The Pip Rating and the public leaderboard: the maths, the anti-cheat checks, how to go live |
| [membership.md](./membership.md) | What is paid and what is free, the gate, and the rules tests enforce |
| [multiplayer.md](./multiplayer.md) | Private rooms and quick match: the room server, the authority model, camera and mic, and the runbook to switch it on |
| [in-person.md](./in-person.md) | Play in person: real cards on a real table, with a phone in the middle running the betting |
| [stripe.md](./stripe.md) | How payment is wired (Edge Functions, webhook, portal) and the runbook to switch it on |
| [design.md](./design.md) | Design system: theme tokens, colour, typography, motion, sound, components |
| [road.md](./road.md) | The roads: the ladder and Webb's course as steps, the walk, the 3D models |
| [training.md](./training.md) | Getting better: the locks, Fix it now, exams, Webb's week, After hours, the month's skill |
| [venues.md](./venues.md) | The venue ladder, adding venues, and the AI-image workflow |
| [data-and-offline.md](./data-and-offline.md) | Persistence, profile backup/transfer (file / code / QR), and the offline PWA |
| [sync.md](./sync.md) | The optional account: what syncs, the merge policy, and why sync is opt-in |
| [daily-reward.md](./daily-reward.md) | The daily reward: the ladder, the streak items, members' double |
| [email.md](./email.md) | The opt-in emails (Daily reminder, weekly summary): how they are decided, sent, unsubscribed, and switched on |
| [development.md](./development.md) | Setup, scripts, testing (AVA), conventions, deploy & releases |

## 30-second mental model

- **Pure engine** (`src/lib/poker/`) — framework-free, deterministic, exhaustively
  unit-tested. Knows nothing about React. This is the source of truth for rules.
- **Stores** (`src/store/`) — Zustand. `profile` is persisted (localStorage);
  `game` is transient orchestration that drives the engine and paces AI turns.
- **UI** (`src/components/`, `src/app/`) — Next.js App Router, Tailwind, shadcn/ui
  (Base UI), Framer Motion. Presentational; reads stores.

If you change rules, you change the engine (and its tests). If you change how a
hand *plays out over time* (pacing, transitions, economy), you change the game store.
If you change how it *looks*, you stay in components + theme tokens.

## Status & scope

- **In scope / built:** onboarding, avatar creator (Shuffle for everyone; members build theirs feature by feature), the Roll + venue ladder,
  full Hold'em vs AI, sit-and-go tournaments with a bankroll economy + selectable currency, live equity, sound, motion, theming,
  card-back customization, an installable offline PWA, profile backup/transfer with no
  account (file / copyable code / scan-to-phone QR), an optional account for
  cross-device sync ([sync.md](./sync.md)), and multiplayer: private rooms with a code
  (camera and mic) and quick match, on a separate room server ([multiplayer.md](./multiplayer.md)).
- **Explicitly out of scope (for now):** public lobbies and chat, accounts as identity, real money,
  cash games, non-Hold'em variants.
- See the repo root [`PLAN.md`](../PLAN.md) for the original plan and rationale.
