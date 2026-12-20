# Email (opt-in)

Pip sends these kinds of email. All but the last go only to a signed-in player who asked for them:

| Kind | When | What it says |
|------|------|--------------|
| **Streak reminder** | From 18:00 UTC, on a day the player has not played or claimed yet, if they did the day before | The streak, what today's daily reward pays (and a member's double, or what members get), the next streak item, today's Daily number, a link to `/game` |
| **Streak ended** (a reminder) | From 18:00 UTC, the day after a streak of 2+ days ended | That it ended, that earned items stay, day 1's reward, a link to `/game`. True on one day only, so sent once |
| **Weekly summary** | Mondays from 09:00 UTC. Not sent after a summary that already reported no hands, until a hand is played | The Pip Rating and its move since the last summary, the place on the leaderboard (only for a player the board shows), hands / tournaments / wins, the Roll and its change, the streak if alive, for a member the games kept that week, today's Daily number, one link (a member with games goes to `/game/games`, everyone else to the Daily) |
| **Welcome** | Within the hour of a first opt-in (rows created in the last 2 days with no welcome sent) | Which of the two they turned on, and how to stop them |
| **Account welcome** | Within the hour of an account being made, to a player with no `email_prefs` row; never after two days, never twice | That the account is ready and what it keeps, that this is the only email unless they ask for more, and a button to Settings |

Password-reset email is separate: Supabase Auth sends it through Resend's SMTP, as before.

The code: `supabase/migrations/20261007090000_email_prefs.sql`, `supabase/functions/send-emails`,
`supabase/functions/unsubscribe`, the pure logic in `supabase/functions/_shared/email.ts`
(tested by `tests/email.test.ts`), the schedule in `supabase/cron/send-emails.sql`, the switches
in `src/lib/email/prefs.ts`, `src/store/emailPrefs.ts`, Settings → Notifications (`settings/EmailSection`), the box in
`AccountDialog`, and the page at `/unsubscribe`.

## The rules the build keeps

1. **Opt-in only, bar one.** Both switches default to off. The box at sign-up is unticked. Nothing in the
   app turns a switch on except the player. An account that has never answered (no row) is
   asked once per device on Home (`menu/LobbyEmail`, 2026-12-20): two buttons, and either
   answer puts the card away for good. It exists because the box is only on the sign-up form,
   and "Continue with Google" from the sign-in form makes an account without showing it.

   **The one exception is the account welcome** (Will, 2026-12-20): a single email when an
   account is made, saying it exists and where the switches are. It is an account notice, not
   a pitch (no offer, no price, nothing about the membership; `tests/email.test.ts` holds it
   to that), it is sent once and never followed up, and its unsubscribe link writes an
   `email_prefs` row with both switches off. `account_welcomes` records that it went
   (`20261220180000_account_welcome.sql`); the sender waits ten minutes after sign-up so a
   ticked box, which gets the opt-in welcome instead, has landed first.
2. **At most one email per player per UTC day**, whatever the kinds. A welcome or a Monday
   summary holds that day's reminder, and an account welcome holds everything else that day.
3. **Never invent a number.** Every figure is read from the synced `profiles.state`, or
   subtracted from the snapshot the last summary stored. A figure that cannot be read leaves its
   line out. The first summary after a welcome-less opt-in has no weekly numbers because there is
   nothing to subtract from, and says so by not saying them.
4. **Every email carries both unsubscribes**: a link at the foot (to `playpip.io/unsubscribe`,
   a page with a button) and RFC 8058 one-click headers (`List-Unsubscribe` +
   `List-Unsubscribe-Post`) that post straight to the `unsubscribe` function. Either turns off
   both switches without a sign-in.
5. **No tracking.** No open pixel, no rewritten links. Keep open and click tracking **off** on
   the Resend domain; /privacy says we do not track opens or clicks.

## The Monday summary (rewritten 2026-12-20)

It used to lead with the Roll, tell a player who had not played "This week: no hands played",
and send a member the same email as everybody else. Now:

- **It leads with what moved**: the Pip Rating and which way it went since the last summary
  (the snapshot keeps the rating), then the place on the board. The rating is read from
  `ratings`; the place is counted only for a player the board shows (not hidden, not flagged,
  50 rated decisions or more).
- **A member** with games on the account from the last seven days is told how many, and the
  button goes to `/game/games`.
- **A quiet week is said once**: "You did not play this week. Everything is where you left it",
  under the subject "Today's Daily is #N". The snapshot it stores is marked `quiet`, and
  `dueKind` sends no further summary until the hand count has moved.

`addDigestFacts` in `send-emails` reads the rating and the games only for players a summary is
about to go to, after `dueKind`, so it cannot change who is due. A read that fails leaves its
line out.

**Not done:** a line from the player's own report (the report is built by app code the
functions may not import), and reminders at the player's local evening (the timezone is held
by the room server, not the database; and a reminder later than 18:00 UTC can land after the
UTC midnight the streak ends on, so west of UTC it must not move later).

## How a run works

`pg_cron` calls `send-emails` hourly at :05 with the `x-cron-secret` header. The function:

1. reads every `email_prefs` row with a switch on, and those players' `profiles.state`;
2. asks `dueKind()` what each is due at this hour;
3. per kind, in batches of up to 100: **claims** the day by stamping `last_sent_<kind>` where it
   is not already today's, sends only the claimed rows through Resend's batch API (with an
   `Idempotency-Key`), and puts the stamps back if Resend refuses;
4. for welcomes and summaries, stores the snapshot the next summary subtracts from.

So a missed hour is caught by the next one, and a doubled run (or a manual one on top of the
schedule) sends nothing twice.

**The streak.** Read by `readStreak()` from `state.streak` (`{current, best, lastDate}`, see
`src/lib/streak.ts`): consecutive UTC days with a hand played at any table. If it is missing, no
email mentions a streak, and a streak is only quoted while it is alive (last played today or
yesterday).

**"At risk".** `state.streak.lastDate` is yesterday. It depends on the player's device having
synced; hands played on a device that never got back online look unplayed.

## The table

`public.email_prefs`, one row per player who has touched a switch. RLS lets a player read, create
and change their own row. **Column grants** narrow writes to `user_id`, `weekly_digest` and
`daily_reminder`: the `last_sent_*` stamps, the snapshot and the unsubscribe token are written
only by the functions with the service role. `on delete cascade` from `auth.users` means both
delete paths (`delete_own_account()` and the `delete-account` function) take the row with the
account.

## Switching it on (Will)

Do these in order. Nothing is sent until step 6, and nobody sees a switch until step 8.

### 1. Resend

- The verified domain is `mail.playpip.io` (Auth mail uses it). Emails send from
  `hello@mail.playpip.io` with replies to `hello@playpip.io` (`FROM` and `REPLY_TO` in
  `supabase/functions/_shared/email.ts`).
- `RESEND_API_KEY` can be the same key Supabase's SMTP uses, or a separate Sending-access key
  for `mail.playpip.io` if you want to be able to revoke one without the other.
- Resend → Domains → mail.playpip.io → **open tracking off, click tracking off**.

### 2. The table

```bash
pnpm supabase:db:push:dry-run   # should list only 20261007090000_email_prefs.sql
pnpm supabase:db:push
pnpm supabase:generate-types    # replaces the hand-written email_prefs types
```

### 3. Secrets

```bash
CRON_SECRET=$(openssl rand -hex 32); echo "$CRON_SECRET"   # keep it for step 6
supabase secrets set \
  CRON_SECRET="$CRON_SECRET" \
  RESEND_API_KEY=re_xxx \
  EMAIL_ALLOWLIST=you@example.com
```

`EMAIL_ALLOWLIST` (comma-separated) means only those addresses are ever sent anything. Leave it
on until step 7. `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided by the platform.

### 4. Deploy the functions

```bash
supabase functions deploy send-emails --no-verify-jwt
supabase functions deploy unsubscribe --no-verify-jwt
```

(`supabase/config.toml` already says `verify_jwt = false` for both; the flag just makes it
explicit.)

### 5. Test with one address

Point a local build at production: in `.env.local` set the Supabase pair and
`NEXT_PUBLIC_EMAILS=on`, run `pnpm dev`, sign in with the allowlisted address, and turn on both
switches in Settings → Email. Then:

```bash
FN=https://<project-ref>.supabase.co/functions/v1

# Who is due now, sending nothing:
curl -sX POST "$FN/send-emails" -H "x-cron-secret: $CRON_SECRET" \
  -H 'content-type: application/json' -d '{"dry":true}'

# Who would be due at another time (dry runs only):
curl -sX POST "$FN/send-emails" -H "x-cron-secret: $CRON_SECRET" \
  -H 'content-type: application/json' -d '{"dry":true,"now":"2026-10-12T09:30:00Z"}'

# A real run (the welcome should arrive):
curl -sX POST "$FN/send-emails" -H "x-cron-secret: $CRON_SECRET" \
  -H 'content-type: application/json' -d '{}'
```

To see a reminder or summary on demand, in the SQL editor (your own row only):

```sql
-- clear today's stamps so the one-a-day rule lets another through
update public.email_prefs
   set last_sent_welcome = coalesce(last_sent_welcome, now() - interval '3 days'),
       last_sent_reminder = null, last_sent_digest = null
 where user_id = '<your user id>';
-- make yesterday's Daily the last one played (the next sync from a device may undo this)
update public.profiles
   set state = jsonb_set(state, '{daily,date}', to_jsonb((current_date - 1)::text))
 where user_id = '<your user id>';
```

then run the real `curl` after 18:00 UTC (reminder) or on a Monday after 09:00 UTC (summary).

Unsubscribe: press the link at the foot of the email (page → button), and check both switches
are off in Settings. One-click, as a mail provider sends it:

```bash
curl -sX POST "$FN/unsubscribe?token=<token from the email's link>" \
  -H 'content-type: application/x-www-form-urlencoded' -d 'List-Unsubscribe=One-Click'
```

### 6. Schedule it

Supabase → SQL editor: open `supabase/cron/send-emails.sql`, put the real `CRON_SECRET` into the
`vault.create_secret` line and the project ref into the URL, run it. Don't save the edited file.
Check with `select * from cron.job_run_details order by start_time desc limit 10;`.

### 7. Open it to everybody

```bash
supabase secrets unset EMAIL_ALLOWLIST
```

### 8. Show the switches

GitHub → playpip/pip-web → Settings → Secrets and variables → Actions → Variables:
`NEXT_PUBLIC_EMAILS` = `on`. The next push to `main` builds it in; Settings → Email and the box
at sign-up appear for signed-in players.

**To stop everything:** `select cron.unschedule('pip-send-emails');`. Unset `NEXT_PUBLIC_EMAILS`
to hide the switches again.

## Copy

Short and literal, like the rest of Pip (docs/brand.md). The words live in `render()` in
`_shared/email.ts`, and `tests/email.test.ts` pins what each email may and may not say. No
currency symbol ever, no streak that is not in the profile, no number that is not read.
