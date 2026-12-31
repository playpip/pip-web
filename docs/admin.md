# The admin panel

`/game/admin`: Team Pip's numbers on one page (Will, 2026-12-07), since 2026-12-16 a
second tab, **[Players](#players)**, for reports, bad names and looking an account up, and
since 2026-12-17 a third, **[Financials](#financials)**, for what Pip costs and makes. The
sidebar shows **Admin** to a signed-in player with the Team Pip badge and to nobody else.

## Who may look

Team Pip is the `team` badge in `player_badges` ([social.md](./social.md) → Badges), given by
hand. There is no second list of staff. To add someone:

```sql
insert into player_badges (user_id, badge)
select user_id, 'team' from player_profiles where handle = '…';
```

The page ships in every build, because the site is a static export. The numbers do not: both
places they come from check the badge on the server and refuse without it. Hiding the link
(`useTeam`, from the badge on your own profile) is a courtesy, not the lock.

## Where the numbers come from

| Part of the page | From |
|---|---|
| Accounts, retention, members, play, rating, friends, email, reports | `admin_metrics(days)` in `20261207180000_admin.sql` (replaced by `20261219120000_admin_members_paying.sql`), called straight from the page |
| Traffic | Umami, through the `admin-stats` Edge Function |
| Google Search, Bing | Search Console and Bing Webmaster Tools, through `admin-stats` |
| Revenue, subscriptions started and ended, lifetime sales | Stripe, through `admin-stats`, by the `project = pip` tag |
| The apps' share of monthly recurring revenue | RevenueCat, through `admin-stats` (`stores`): the price each live store member pays |
| App Store | App Store Connect analytics reports (downloads, store views), through `admin-stats` |
| X | Our posts from the last 30 days, through `admin-stats` |
| Hands played, rooms opened | The room server's `GET /hands` and `GET /rooms-opened` |

Code: `src/lib/admin/api.ts`, `src/components/admin/`, `supabase/functions/admin-stats/`.

Things to know when reading it:

- **Days are UTC.** The period buttons (7, 30, 90 days, 1 year) scope everything except X,
  whose window is fixed at 30 days.
- **"Seen" is an account's latest sign-in, profile sync, kept game or rating submit**
  (`admin_last_seen`). Active accounts and retention are both read from it. Retention is
  "seen again that many days after joining, or later", so a cohort's figure can only rise.
- **Play starts on 2026-11-27**, when games began to be kept on accounts
  ([games.md](./games.md)). Guests are only in the all-time hands count and in Umami.
- **`memberships` keeps no history**, so when members joined and left comes from Stripe.
  App Store and Play Store members are in the member counts and in monthly recurring revenue
  (what they pay, before the store's cut, as Stripe's figure is before its fee), and not in
  "Subscriptions started" or "Paid through Stripe", which are Stripe's alone. A sandbox or
  TestFlight purchase is a member and no revenue; the tile says how many.
- **"Subscriptions paid" on the Overview** is "Paid through Stripe" and "Paid in the apps"
  together, in pounds at the same rates as recurring revenue.
- **"Paid in the apps" is the money and not the monthly worth**: a yearly plan counts its whole
  price on the day it was paid, before the store's cut, where recurring revenue counts a
  twelfth a month. RevenueCat gives only the first and latest payment, so renewals between
  them are counted back at the latest price (`storePayments` in `admin-stats/stores.ts`).
- **A member is somebody paying.** A `memberships` row [given by the team](#giving-a-membership) has `source = 'stripe'`
  and no Stripe customer; it is live in the app and in none of the member figures. The
  Members tile says how many there are ("granted, not counted"), so the count on the page
  matches what Stripe and the stores bill (`20261219120000_admin_members_paying.sql`).
- **Monthly recurring revenue is one figure in pounds, and an estimate** ("≈") when members
  pay in more than one currency. It converts at `ratePerGbp` in `src/config/membership.ts`,
  the rates the prices were set from, not today's. The Money tile lists the real amounts per
  currency under it. A currency with no rate there stays as its own figure beside the pounds.
- **Search Console ends three days back**: the last days are still filling in.

## The outside sources

`admin-stats` reads each service with its own secret and skips the ones that are not set; the
page then says which secret is missing. They are the same keys the CMO's Monday export uses
(`cmo/data/pull-exports.mjs`), set a second time here:

```bash
supabase secrets set UMAMI_API_KEY=…
supabase secrets set GSC_SERVICE_ACCOUNT_JSON="$(cat service-account.json)"
supabase secrets set BING_WEBMASTER_API_KEY=…
supabase secrets set ASC_PRIVATE_KEY="$(cat AuthKey_XXXX.p8)" ASC_KEY_ID=… ASC_ISSUER_ID=…
supabase secrets set X_API_KEY=… X_API_SECRET=… X_ACCESS_TOKEN=… X_ACCESS_SECRET=…
```

Stripe and the stores need nothing new: `STRIPE_SECRET_KEY` is already there for billing and
`REVENUECAT_SECRET_KEY` for `revenuecat-webhook`. If that key may
not read invoices, "Paid through Stripe" says so and the rest still shows.

Answers are kept in `admin_cache` so a page load does not call six services: half an hour for
Umami and Stripe, six hours for search and the App Store, twelve for X. **Refresh** skips the
cache for everything but X, which bills per post read.

The keys are the ones the CMO's export already holds as GitHub secrets on `playpip/cmo`. The
`admin-secrets.yaml` workflow there copies them across in one run; it needs a
`SUPABASE_ACCESS_TOKEN` secret on that repo.

**The App Store numbers are Apple's Analytics Reports, not the Sales summary**, which has come back
"no sales" for every day since launch. Apple drops rows under its privacy threshold, so the counts
are floors. Each daily report is read from Apple once and kept in `admin_cache` (keys `asc:…`).

## The weekly export

The CMO reads the same numbers as a file. Her Monday pull (`cmo/data/pull-exports.mjs`) posts to
`admin-stats` with the header `x-export-key`, and gets back what `admin_metrics()` returns, less the
list of player reports, plus the Stripe and store entries. It lands in `cmo/data/admin/<date>.json`.

The key is `ADMIN_EXPORT_KEY`, set on the function and as a secret on `playpip/cmo`. It reads
totals and nothing else. The function asks `admin_metrics()` as the service role, which `is_team()`
also says yes to. Because that caller has no token, the function runs with `verify_jwt = false` and
checks every caller itself.

## Players

The second tab (Will, 2026-12-16). Code: `src/lib/admin/players.ts`,
`src/components/admin/PlayersView.tsx`, `supabase/migrations/20261216120000_admin_moderation.sql`.

- **Look up** an account by handle, name, email or account id. The name is looked for in the
  three places one is held: the profile, the leaderboard row and the synced profile.
- **Names to look at**: every account whose name, handle or bio the word filter
  (`pip_text_ok`, [social.md](./social.md)) refuses, with a **Flag** button. The filter guards
  the name on a profile, but **the leaderboard and the tables take the name the device syncs,
  which nothing checks**. This list is how those are found. A name the filter does not know
  will not be on it: look the account up and flag it by hand, and add the word to the filter.
- **Reports**, open or dealt with, each with **Close**.
- **One account's page**: when it joined and was last seen, games and hands, rating,
  membership, reports and blocks both ways (who reported and blocked them, and whom they
  reported and blocked), what it is called in each place, and the record of what the team did.

### A flagged account is hidden, not banned

One flag, `player_profiles.flagged`: the one three reports in a week already set. Flagged means:

| Where | What happens |
|---|---|
| Leaderboard | Off it. Two triggers keep `ratings.flagged` in step, whoever set the flag |
| Search, Suggested, profile page, inboxes, games | Gone, as before ([social.md](./social.md)) |
| Open tables list | A table it hosts is not listed, and its friends are not told (`rooms/src/index.ts`) |
| At any table, and in quick match | It sits as "Player", with no rating or flair (`seatCard` in `rooms/src/rating.ts`) |

The player can still sign in, play, and join a room by its code. They are not told.
**Unflag** clears the profile and the rating together. Three people reporting a profile in a
week flags it again, so close its open reports first.

### The other actions

| Action | What it does |
|---|---|
| Close reports | One, or every open one about an account |
| Clear bio | Empties it |
| Reset handle | Gives the profile the next free `player_<n>` |
| Suspend | Sets `auth.users.banned_until`: no sign-in and no refreshed session, so every device is out within the hour. Also flags. Refused for a Team Pip account |
| Lift suspension | Clears the ban only. The account stays flagged until unflagged |

Every action is written to `admin_actions` with who did it and an optional note, and shows
on the account's page. The room server's part needs deploying (`pnpm rooms:deploy`, or the
push to `main`) before a flag reaches the tables.

### Giving a membership

The **Membership** panel on an account's page (Will, 2026-12-31;
`supabase/migrations/20261231120000_admin_grant_membership.sql`): a month, a year or for life,
with an optional note, or end one that was given.

- **A month or a year on top of a given membership is added to its end.**
- **It ends by itself.** The row keeps `status = 'active'`, so it is written with
  `cancel_at_period_end`, and every reader takes such a row past its date as over. A new reader
  of `memberships` has to do the same.
- **A paid membership is never touched**, nor one whose payment is being retried: both are
  refused. Once a given one has ended the player can join as anybody can. While it is running,
  checkout says they are already a member.
- **Nobody is told.** Tell the player yourself. Settings and /membership say it is a gift from
  Team Pip, with no Manage button.
- `memberships.granted` is generated (`source = 'stripe'` and no Stripe customer), so nothing
  writes it. A given membership is in none of the member figures or in `lifetime_count()`.
- Each one is in the account's record, as every other action is.

There is no rename: the name comes from the player's device and would be sent again.

## Financials

The third tab (Will, 2026-12-17). Code: `src/lib/admin/finance.ts` (network),
`src/lib/admin/financeMaths.ts` (the sums, tested in `tests/adminFinance.test.ts`),
`src/components/admin/FinanceView.tsx`, `supabase/migrations/20261217120000_admin_finance.sql`.

What Pip costs to run, and any income besides subscriptions, are **typed in by the team and
kept in `finance_lines`**. Subscriptions are read from Stripe and the apps. A line is a cost or income, in pounds,
with a name, an optional category and note, and one of three timings:

| Timing | Counts |
|---|---|
| Monthly | In full every month, from its first month to its last |
| Yearly | A twelfth every month, from its first month to its last, not all at once when paid |
| One-off | In full, in its own month |

A line with no last month is still running. To stop a cost, give it a last month; deleting
it takes it out of the past months too.

Things to know when reading it:

- **Pounds only.** A bill in another currency goes in as what left the bank in pounds.
- **Months are UTC**, as the rest of the page is, and the table shows the last twelve.
- **Running costs** are the monthly and yearly cost lines live this month. One-offs, such as
  an ad, are in the month table and in "by category" and not in running costs.
- **Income in the month table is money, in the month it was paid** (Will, 2026-12-30): what
  members paid plus the income lines, a yearly plan in full when it was bought, and profit is
  that less every cost. A twelfth a month is only in "Recurring revenue".
- **Stripe's part is what reached the balance**: pounds, after Stripe's fee, less refunds in the
  month they were given (`stripeNet` in `admin-stats/history.ts`). If any payment cannot be read
  that way (the key needs to read payment intents, charges and balance transactions), all of
  Stripe is counted before fees at `ratePerGbp`, and the note over the table says which it is.
- **The apps' part is an estimate**: the price paid, from RevenueCat, at `ratePerGbp`, less the
  30% the store keeps (`afterStoreCut` in `financeMaths.ts`; change it there if the rate does).
  Apple's daily Sales summary lists no subscriptions, so it cannot be used. Its own figures are
  its monthly financial reports, not read yet.
- **Do not record subscription payouts as an income line**: they would count twice.
  **Lifetime sales are not in the table by themselves**; record those as one-off income.
- **An app member who has since moved to Stripe** is only in the months Stripe knows of:
  `memberships` keeps one source per account.
- **"Recurring revenue" and "Left after running costs" are the live figure**: the same monthly recurring revenue the Numbers tab shows (Stripe and the
  apps, before their fees, at `ratePerGbp`), so both are estimates ("≈"). A currency with no
  rate, or the apps not answering, is left out and the tile says not every source is counted.

The table has no policies: `admin_finance()`, `admin_finance_save(id, line)` and
`admin_finance_delete(id)` read and write it, and each refuses a caller without the badge.
There is no record of who changed what beyond `created_by` on the line.

## Deploying

```bash
supabase db push                       # is_team, admin_metrics, admin_cache, the Players and Financials functions
supabase functions deploy admin-stats
supabase functions deploy checkout stripe-webhook send-emails   # know when a given membership is over
```

## Adding a number

- From the database: add it to `admin_metrics` in a new migration, to `Metrics` in
  `src/lib/admin/api.ts`, and to `AdminView`. Totals only: the one list the function
  returns is open player reports, by handle. Anything about one player belongs in the
  Players functions instead, which the weekly export never calls.
- From a new service: add a source to `SOURCES` in `admin-stats` with the secrets it needs and
  how long its answer keeps, its shape to `Sources`, and a section wrapped in `From`.
