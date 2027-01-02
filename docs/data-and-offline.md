# Data, portability & offline

Pip needs **no account and has no game server**. Your progress is a single persisted
profile that lives in the browser on the device you play on. This doc covers how that
data is kept safe, how you move it between devices without an account, and how the app
works offline and updates itself.

There is also an **optional** account purely for cross-device sync, off unless the player
turns it on. It sits on top of everything here and reuses the same envelope. See
[sync.md](./sync.md); the paths below work identically whether or not anyone uses it.

See also: persistence shape lives in [`store/profile.ts`](../src/store/profile.ts);
the deploy/release side is in [development.md](./development.md#deploy--releases).

## What's stored, and where

- **`profile` (persisted).** Everything that survives a session — name, avatar,
  Roll, peak Roll, stats, per-venue records, per-cast reads, awards, cosmetics.
  Zustand `persist` → `localStorage` under `pip.profile`, **versioned** with a
  `migrate` hook so the format can evolve without wiping progress. Change its shape
  → bump `PERSIST_VERSION` and add a migrate branch.
- **Live table snapshot (transient).** The in-progress hand is snapshotted to
  `localStorage` (`game.ts`) at each deal/hand-end so a refresh resumes the table.
  Not part of a backup — it's scratch state for the current sit-down.

- **Hand archive (IndexedDB).** Every finished hand at a reviewed table, cut down
  for export, in the `pip-hands` database (`lib/handArchive.ts`). It grows without
  a cap, is not part of a backup and is not synced: the exported file is the copy
  to keep. See [review.md](./review.md#exporting-the-hands).

The profile is the durable data. The hand archive is the one other thing that
cannot be rebuilt; everything else is derivable.

## Keeping local storage durable

`localStorage` is the right tool for a single-player app that needs no account, but it can
be evicted under storage pressure or by aggressive privacy settings. Two defences,
both wired in `AppBoot`:

- **`navigator.storage.persist()`** on boot — asks the browser to mark our storage
  persistent so it isn't evicted. Honoured by Chrome/Firefox.
- **Install the PWA.** On iOS the real protection against Safari's 7-day
  script-storage eviction is an installed web app — which is also why `manifest.ts`
  exists and the app is installable.

## The Android install row

There is no Play listing, so on Android the installed app is the PWA. Chrome offers it through
`beforeinstallprompt`; `INSTALL_BOOT_SCRIPT` (inline in the root layout, so it runs before
hydration) calls `preventDefault`, which stops Chrome's own mini-infobar from appearing mid-hand,
keeps the event on `window.__pipInstall`, and counts one visit per tab session in
`localStorage` (`pip.install.visits`). `components/InstallBanner.tsx`, mounted in the root
layout, draws a row in the style of Safari's Smart App Banner (icon, "Pip: Poker", "Add Pip to
your home screen", Install, close) and Install calls `prompt()` on the saved event.

It shows only when all of these hold: Android user agent, not in the store app (`inApp()`),
not already installed (`display-mode: standalone`, `appinstalled`), from the second visit, never
closed and never answered (`pip.install.dismissedAt`: closed is for good), and on an allowed
route (the landing page, `/game`, `/learn`, `/blog`, and the other reading pages). It is an allowlist in
`lib/installBanner.ts`, so tables, drills, lessons and the welcome steps never show it. iPhone
gets Safari's own banner instead (see `itunes` in `app/layout.tsx`). Events are listed in
[membership.md](./membership.md).

## Moving a profile between devices

Since no account is needed to play, the player gets explicit, low-friction ways to
carry their data without one. All three paths share **one envelope format and one validator** in
[`lib/backup.ts`](../src/lib/backup.ts) (`buildEnvelope` → `validateEnvelope`), so a
bad file, paste, or scan is rejected identically and **nothing touches the profile
until it fully validates** (atomic restore, then reload so `migrate` runs).

| Path | Carries | Good for | Where |
|------|---------|----------|-------|
| **Copy data / Paste** | Full profile, lossless | Same-person, any size | [`lib/transfer.ts`](../src/lib/transfer.ts) |
| **QR code** | Trimmed profile (identity + cosmetics) | Scan-to-phone, no typing | `profileQrUrl` + `ImportHandler` |
| **Back up to a file** | Full profile, lossless | Cold storage / archival | `exportProfile` / `readBackup` |

All of this lives in the "Move to another device" section of
[`SettingsDialog`](../src/components/settings/SettingsDialog.tsx).

### Code (copy / paste)

`transfer.ts` gzip-compresses the envelope (via `CompressionStream`, with a raw
base64url fallback) and base64url-encodes it behind a `pip1:`/`pip0:` prefix. A
full profile with 300-point Roll history is ~6–7 KB of JSON → a ~2 KB code. Copy
puts it on the clipboard; **Paste a code** decodes and offers the restore.

### QR (scan to phone)

A full profile is too dense for a reliably-scannable QR (~2 KB), so the QR path
carries a **trimmed** envelope — the `TRIMMED_KEYS` subset: identity (name, avatar,
Roll, peak Roll) and unlocks (awards, owned, cosmetics), **not** the heavy
history/stats. That encodes into a `~/game?p=<code>` deep link of a few hundred
chars — comfortable for a QR.

`QrCode.tsx` renders it; scanning opens the app, and `ImportHandler` (mounted on the
lobby, `/game`) reads the `p` param, offers the restore, and strips the param so a
refresh can't replay it. Detailed stats stay on the origin device — the copy/paste
code is the lossless option for everything.

> **A restore overwrites the whole profile on the target device** (the trimmed
> paths merge over defaults, so unlisted fields reset). The confirm step says so.

> **Convention exception:** `QrCode.tsx` uses a fixed white card (`bg-white`),
> against the theme-tokens-only rule in [design.md](./design.md). A QR is functional
> imagery that phone cameras want as dark-on-light; theme tokens wouldn't survive
> the camera. It's the one deliberate exception, commented in the file.

## Offline (the service worker)

The whole game is client-side, so after the first visit Pip is fully playable
offline, including tables, drills and lessons the player has never opened.
`public/sw.js` is a small, hand-rolled shell — no build-tool coupling:

- **Install:** the worker fetches the **precache list**, the app's routes and
  assets (below).
- **Navigations:** network-first, falling back to that page's cached copy offline,
  and to the shell (`/`) for a page this device has never held.
- **Route payloads** (`<route>.txt`, what Next's router fetches to move between
  screens): network-first, falling back to the cached copy.
- **Hashed/static assets** (`/_next/static`, icons, venue art): cache-first.
- **Everything else:** straight to the network.
- **404s are never cached** (the `response.ok` guards), so a deploy-window 404 can't
  become an asset forever.

### The precache list

Caching only what a player has already loaded leaves a hole exactly where it hurts:
the venue they first sit down at on a plane. So the worker fetches the app up front.

`scripts/precache-list.mjs` chooses the files and `scripts/stamp-sw.mjs` writes the
list into `out/sw.js` after `next build` (chunk names are hashed per build, so it
cannot be written by hand). `pnpm build` prints the count and size; it is about 540
files and 21 MB on the device, roughly half that to download (measured 2027-01-02).

- **In:** every app route (`/`, `/game/**`, `/play/**`, `/hand`, `/daily`, `/stats`,
  `/settings`, `/tutorial`, `/welcome`, `/membership`, `/credits`) as its page and its
  one route payload; all of `/_next/static`; venue, menu and badge art.
- **Out:** the blog, the guides and the marketing pages, the store screenshots and
  the landing video. They stay cache-on-visit. A first visit should not download
  them unasked, and nobody needs them at a table.
- **Also out:** the per-segment prefetch payloads (`<route>/__next.*.txt`). They
  repeat `<route>.txt` in pieces; offline a prefetch simply misses and the router
  fetches the one payload that is cached.

A new app route needs its prefix added to `APP_ROUTES` in `precache-list.mjs`, or it
works offline only once visited.

Three properties worth keeping:

- **It can't fail the install.** Only the shell is required, as before. A file that
  doesn't arrive is skipped, so a worker with gaps still installs.
- **It resumes.** A run skips what the cache already holds, and every app open
  checks for gaps, so a first visit that was closed early finishes on the next one.
- **An update is whole before it is offered.** The install waits for the list, so
  "new version → Reload" appears once the new build is fully on the device.

Network features stay network features offline: multiplayer, sync (it retries on
reconnect, see [sync.md](./sync.md)), the leaderboard and checkout.

The worker is registered in production only, from `useServiceWorkerUpdate`
(see [development.md](./development.md#versioning--cache-busting) for the update flow
and cache-busting).

## Loading & launch screen

Two layers cover "the app is loading", so the player never stares at a blank frame:

- **Native launch screen (installed PWA).** The OS composes one from `manifest.ts`
  — `background_color` (`#0a0a0b`) + the app icon + name. Free, shown before our
  code runs.
- **In-app splash (`Splash.tsx`).** Shown during the brief gap before the app
  hydrates, and while a venue table settles — it replaces the old blank
  `min-h-dvh` placeholders on `/game` (the PWA start URL), `/hand`, and the table.
  It's **deliberately JS-free** (markup + a CSS `animate-pulse`, the brand chip on a
  themed surface), so it's baked into the prerendered HTML and paints instantly,
  even before the bundle loads. `useHydrated` (an external-store gate) then flips to
  the real UI with no hydration mismatch.

Like the QR card, the chip mark uses the brand's fixed palette (it matches
`app/icon.svg`) — the accepted brand-mark exception to theme-tokens-only; the
surrounding surface uses tokens so it reads in both themes.
