# The Chip Shop & earned unlocks

> **Status: built (v1).** Inventory in `src/config/shop.ts`; earned/bought card
> backs in `src/config/cardBacks.ts`; purchases persist in the profile
> (`owned` / `deckFace` / `tableFinish`, `PERSIST_VERSION` 10); the shop opens
> from the home screen (`ShopDialog`), with Pearl behind the counter.
>
> **Layout (2026-10-25):** a roomy picker like the avatar Customise
> (`ROOMY_DIALOG` + `PillTabs` in `components/ui/picker.tsx`). The selected item
> is previewed big and in use on a stretch of table; the shelves are tabs over a
> wrapping grid; one action button (Buy, Use, Take off, or why not). A buy takes
> two taps, and a bought item goes straight on. What the shop says about an item
> is `shopStatus` in `config/shop.ts`.
>
> **Streak items (2026-10-25):** five items carry `streakDay` and are earned by the daily
> reward (docs/daily-reward.md), never sold. They sit on the shop's Streak tab, read
> "Day 7" and so on until earned, and are held in `owned` once they are.

## The two rules (non-negotiable)

1. **Style and story, never edge.** Nothing earnable or buyable may affect
   odds, information, or gameplay. No insurance, no re-buys, no stat boosts.
   The moment a purchase touches gameplay, the no-scam promise dies.
2. **Award chips are never purchasable.** Earned-only, forever.
3. **Every price in this room is paid in chips you won. Nothing here is ever
   payable in money.** Not a shortcut, not a bundle, not "and for £2 you can
   skip the grind". The Roll is earned at a table or it is not earned.

### Rule 3 was rewritten on 2026-09-21, and here is the account of it

It used to end: *"The membership does not sell anything on these shelves and no
shop price is ever payable in cash. Member cosmetics are a different shelf."*
The membership now does sell things on these shelves — a **members' shelf** of
rings, buttons, packs and card backs that the membership lets you *buy*, with
chips, at prices above the open shelf.

- **What changed.** A cosmetic may now carry a price **and** `membersOnly`. The
  membership opens the right to buy; chips you won still buy it. That
  combination used to be forbidden outright and `tests/shop.test.ts` failed the
  build on it.
- **Why it is not the thing rule 3 was protecting.** The promise rule 3 was
  actually making is the first sentence above, and it is untouched: no price in
  this room is payable in money. What was forbidden was a *shape*, on the
  argument that a price plus a membership would "invent an exchange rate between
  the two economies". It does not. There is no rate at which money becomes
  chips, in either direction, and there still is not: a member who has won
  nothing can buy nothing.
- **The pattern is not new.** Gold Leaf has shipped since v1 needing a Riverboat
  win *and* 50,000 chips — a gate on the right to buy, with chips still doing
  the buying. The members' shelf is that pattern with a membership where the
  win goes.
- **The one thing that would make it dishonest, and the rule that stops it.**
  Charging chips for a thing and then repossessing it when a subscription
  lapses. So: **bought is bought.** A member-shelf item stays yours after you
  cancel, forever, and `cardBackUnlocked` checks `price` *before* `membersOnly`
  precisely so that this is true by construction rather than by care.
  `tests/shop.test.ts` fails the build if a cancelled membership ever takes back
  something chips paid for.
- **What this costs us.** Shelves that are no longer purely "chips you won" in
  their *access*, only in their *currency*. Somebody could reasonably say the
  membership now reaches into the Chip Shop. It does, onto one clearly-labelled
  shelf at the bottom, and every item on it is one the game did not have before.

**Nothing moved.** No item that was ever buyable with chips by anybody is on the
members' shelf, and `tests/shop.test.ts` fails the build if one appears on both.
That is the difference between this and the side tables in September, and it is
why this needed no apology to anybody.

## Why a shop at all

The Roll had no sink — past the Main Event, chips pile up with nothing to want.
The shop gives winnings purpose, and creates the most interesting decision a
bankroll game can offer: **style costs progression.** Spending never moves
`peakRoll` (it is about winnings, not thrift).

## The name & the keeper

**The Chip Shop** (the chippy pun is exactly Pip's register). It's a place, not
a settings tab: **Pearl** (in the cast, pinned to `only: ['shop']` so she never
plays a table) greets each visit with a dry line.

## Inventory (v1)

| Category | Items | Notes |
|----------|-------|-------|
| Card backs | Ocean (250) · Rosé (400) · Slate (500) · Lilac (600) · Midnight (750) · Penny (1k) · Powder (5k) · Noir (10k) · Racing Green (25k) · Gold Leaf (50k, **requires a Riverboat win**) · The Millionaire (1M) | A price ladder from beginner-reachable to prestige. The low tier (under a Garage buy-in) — Ocean/Slate/Midnight pulled from the old free set, plus Rosé — gives a new player something to want within a win or two. The hybrid pattern: a win unlocks the *right to buy*. The Millionaire is the absurdity — the price is the trophy. Solid Gold is part of [the gold set](#the-gold-set-2026-12-23). |
| The deck | **Big Index (free)** · High-Contrast Deck (3k) · Four-Colour Deck (5k) | Big Index: a larger corner rank, free **and staying free** — a readability option behind a price is a toll on the players least able to skip it. Contrast: heavier ink, bigger pips. Four-colour: diamonds blue, clubs green (`--color-suit-blue/green` tokens). Rendering in `PlayingCard`. Readability charm, not information — every suit is equally visible on every face, and no face may ever take a rank or a suit off a card. |
| Table finishes | **Baize (free)** · Slate (2.5k) · Walnut (7.5k) · Midnight (15k) · Forest (25k) · Oxblood (50k) | A colour wash + pool behind every app screen (`FeltBackdrop.tsx`, mounted in the root layout), both themes. Marketing pages paint their own background and stay plain. Baize is the green everybody pictures, given away so the plain felt is a choice. |
| Avatar rings | **Hairline (free)** · Brass (1.5k) · Enamel (4k) · Rope (12k) · Ivory (30k) | A band round *your* avatar — at the table, in the AppBar, on your profile. Never worn by the cast: a ring on Doris would be the app claiming she bought one. Drawn as padding on the `<img>` so switching one on moves no seat (`PlayerAvatar`). |
| Dealer buttons | **The House (free)** · Bone (800) · Lacquer (3.5k) · Perspex (9k) · Oak (20k) | The disc that moves a seat every hand. Four millimetres of screen you look at constantly. Reaches the felt through `TableStyleContext` in `components/table/parts.tsx` — a context rather than a store read, because that file is deliberately state-free so the review can reuse it. |
| Sound packs | **The House (free)** · **Hush (free)** · Felt (3k) · Brass (15k) | A pack is a *transform* of the twelve cues in `lib/sound.ts` — pitch, gain, length, optional oscillator — never a second cue table, so the cues cannot drift out of the relationships they were tuned in. Hush is free for the same reason Big Index is: quiet is not a luxury. |
| Souvenirs | One per table — ladder, side tables, **and the Kitchen Table** (½ buy-in, floor 25) · The Golden Pip (5M, no win required) | **Bought chips**: they wear the award-chip template (venue accent + a motif via `souvenirAward`) and sit on the chip shelf in `ChipsDialog` under "Souvenirs · from the Chip Shop" — unowned ones show hollow, so the shelf doubles as a quiet want-list. Winning the venue unlocks the purchase. |

### The gold set (2026-12-23)

For Rolls that had run out of things to want (Will: "some very expensive gold items"). Six
items, one a shelf, last on each. About 215M for all of it, so even a very big Roll has to
choose. Open to everybody, chips only, no win needed.

| Item | Price | What it is |
|---|---:|---|
| Ingot (flair) | 10M | The one other people see most |
| Bullion (dealer button) | 10M | A turned gold disc |
| Pavé (ring) | 20M | Gold set with diamonds, a pixel thicker than the others (`AvatarRing.width`) |
| Solid Gold (card back) | 25M | Polished metal with an engraved pattern (`CardBackDesign.metal`) |
| Gilded Deck | 50M | Gold edges and warm stock. Rank and suit are the plain deck's, in its ink (rule 1) |
| The Gold Table | 100M | The only finish that brings its own rail (`TableFinish.rail`) |

**None of it moves.** A travelling sheen is the members' foil (`components/CardBack`) and has
to go on meaning the membership, so gold here is a still picture of metal.

### Earned card backs (free — not shop items)

First **win** at each ladder venue unlocks that venue's back (its accent, a
fine pattern) — `EARNED_BACKS` in `config/cardBacks.ts`, derived from
`venueRecords` with **no new persisted state**. Locked designs show hollow with
a lock in the Settings picker, with the unlock hint in the tooltip.

## Member cosmetics (the second shelf)

Two kinds, and the difference between them is what happens when a membership
lapses. Both live on **the members' shelf**, at the bottom of the shop, labelled
as its own thing.

| | Price | On lapse | Stock |
|---|---|---|---|
| **Included** | none, ever | **locks again** | 4 card backs (Lock-In, Back Room, Nightcap, Last Orders) · Gilt ring · Engraved button · Velvet pack · Smoke finish · Minimal deck |
| **The members' shelf** | chips you won | **stays yours** | Oyster (20k) · Cask (75k) · Eclipse (250k) card backs · Mother-of-Pearl ring (100k) · The Pip button (60k) · After Hours pack (40k) · Marble finish (120k) |

An included item never has a price, and a member-shelf item always does —
`tests/shop.test.ts` holds both, and the two live in separate arrays
(`MEMBER_BACKS` / `MEMBER_SHOP_BACKS`) so that which-is-which is readable
without running the predicate in your head.

**Bought is bought.** See the rule 3 account above: `cardBackUnlocked` and
`cosmeticUnlocked` both check `price` before `membersOnly`, so a cancelled
membership cannot repossess anything chips paid for.

**The members' backs wear foil.** A thin warm keyline and a sheen that crosses
the card every seven seconds, drawn from the design's *gate* rather than a flag,
so a member back cannot ship without it and a shop back cannot acquire it — the
day foil means "expensive" instead of "the membership" is the day it stops
telling the player anything. Reduced motion gets the keyline and nothing that
moves (`components/CardBack.tsx`, `.foil-sweep` in globals.css).

**They lead the Style picker**, ahead of the free set (Will, 2026-09-21: "move
the card backs you get to the front so I can see them"). They were last, which
made them four scroll-lengths off the right edge of a strip most players never
scrolled. It is a reorder inside a screen the player opened, not a prompt:
nothing appears over anything, nothing returns after dismissal, and a locked
back still just says what it is. If it ever grows a button it has stopped being
that.

**What is equipped is what renders, and nothing asks about a membership at the
felt.** `Table.tsx` looks a card back up and draws it; `AppBoot` hands the sound
pack to the engine. The gate is on the picker, where a locked thing cannot be
chosen. **A lapse takes the included items off once, when the membership answer
comes back** (`takeOffIncluded`, called from `AppBoot` after `checked`), never in
the middle of a hand: the Pip flair shows at other players' tables and on a
public profile, and would otherwise say "member" for good. Anything bought with
chips stays on, and a taster on loan stays on until its loan ends
(`tests/includedItems.test.ts`).

**The denominator rule (ruled by Will, 2026-08-14, `technology#52`).** Member
cosmetics count in their own collection and **never in the main shelf's
`X of N`**. The shelf already ships that pattern (`Scalps · 0 of 22`), and a
free player's collection reading permanently incomplete because of items they
cannot earn is the thing that *reads* as a dark pattern even though it isn't.
Cheap to decide now, a migration to fix later — so it is decided.

Rule 1 still governs: a member card back is a card back. Style and story, never
edge.

## Surfacing

**Changed on 2026-12-06 (Will).** The rule used to be "the shop is there when
you go looking": nothing outside the shop ever mentioned it. Nobody was looking.
The week of 23–29 Nov had 235 daily reward claims and no sign of anybody
spending them, so the shop now says three things outside its own door. Still no
sale banners, no rotating stock, no countdowns, and nothing is ever payable in
money.

- **Your chips on the shop's row.** The sidebar's "Pearl's counter" row ends in
  your chip balance. Your own Roll, shown only to you.
- **Saving for.** An item you cannot afford yet has "Save up for this" where Buy
  would be. One item at a time (`profile.savingFor`, `PERSIST_VERSION` 33): it
  wears a bookmark on its tile, and Home shows it under the daily reward with a
  bar and what is left to go. When the Roll covers it the card says so and opens
  the shop on it. Buying it clears the pin; so does Stop.
- **Now in reach.** With nothing pinned, Home names the dearest item the Roll
  has come to cover since the shop was last opened, once. Opening the shop marks
  that Roll as seen (`pip.shopSeenRoll`, this device only), so the line goes
  until a bigger Roll covers something dearer.

The rules are `lib/shopWant.ts` (tested in `tests/shopWant.test.ts`); the card is
`components/menu/ShopWant.tsx`.

**Events** (Umami, names only): `shop-open`, `shop-save`, `shop-buy`.

## Flairs (2026-12-06)

The small mark after your name (Will: "flairs like chess.com have"). One at a
time, or none. `src/config/flairs.ts` is the list; `components/Flair.tsx` draws
them.

| | How | Stock |
|---|---|---|
| **Free** | everybody has them | eleven emoji: Joker, Dice, Clover, Shark, Fish, Rock, Coffee, Moon, Duck, Snail, Frog |
| **Bought** | chips | Spade (500) · Fried Egg (750) · Cherries (1k) · Cactus (1.5k) · Bolt (2k) · Bee (3k) · Horseshoe (3.5k) · Bullseye (5k) · Ghost (6k) · Stack (8k) · Cat (10k) · Rocket (12k) · Fox (15k) · Star (20k) · Owl (30k) · Gem (40k) · Penguin (60k) · Trophy (75k) · Octopus (100k) · Crown (150k) · Ingot (10M) |
| **Earned** | a streak | Ember (day 45) · Comet (day 220) |
| **Members** | the membership | The Pip (included) · Laurel (100k on the members' shelf) |

A free flair is an emoji and every other flair is drawn for Pip, so a bought or
earned one never looks like a free one (`tests/flairs.test.ts` holds that). The
animals are cute up to a point: a straight face and a dry line, no hearts, no
blushing, no sparkles.

- **Where it is chosen:** the shop's Flairs shelf, and the Flair tab in Style.
- **Where it shows now:** after your own name in the sidebar and the bar, after
  the name on a profile, after a friend's name in the friends list, and at a
  multiplayer seat (the nameplate, the room lobby and the player's sheet). The
  room server reads it with the rating as they sit down (`rooms/src/rating.ts`).
  It also shows on the leaderboard's rows and in search and suggested players
  (`supabase/migrations/20261206200000_list_flairs.sql`), for a signed-in
  viewer: a signed-out visitor's leaderboard has names and ratings only.
- **Stored** as `profile.flair` on the device (`PERSIST_VERSION` 34) and, for a
  player with a public profile, `player_profiles.flair`, sent by
  `set_profile_flair` whenever it changes
  (`supabase/migrations/20261206180000_profile_flair.sql`). The database checks
  the id's shape and not ownership, like every other cosmetic.

## More stock (2026-12-06)

- **Card backs:** Terracotta (1.5k) · Lagoon (2.5k) · Plum (3.5k) · Mustard
  (7.5k) · Frost (12k) · Indigo (15k) · Coral (20k).
- **Table finishes:** Clay (1k) · Lagoon (4k) · Plum (5k) · Dune (10k) · Navy
  (12k) · Rosewood (20k).
- **Bright table finishes** (2027-01-02, Will: the shelf was "very dark and old
  man like"): Mint (500) · Blush (3k) · Sky (6k) · Lilac (8k) · Butter (14k) ·
  Peach (18k) · Pool (30k) · Tangerine (35k) · Bubblegum (40k). Each has two
  colours: `cloth`, the bright one, drawn on the table nearly as it is, and
  `swatch`, a deeper one of the same hue that glows behind every other screen,
  where text sits straight on it. Light text on a bright cloth gets a dark ground
  (`isBrightFinish`, `TableStyle.bright`). `tests/shop.test.ts` holds the contrast.
- **Themes** (2027-01-02, Will: "for one price you get a theme"): a whole look
  in one buy and one tap, `config/themes.ts`. Picnic · Seaside · Sweet Shop · The
  Study · Lemonade · Night Shift · The Seventies · Drawing Board · The Pond ·
  Golden Hour, and an old-money set (Will: "more old school"): The Clubhouse ·
  Counting House · The Lodge · Black Tie · Old Money · The Vault, which is the
  whole gold set at a quarter off, about 161M. Each is pieces the shop already sells, a quarter off together, and
  **what you own comes off first**, so nobody pays twice. A theme is not itself
  owned: buying one puts its pieces in `owned`, and you have it when you have them
  all, so nothing new is persisted. Open stock only. The shop opens on them and
  they are the first tab in Style.
- **Decks on other paper** (2027-01-02): Paperback (1k) · Sugar Paper (2k) ·
  Typewriter (4k) · Blush (6.5k) · Night (10k) · Ledger (8k) · Confetti (12k) · Blueprint (16k)
  · Poster (25k) · Black Tie (30k) · Sunset (40k). Stock, ink and lettering are data in
  `config/deckFaces.ts`. Rule 1 is measured, not promised:
  `tests/deckFaces.test.ts` holds every ink to 4.5:1 on its own paper and every
  red suit clear of the black ones.
- **Picture backs** (2027-01-02), a whole drawing rather than a fine repeat
  (`components/CardBackArt.tsx`): Gingham (450) · Deckchair (900) · Daisies (1.2k)
  · Terrazzo (2k) · Scallops (3k) · Zigzag (4.5k) · Lemons (6k) · Wobble (9k) ·
  Rainbow (14k) · Night Sky (18k) · Sunset (30k) · Koi (60k) ·
  Argyle (5k) · Tartan (8k) · Deco (45k) · The Crest (80k). None of them moves:
  a moving back is the members' foil.
- **Backgrounds**, a new shelf: paintings to put behind a profile
  (`config/backdrops.ts`). The Cabin (2k) · The Motel (5k) · The Pier (8k) ·
  The Rooftop (12k) · The Glasshouse (20k). Held in `owned` as `backdrop-<id>`
  and chosen from Background on the profile, not equipped in the shop. Nine more
  are earned by a streak (docs/daily-reward.md) and sit on the Streak shelf.

## On a phone: a menu, a shelf, a sheet (2027-01-02)

Will: moving round the shop was "a bad use of space and kinda hard to do. Mostly on
mobile". The preview, name and a sideways row of pills took half the screen, and the row
showed four of its twelve tabs. Below `md` (`usePhonePicker` in `components/ui/picker.tsx`):

- **The shop** opens on a menu, every shelf at once with what you have on from it
  (`PickerMenu`, `PickerCard`). A shelf is its own screen with a way back. An item opens
  a sheet with the preview and the one button. Opened on an item (the Home card), it
  starts at that sheet.
- **Style** is the same menu and shelves, with your table kept over both. What is yours
  goes straight on, so there is no sheet: a thing being tried on puts its name and its
  button under the grid.
- **The avatar Customise** has no menu, because choosing a face is going back and forth
  between features. Its tabs are pictures of this face's own parts, all in view.

From `md` up all three keep the preview beside pill tabs and a grid.

## The Style dialog (rebuilt 2026-12-06)

`components/settings/StyleDialog.tsx` is where you choose among what you own. It
is a roomy picker like the shop: one stretch of table wearing the whole look
(cloth, card back, your two cards, your face with its ring, the dealer button),
and a tab per kind over a grid of tiles.

- A tile you own goes straight on.
- A tile you do not own is **tried on**: the table shows it under a "Trying on"
  label, nothing is equipped, and the button under the table says how it is come
  by. For anything chips buy the button opens the shop on that item; a members'
  item goes to `/membership`; a win or a streak is named.
- Card backs list yours first, then what chips buy, then wins, streaks and the
  members' backs.

It replaced six scrolling strips of small swatches in a narrow dialog, where a
locked thing explained itself in a hint line and went nowhere.

## Follow-ups (discussed, deliberately not in v1)

- ~~Avatar gear (hats, glasses)~~ — shipped another way (2026-10-23): members pick
  every part of the face, hats and glasses included, in the Customise dialog
  (pip-web#259). It is the membership's, not a chip item — see
  [membership.md](./membership.md#building-your-own-face).
- Chip colourways — the bets on the felt are text, not discs, so this is a
  rendering feature wearing a cosmetic's clothes. Not a config entry.
- Felt *patterns* — ruled out rather than pending: the finish is "flat, no
  texture, ever" (`Table.tsx`), and a weave would be the first thing on the felt
  competing with the cards.
- ~~Buying a round~~ — built, then **cut** (2026-07-16): the Beer button was
  clutter nobody would parse, and the cast's own table talk carries the charm.
- A richer souvenir visual (the AwardChip disc language could stretch to it).
- ~~Paid cosmetics (real money)~~ — **resolved**: they are not shop items at
  all. They come with the membership, on their own shelf with their own
  denominator, and no Chip Shop price is ever payable in cash. See
  "Member cosmetics" above.

## Where to make changes

| Want to change… | Edit |
|-----------------|------|
| Add/price an item | `src/config/shop.ts` (+ `tests/shop.test.ts`) |
| Add a ring, button or sound pack | `src/config/cosmetics.ts` — the registry is the source of truth and `shop.ts` projects it |
| Add an earned/shop back | `src/config/cardBacks.ts` (`EARNED_BACKS` / `SHOP_BACKS`) |
| Put something on the members' shelf | `MEMBER_SHOP_BACKS`, or `membersOnly: true` **with** a price on a cosmetic |
| Give something away | price `0` and no flag — then add its id to the free list `tests/shop.test.ts` pins, deliberately |
| Four-colour rendering | `components/PlayingCard.tsx` + suit tokens in `globals.css` |
| The finish tint | the `style` on `Table.tsx`'s root |
| Pearl's lines | the `pearl` entry in `src/config/cast.ts` |
