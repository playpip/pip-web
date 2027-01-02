# Design System

Pip is **black-first, flat, minimal** — a fintech/tech feel, not a casino. **Dark
only.** Light mode was removed on 2026-10-03: the felt, the venue art and the table
finishes were all designed for dark, and light was a second set of rules that never
looked right. The `dark` class is fixed on `<html>` in `app/layout.tsx`.

## Golden rule: use tokens, not hardcoded colours

Do **not** write `bg-white/10`, `text-black`, `border-white/…` etc. — keep colour in
one place so it can be tuned. Use the tokens:

- Text: `text-foreground`, `text-muted-foreground`.
- Subtle surfaces/borders/rings: **`foreground/<alpha>`** (a light tint over the dark
  canvas). e.g. `bg-foreground/[0.03]`, `border-foreground/10`,
  `ring-foreground/80`.
- Primary/emphasis (buttons, badges, chips that must pop): **`bg-primary` +
  `text-primary-foreground`**.
- Backdrops over art (win/bust overlay, chips over venue art): `bg-black/…` is fine and
  intentional.

## Theme tokens

Defined in `src/app/globals.css`:
- shadcn/Tailwind semantic tokens under `:root` (dark values only). `--background` is
  near-black (`oklch(0.08 0 0)`). Older components still carry `dark:` variants; they
  always apply, and the unprefixed classes beside them are dead weight to drop when
  touched.
- **Pip brand tokens** (`@theme`, static across themes):
  - `--color-suit-red: #f0574e` — soft coral for ♥/♦ (not fire-engine red).
  - `--color-suit-black: #16161d`, `--color-cardface: #fafafa`, `--color-cardface-ink: #16161d`.
  - `--color-pip: #7c8cf0` — brand accent.
  - `--color-felt: #0a0a0b`.
  - The table: `--color-table-cloth`, `-rail`, `-rail-edge`, `-line`, `-shade`, and
    the chips `--color-chip-ivory|coral|slate|ink|stripe`. Chip and turn-ring drawing
    lives in `globals.css` (`.table-chip`, `.seat-turn`).
- Generous radii scale (`--radius-*`), large rounded corners are on-brand.

There is no theme provider and no toggle. `useHydrated()` guards client-only reads to
avoid SSR flashes. The owned **table finish** is a fixed backdrop behind every app
screen (`components/FeltBackdrop.tsx`, mounted in the root layout); marketing pages
paint `bg-background` over it and stay plain.

## Colour

- **Canvas:** near-black.
- **Accent:** one at a time. Each **venue** carries its own `accent` (see `config/venues.ts`)
  used for its tier chip.
- **Cards:** white face (`bg-cardface`) with coral-red or ink pips, unless the deck brings
  its own paper and ink (`config/deckFaces.ts`). Deep shadow on the
  dark table.
- **Card backs:** a curated set: one tone and a fine pattern, or a whole picture. See
  `config/cardBacks.ts`, `components/CardBack.tsx` and `CardBackArt.tsx`.

## Typography

- **Geist** (sans) + **Geist Mono**, wired as `--font-sans` / `--font-mono`.
- Numbers use `tabular-nums` (stacks, pot, Roll) so they don't jitter when animating.
- Headings are tight (`tracking-tight`), lowercase for the `pip` wordmark.

### Type scale: never size text in px

**Font sizes written in pixels are banned and a test enforces it** (`tests/textScale.test.ts`). Settings has a
text size control that reaches 200% (WCAG 1.4.4, and pinch-zoom is off by ruling), and it works
by multiplying the root font size. Anything in `rem` follows; anything in `px` is frozen, so one
caption left in px stays small while the paragraph around it doubles.

- Tailwind's own sizes (`text-xs` up) are rem already. Use them first.
- Below `text-xs` the app has three tokens, in `globals.css`:
  `text-2xs` (11px), `text-3xs` (10px), plus `text-md` (15px, the reading size on `/learn`).
- A genuine one-off gets an arbitrary **rem** value: `text-[0.8125rem]`, never the px equivalent.
- **The one exception is the card face** (`PlayingCard`). A rank has to stay proportional to
  the card it is drawn on, so the rule there is: rem box -> rem type, `vw` box (the mobile table)
  -> type capped in `vw` via `min()`. The caps are the size the type already has on the narrowest
  phone, so nothing moves at 100%.

### The table stops at 150%

**Reading surfaces go to 200%. The felts cap at 150%** (`TABLE_MAX_TEXT_SCALE` in
`lib/textScale.ts`): `/play/*`, a room, and since 2026-11-10 a drill (`/game/drills/<kind>`) and a
lesson (`/game/lessons/<id>`), which are drawn on the same table. The lists of them are not felts
and go to 200%. Will played a hand at 200% on a phone and it does not hold: 150% is just
about playable, 200% is not. The felt is the one screen that cannot reflow, because nine seats,
a board, a pot and an action row all have to be visible at once and in a fixed spatial
relationship, so type that doubles has nowhere to push except off the screen.

- **The cap is at the root, not on a container.** Every `rem` is measured against the root font
  size, and the table's dialogs render in a portal on `<body>`, outside anything the table wraps.
  `TextScaleProvider` watches the pathname and applies `effectiveTextScale()`.
- **The boot script applies it too.** A hard refresh on `/play/kitchen` resumes the table, and the
  provider's effect runs after paint, so without the cap in the inline script the felt draws once
  at 200% and jumps.
- **The stored setting is never rewritten.** Walking off the table restores 200%.
- **Do not fix a table overflow by widening the cap**, and do not fix one by dropping the 200%
  step: that would take the WCAG 1.4.4 answer away from every reading surface to fix one screen.
- **On a felt at 150%, the seats and the board give way first.** `SceneTable`'s phone column
  scrolls the seats and the board; the talk and your hand stay put, because they are what the
  decision needs.

### Every screen holds at 200%

Will's rule (2026-11-10): **every screen that isn't a felt must work at 200% on a 390px phone** —
nothing past the screen edge, no text spilling out of its box, nothing painted over anything else.

- **Breakpoints can't see the text size.** `sm:`/`md:` are media queries, and a rem in a media
  query is the browser's 16px, not ours. A rem in a **container query** is the root font size, so
  `@container` + `@[Nrem]:` is how a layout notices it has been doubled: `grid-cols-1
  @[24rem]:grid-cols-2`, an icon that hides below `@[16rem]`, a row of buttons that wraps.
- **Pick thresholds that change nothing at 100%.** A 390px phone at 100% is ~21rem of content.
- **Use `grid-cols-1`, not a bare `grid`**, so a column can shrink below its content's min width.
- **A card sized in rem doubles too.** On a phone, a row of cards wants a `vw` size (`drill`,
  `board`, `hero` in `PlayingCard`), or to fan (`DrillIndex`'s tiles).
- **Check it.** The AppBar, Settings and the drill felt are worked examples. Sweep the routes
  headless at 200% and 390px wide and look at every failure.

### The action row never changes height

The stage above the action row is `flex-1`, so any change in the row's height moves the felt.
`ActionRow` takes the height from an invisible copy of an action button's own box
(`ACTION_BUTTON_BOX`), never a px number, stacked in one grid cell with whatever the row shows, so
every state in both tables is the buttons' height at any text size (`tests/actionRow.test.ts`).
Nothing in the row may be taller: labels don't wrap. Only a result line that needs three lines (a
phone at 150%, after the hero is out) grows it, on purpose, rather than being cut off.

### Dialogs are capped and scroll, never clipped

A dialog is centred with a transform, so content taller than the viewport spills off **both**
ends and neither is reachable. `DialogContent` therefore caps itself at `100dvh - 2rem` and
scrolls, and it is a **column flex** so a body that opts in with `min-h-0 overflow-y-auto`
shrinks under pressure and keeps the header and the footer on screen. (`tests/textScale.test.ts`
holds the primitive to it.)

- **A `max-h-[Nvh]` scroll region inside a dialog wants `min-h-0` beside it.** The vh cap is the
  look at 100%; `min-h-0` is what lets it give way when the type is twice the size.
- **A dialog that sets its own `overflow-hidden`** (the ones with cover art, like
  `ShopDialog`) has opted out of the popup's scroll, so it has to own one inside. Its art header
  needs `shrink-0` or the flex will squash the picture instead of scrolling the words.
- **Never cap a dialog's body against the viewport by hand** (`max-h-[calc(100dvh-9rem)]`). The
  subtracted figure is a guess about the header's height, and the text size setting can double it.

## Motion (Framer Motion)

Subtle, physical, purposeful:
- **Cards** deal in with a slight arc + spring + stagger (`DealtCard`).
- **Numbers** count up/down (`CountUp`) instead of snapping — Roll, pot, stacks.
- **Buttons** have spring press states; the active-seat highlight glides; overlays
  fade/zoom in.
- Keep durations short and easing spring-like. Nothing gratuitous.

## Sound (`src/lib/sound.ts`)

Clean, minimal SFX **synthesised with the Web Audio API** (no asset files) — tactile
blips in keeping with the anti-casino aesthetic, not casino jingles.
- `sound.play(cue)` where cue ∈ `deal, check, call, bet, raise, fold, allin, win, lose,
  tap, turn`. Debounced; respects a global mute (`sound.setMuted`).
- The interface is intentionally generic so real samples (via the already-installed
  `howler`) can be swapped in later without touching callers.

## Layout patterns

- **Desktop-first.** Home: a compact Pip Rating hero (the Roll without the rating), then the
  three parts below. Tapping a section opens its own page
  (`/game/ladder`, `/game/rail`, `/game/side`) via `SectionScreen` — an iOS-style back
  header; venue pages show a responsive grid on desktop, a vertical list on mobile.
- **The sidebar** (`components/nav/Sidebar.tsx`, Will 2026-11-22). Every `PageShell`
  menu screen has it: always showing at the left from `lg` up, and in a drawer below that.
  It holds who you are, the main places (Home, Tables, The Daily, Multiplayer,
  Friends, Leaderboard, Drills, Learn, Stats), then Pearl's counter, Style, Membership and
  Settings. The top bar on those screens says only **pip**, plus the Friends count when
  something is waiting and the account button for a guest. **Never on a table** or a game in
  a shell (`settings='sheet'`): those keep their own bar with Style and Settings. `<main>`
  stays a direct child of `[data-shell]` (the store app's CSS).
- **One Tables screen** (`menu/TablesTabs`, Will 2026-12-20). Venues, The Rail and Side
  Tables were three drawer rows and three screens with three names. They are one row,
  **Tables**, and each of the three screens is titled Tables with tabs across the top: The
  Ladder, Cash, Side tables. The routes are unchanged (`/game/ladder`, `/game/rail`,
  `/game/side`) and the tabs are links between them, so every existing link and back button
  lands where it did. The names The Rail and Side Tables live on in each tab's subtitle and
  on Home's tiles.
- **The bottom bar on a phone** (`components/nav/BottomBar.tsx`, Will 2026-12-19). Below
  `lg`, every `PageShell` menu screen has a bar fixed to the foot: **Play, Drills, Learn,
  Stats and More**. More opens the drawer; it used to open from your face on Home, which was
  the only way to anywhere and only on one screen. **Your face in the top bar now opens your
  profile.** A tab is lit by the longest path prefix it owns (`tabFor`). The bar is a
  container measured in rem: under 20rem wide (a phone at 150% text and up) the labels drop
  and the icons stay, each named for a screen reader. A screen that is one thing to finish
  passes `tabs={false}` and keeps the foot for its own button (the tour, a review's summary).
  Never on a table, a drill in play, a lesson or the welcome flow, none of which is a
  `PageShell` with the sidebar. `<main>` gets the bar's height as bottom padding, in
  `PageShell` on the web and in `globals.css` for the store app's scroller.
- **Home is three things, in order** (Will, 2027-01-02): your road, Today, and the other ways to
  play. **The road card** (`road/RoadCard`) is your stretch of the real road, the next step in words,
  how it is done, and one button; out of chips it is the Kitchen Table, and once the ladder is behind
  you it is After hours. What it says comes from `lib/road/next`, which the roads ask too, so they
  cannot disagree. It replaced "Next up", the ladder's strip and the phone's Play button, which named
  the same table three times. A table left open is the one thing above it. **Today** is the day's
  reward, The Daily, Webb's week and the month's skill ([training.md](./training.md)). The shop, Learn
  and Drills row is for a desktop: a phone has them in its bar and under More.
- **The end of a run has one primary, one row of equals and one way out** (`EndOverlay` in
  `table/Table.tsx`, Will 2026-12-20). The thing to do next ("Play The Pool Hall", a rebuy,
  the freeroll) is the one solid button. Looking back (Review, Last hand, Watch it out) is a
  row of identical quiet buttons. Leaving is one line of text, "Back to Home", which becomes
  the solid button when there is nothing to do next. All of it is the recap card's width. It
  had grown six actions in four styles; a new action goes in the row or replaces something.
- **One lobby for everybody.** A new player sees the same lobby as anyone else, with the
  "Getting started" checklist under the Roll (docs/game-flow.md → The welcome flow).
- **Above-the-fold copy on marketing pages animates in CSS (`.rise-in`), never with a Framer
  `initial`.** Framer writes `initial` into the static HTML as `opacity:0` and only lifts it
  after hydration. Scroll reveals use `Reveal`, which renders visible and only hides what is
  below the fold once JS is running.
- **The marketing header is wordmark + one link + CTA on a phone.** Everything else in
  `Landing`'s nav (Features, Venues, Blog, GitHub, the theme toggle) is `hidden ... sm:block`,
  because six controls at 357px wide is a crowded bar, not a nav. Hide, don't remove: the
  links stay in the HTML for crawlers, and each one is repeated in the footer. Anything new
  added to that bar needs a breakpoint and a reason to be the exception.
- **Table:** drawn as a real table since 2026-10-07 (`components/table/surface.tsx`,
  `seat.tsx`). Calm had tipped into empty, so the felt is now a place:
  - **The room** (`TableRoom`): the venue's own painting, blurred and dimmed behind
    everything, with the venue `accent` as the light over the table. The Garage glows
    periwinkle, the Main Event red. A built table (no painting) gets the light only.
  - **The table** (`TableFelt`): an oval with a dark rail and a cloth lit from above.
    The cloth is the player's **table finish** (Chip Shop, chosen in Style), a shade
    darker, or as it is for a bright one (`clothStyle`); the plain table (no finish) is `--color-table-cloth` graphite with the
    venue accent mixed in, so Baize is still a choice rather than the default.
    `FeltBackdrop` still paints the finish behind every other screen.
  - **Seats** (`FeltSeat`) sit on the rail, on the oval's own ellipse
    (`feltSeatPositions` + `FELT_WIDE` / `FELT_COMPACT` in `lib/tableSeats.ts`): a
    bigger face, a nameplate on the cloth, their cards tucked face down behind them,
    the last action as a pill (derived from consecutive hand states in
    `useSeatActions`; presentation only), and a travelling turn ring on whoever is to
    act. Folded seats dim. Showdown cards turn over where the backs were. A table
    with six or seven opponents (a built table or a room of seven or eight) gets a
    full-ring felt from `feltFor`: the seats spaced evenly along the rail as drawn
    (`railAspect`) rather than by equal angles, which bunched them across the top
    of a tall phone and down the sides of a desktop. On a phone it is a wider arc, a
    smaller face and plate (`FeltSeat` `crowded`), and the board, pot and your bet
    set lower: `FELT_COMPACT_FULL` on a screen at least twice as tall as it is wide
    (`TALL_PHONE`), `FELT_COMPACT_FULL_SHORT` on a shorter one, where the stage is
    nearly square and the arc has no room to give. Five opponents or fewer never see
    either. Checked by eye from 360 to 412 wide; at 320 by 568 even a six-seat
    table's plates touch.
  - **Board**: five outlined places on the cloth, not five card backs. Cards drop and
    flip over (`BoardCard`), the flop staggered.
  - **Chips**: `ChipStack` draws a bet as a small stack (counted in small blinds, four
    muted clay colours, `--color-chip-*`) in front of each seat; at the end of a street
    the stacks slide into the pot, and at the end of a hand the pot slides to the
    winner. Left/top in stage percent, so nothing is measured.
  - The hero's cards straddle the near rail; on a phone the action bar is the last
    row, under the thumb. The review and the lessons keep the older arc (`Seat`,
    `opponentPositions`) and are tuned to it; they are not on the drawn table yet.
- **Cards:** `PlayingCard` (face, sizes `sm|md|lg`), `DealtCard` (animated), `CardBack`
  (customizable face-down). Ten renders as "10" though the engine uses `T`.

### Cards face down

A setting (Settings → At the table, `cardsFaceDown`, off by default): your hole cards lie face
down and the near corner bends up while you press and hold, at every live table, rooms included.

- `lib/peek.ts` is the fold (pure geometry, tested), `table/PeekCard` draws it, and
  `table/usePeek` holds the state once per table, because the cards and `HeroPanel` must agree.
- **Nothing else on the felt may say what you hold.** While the cards are down the hand's name,
  the nickname and the win % are blanked in place, and come back while you look. Anything new
  that reads the hero's hand takes `covered` too (`tests/peek.test.ts`).
- The cards turn over when the hand ends, unless you folded, and for Five-Card Draw's discards.
- Held by a finger, the cards rise clear of it. By keyboard: focus the cards, hold Space.
- The bent corner is its own face (`CornerFace`): suit beside rank, in the equipped deck.

### The table's keyboard

On desktop the action bar takes **F** fold, **C** call/check, **R** the sizer (never a bet
by itself), **Space**/**X** check (never a call), and in the sizer **1–4** and **Enter**.
Between hands **Space** presses Next hand: the key that checks a hand through moves the
table on, once per press (held down, it deals one hand, not a run). **?** lists them. Desktop is one media query on the pointers, not the width, so phones,
tablets and touchscreen laptops get none of it. The letters use the drills' `KeyBadge`;
no hint lines. Logic in `lib/tableKeys.ts`.

## Components inventory

- Menu: `Home`, `VenueArt` (image with SVG fallback).
- Onboarding/profile: `onboarding/firstSeat` (no screen: a first visit is dealt straight in),
  `AvatarEditor` (shared), `ProfileDialog`,
  `ChipsDialog` (award collection), `StatsDialog` (lifetime stats + the Roll graph).
- Settings: `SettingsDialog` (card-back picker + profile backup/restore).
- Table: `Table`, `ActionBar` (fold / check·call / bet·raise + sizer with ½·¾·Pot·Max),
  `table/keys` (the keyboard and its list), `HandHistoryDialog` (last-hand timeline).
- Primitives: `PlayerAvatar`, `PlayingCard`, `CardBack`, `CountUp`, `AwardChip`, `KeyBadge`,
  `RollGraph` (hand-rolled smoothed SVG area chart; its `LineGraph` core also draws the
  drill rating over spots answered, and the report's sparklines via `profile/DrillRating`), `ThemeToggle`,
  shadcn `ui/button`, `ui/dialog`.

## Adding UI — checklist

1. Use theme tokens (see the golden rule).
2. `tabular-nums` for any animating number.
3. Fire an appropriate `sound.play(...)` cue on meaningful actions.
4. Prefer Framer Motion for enter/exit and value transitions; keep it subtle.
5. Respect the brand: flat, one accent, no `$`, no casino textures.
