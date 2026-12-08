# The admin panel

`/game/admin`: Team Pip's numbers on one page (Will, 2026-12-07). The sidebar shows
**Admin** to a signed-in player with the Team Pip badge and to nobody else.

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
| Accounts, retention, members, play, rating, friends, email, reports | `admin_metrics(days)` in `20261207180000_admin.sql`, called straight from the page |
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
  "Subscriptions started" or "Subscriptions paid", which are Stripe's alone. A sandbox or
  TestFlight purchase is a member and no revenue; the tile says how many.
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
not read invoices, "Subscriptions paid" says so and the rest still shows.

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

## Deploying

```bash
supabase db push                       # is_team, admin_metrics, admin_cache
supabase functions deploy admin-stats
```

## Adding a number

- From the database: add it to `admin_metrics` in a new migration, to `Metrics` in
  `src/lib/admin/api.ts`, and to `AdminView`. Totals only: the one list the function
  returns is open player reports, by handle.
- From a new service: add a source to `SOURCES` in `admin-stats` with the secrets it needs and
  how long its answer keeps, its shape to `Sources`, and a section wrapped in `From`.
