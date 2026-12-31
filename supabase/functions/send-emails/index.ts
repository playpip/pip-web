// Send whatever opt-in email is due right now. Called hourly by pg_cron.
//
// POST with header `x-cron-secret: <CRON_SECRET>` → a JSON report of what was
// sent. Body `{ "dry": true }` reports who is due and sends nothing; a dry run
// may also pass `"now": "<ISO time>"` to ask "who would be due then".
//
// Deployed with JWT verification off (supabase/config.toml), because pg_cron
// holds no player's token. The shared secret is the lock instead: without it
// this endpoint would be a public "email every player" button.
//
// Who gets what is decided in ../_shared/email.ts, which is pure and tested
// (tests/email.test.ts). This file is only the plumbing around it:
//
//   1. read every `email_prefs` row with a switch on, and those players'
//      synced profiles;
//   2. ask `dueKind` what each one is due;
//   3. per kind, in batches of up to 100: **claim** the day by stamping
//      `last_sent_<kind>` where it is not already today's, send the claimed
//      ones through Resend's batch API, and put the stamps back if Resend
//      refuses. The claim is what makes a re-run, or two runs at once, send
//      nothing twice.
//
// Secrets (`supabase secrets set`, never committed): CRON_SECRET,
// RESEND_API_KEY, and optionally EMAIL_ALLOWLIST (comma-separated addresses;
// when set, nobody else is sent anything, which is how to test against the live
// project with one inbox). See docs/email.md.

import { admin, env, UNSUBSCRIBE_FUNCTION_URL } from '../_shared/service.ts'
import {
  ACCOUNT_WELCOME_WAIT_MS,
  ACCOUNT_WELCOME_WINDOW_MS,
  FROM,
  REPLY_TO,
  SENT_COLUMN,
  dayKey,
  dueKind,
  type Facts,
  type Kind,
  listUnsubscribeHeaders,
  type PrefsRow,
  readFacts,
  render,
  renderAccountWelcome,
  sameSecret,
  snapshotOf,
  unsubscribePageUrl,
} from '../_shared/email.ts'

const CRON_SECRET = env('CRON_SECRET')
const RESEND_API_KEY = env('RESEND_API_KEY')
const ALLOWLIST = (() => {
  const raw = Deno.env.get('EMAIL_ALLOWLIST')?.trim()
  if (!raw) return null
  return new Set(
    raw
      .split(',')
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean),
  )
})()

/** Resend's batch endpoint takes at most 100 emails a request. */
const BATCH = 100
const PAGE = 1000
const PROFILE_CHUNK = 100
const KINDS: Kind[] = ['welcome', 'reminder', 'digest']

const PREFS_COLUMNS =
  'user_id, weekly_digest, daily_reminder, unsubscribe_token, created_at, last_sent_welcome, last_sent_reminder, last_sent_digest, digest_snapshot'

interface Due {
  row: PrefsRow
  facts: Facts | null
  kind: Kind
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

/** `fn` over `items`, at most `limit` at a time, in order. */
async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}

/** Every row with at least one switch on. */
async function optedIn(): Promise<PrefsRow[]> {
  const rows: PrefsRow[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from('email_prefs')
      .select(PREFS_COLUMNS)
      .or('weekly_digest.eq.true,daily_reminder.eq.true')
      .order('user_id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...((data ?? []) as PrefsRow[]))
    if (!data || data.length < PAGE) return rows
  }
}

/** What each player's synced profile says. A player with no profile is absent. */
async function factsFor(ids: string[]): Promise<Map<string, Facts>> {
  const out = new Map<string, Facts>()
  for (const chunk of chunks(ids, PROFILE_CHUNK)) {
    const { data, error } = await admin
      .from('profiles')
      .select('user_id, state')
      .in('user_id', chunk)
    if (error) throw error
    for (const row of data ?? []) out.set(row.user_id as string, readFacts(row.state))
    // Members get double the daily reward, and the reminder says what they get.
    const { data: members, error: memberError } = await admin
      .from('memberships')
      .select('user_id, status, current_period_end, cancel_at_period_end')
      .in('user_id', chunk)
    if (memberError) throw memberError
    for (const row of members ?? []) {
      const facts = out.get(row.user_id as string)
      // Set to end and past its date is over, whatever the status says: a
      // membership given for a time ends this way (docs/admin.md).
      const over =
        row.cancel_at_period_end === true &&
        typeof row.current_period_end === 'string' &&
        Date.parse(row.current_period_end) <= Date.now()
      if (facts) facts.member = ['active', 'trialing'].includes(row.status as string) && !over
    }
  }
  return out
}

/** Past this many rated decisions a rating is on the board (lib/rating/maths). */
const BOARD_DECISIONS = 50

/**
 * What the Monday summary says beyond the profile: the Pip Rating and the
 * place on the board, and for a member the games kept this week. Read only
 * for the players a summary is about to go to. A read that fails leaves its
 * line out rather than failing the email.
 */
async function addDigestFacts(due: Due[], now: Date): Promise<void> {
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString()
  await mapLimit(due, 5, async (d) => {
    const facts = d.facts
    if (!facts) return
    const { data: mine } = await admin
      .from('ratings')
      .select('rating, rated_decisions, hidden, flagged')
      .eq('user_id', d.row.user_id)
      .maybeSingle()
    if (mine && typeof mine.rating === 'number') {
      const value = Math.round(mine.rating)
      let place: number | null = null
      let of: number | null = null
      if (!mine.hidden && !mine.flagged && (mine.rated_decisions as number) >= BOARD_DECISIONS) {
        const board = () =>
          admin
            .from('ratings')
            .select('user_id', { count: 'exact', head: true })
            .eq('hidden', false)
            .eq('flagged', false)
            .gte('rated_decisions', BOARD_DECISIONS)
        const [above, all] = await Promise.all([board().gt('rating', mine.rating), board()])
        if (above.count !== null && all.count !== null && !above.error && !all.error) {
          place = above.count + 1
          of = all.count
        }
      }
      facts.rating = { value, place, of }
    }
    if (facts.member) {
      const { count, error } = await admin
        .from('games')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', d.row.user_id)
        .gte('ended_at', weekAgo)
      facts.gamesToReview = error ? null : count
    }
  })
}

/** The account's email address, from Auth. Null for a deleted or address-less user. */
async function addressOf(userId: string): Promise<string | null> {
  const { data, error } = await admin.auth.admin.getUserById(userId)
  if (error || !data.user?.email) return null
  return data.user.email
}

/**
 * Stamp today's send on every row in `ids` that has not had this kind today,
 * and return the ids that were stamped. Only those are sent to.
 */
async function claim(kind: Kind, ids: string[], now: Date): Promise<Set<string>> {
  const column = SENT_COLUMN[kind]
  const { data, error } = await admin
    .from('email_prefs')
    .update({ [column]: now.toISOString() })
    .in('user_id', ids)
    .or(`${column}.is.null,${column}.lt.${dayKey(now)}`)
    .select('user_id')
  if (error) throw error
  return new Set((data ?? []).map((r) => r.user_id as string))
}

/** Undo a claim, for sends that did not happen. */
async function release(kind: Kind, rows: PrefsRow[]): Promise<void> {
  const column = SENT_COLUMN[kind]
  await mapLimit(rows, 10, async (row) => {
    const { error } = await admin
      .from('email_prefs')
      .update({ [column]: row[column] })
      .eq('user_id', row.user_id)
    if (error) console.error(`send-emails: releasing ${kind} for ${row.user_id} failed:`, error)
  })
}

async function idempotencyKey(kind: Kind, now: Date, ids: string[]): Promise<string> {
  const bytes = new TextEncoder().encode([...ids].sort().join(','))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hex = [...digest].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `pip-${kind}-${dayKey(now)}-${hex.slice(0, 32)}`
}

interface Message {
  from: string
  reply_to: string
  to: string[]
  subject: string
  html: string
  text: string
  headers: Record<string, string>
  tags: { name: string; value: string }[]
}

/** One request to Resend's batch API. True when Resend accepted all of it. */
async function sendBatch(messages: Message[], key: string): Promise<boolean> {
  const res = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify(messages),
  })
  if (res.ok) return true
  // The status and Resend's own words, never the addresses.
  console.error(`send-emails: Resend answered ${res.status}: ${(await res.text()).slice(0, 500)}`)
  return false
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  if (!sameSecret(req.headers.get('x-cron-secret'), CRON_SECRET)) {
    return json({ error: 'forbidden' }, 401)
  }

  const body = (await req.json().catch(() => ({}))) as { dry?: unknown; now?: unknown }
  const dry = body.dry === true
  // A pretend clock only on a dry run. A real send at a pretend hour would
  // email the wrong people, and stamp the wrong day as done.
  const now =
    dry && typeof body.now === 'string' && !Number.isNaN(Date.parse(body.now))
      ? new Date(body.now)
      : new Date()

  let rows: PrefsRow[]
  let facts: Map<string, Facts>
  let accounts: NewAccount[]
  let welcomed: Set<string>
  try {
    rows = await optedIn()
    facts = await factsFor(rows.map((r) => r.user_id))
    accounts = await newAccounts(now)
    welcomed = await welcomedToday(now)
  } catch (err) {
    console.error('send-emails: reading prefs or profiles failed:', err)
    return json({ error: 'read-failed' }, 500)
  }

  const due: Due[] = []
  for (const row of rows) {
    // One email a day in all: an account welcome today holds everything else.
    if (welcomed.has(row.user_id)) continue
    const f = facts.get(row.user_id) ?? null
    const kind = dueKind(row, f, now)
    if (kind) due.push({ row, facts: f, kind })
  }

  // The summary's extra lines, only for the players it is going to. After
  // `dueKind`, so nothing here changes who is due.
  await addDigestFacts(
    due.filter((d) => d.kind === 'digest'),
    now,
  ).catch((err) => console.error('send-emails: reading ratings or games failed:', err))

  const dueCounts = Object.fromEntries(
    KINDS.map((k) => [k, due.filter((d) => d.kind === k).length]),
  )
  if (dry) {
    return json({
      dry: true,
      now: now.toISOString(),
      considered: rows.length,
      due: { ...dueCounts, 'account-welcome': accounts.length },
      players: [
        ...due.map((d) => ({ user_id: d.row.user_id, kind: d.kind })),
        ...accounts.map((a) => ({ user_id: a.user_id, kind: 'account-welcome' })),
      ],
    })
  }

  const report = {
    considered: rows.length,
    due: { ...dueCounts, 'account-welcome': accounts.length },
    sent: 0,
    skipped: 0,
    failed: 0,
  }

  for (const kind of KINDS) {
    for (const batch of chunks(
      due.filter((d) => d.kind === kind),
      BATCH,
    )) {
      let claimed: Set<string>
      try {
        claimed = await claim(
          kind,
          batch.map((d) => d.row.user_id),
          now,
        )
      } catch (err) {
        console.error(`send-emails: claiming ${kind} failed:`, err)
        report.failed += batch.length
        continue
      }

      const mine = batch.filter((d) => claimed.has(d.row.user_id))
      const addresses = await mapLimit(mine, 10, (d) => addressOf(d.row.user_id))

      const sending: Due[] = []
      const messages: Message[] = []
      const unsent: PrefsRow[] = []
      mine.forEach((d, i) => {
        const to = addresses[i]
        if (!to || (ALLOWLIST && !ALLOWLIST.has(to.toLowerCase()))) {
          unsent.push(d.row)
          return
        }
        const token = d.row.unsubscribe_token
        const email = render({
          kind,
          now,
          facts: d.facts,
          prefs: d.row,
          unsubscribeUrl: unsubscribePageUrl(token),
        })
        sending.push(d)
        messages.push({
          from: FROM,
          reply_to: REPLY_TO,
          to: [to],
          subject: email.subject,
          html: email.html,
          text: email.text,
          headers: listUnsubscribeHeaders(UNSUBSCRIBE_FUNCTION_URL, token),
          tags: [{ name: 'kind', value: kind }],
        })
      })

      // Skipped players get their stamp back, so lifting the allowlist (or an
      // address arriving) lets them be sent to later the same day.
      if (unsent.length) await release(kind, unsent)
      report.skipped += unsent.length + (batch.length - mine.length)
      if (!messages.length) continue

      const key = await idempotencyKey(
        kind,
        now,
        sending.map((d) => d.row.user_id),
      )
      const ok = await sendBatch(messages, key).catch((err) => {
        console.error('send-emails: Resend request failed:', err)
        return false
      })
      if (!ok) {
        await release(
          kind,
          sending.map((d) => d.row),
        )
        report.failed += sending.length
        continue
      }
      report.sent += sending.length

      // The next summary subtracts from what this one (or the welcome) saw.
      if (kind !== 'reminder') {
        await mapLimit(
          sending.filter((d) => d.facts),
          10,
          async (d) => {
            const { error } = await admin
              .from('email_prefs')
              .update({
                digest_snapshot: snapshotOf(d.facts as Facts, now, d.row.digest_snapshot),
              })
              .eq('user_id', d.row.user_id)
            if (error) console.error(`send-emails: snapshot for ${d.row.user_id} failed:`, error)
          },
        )
      }
    }
  }

  const welcomes = await sendAccountWelcomes(accounts, now)
  report.sent += welcomes.sent
  report.skipped += welcomes.skipped
  report.failed += welcomes.failed

  console.log(`send-emails: ${JSON.stringify(report)}`)
  return json(report)
})

// --- the account welcome ---------------------------------------------------
//
// One email when an account is made, to a player who has not answered about
// email (docs/email.md rule 1; 20261220180000_account_welcome.sql). It has no
// `email_prefs` row to stamp, so its claim is the `account_welcomes` row
// itself: inserted before the send, taken back if the send does not happen.

interface NewAccount {
  user_id: string
  email: string
}

/** Accounts due the welcome right now. */
async function newAccounts(now: Date): Promise<NewAccount[]> {
  const { data, error } = await admin.rpc('account_welcomes_due', {
    p_since: new Date(now.getTime() - ACCOUNT_WELCOME_WINDOW_MS).toISOString(),
    p_until: new Date(now.getTime() - ACCOUNT_WELCOME_WAIT_MS).toISOString(),
  })
  if (error) throw error
  return (data ?? []) as NewAccount[]
}

/** Players sent an account welcome today, who are owed nothing else today. */
async function welcomedToday(now: Date): Promise<Set<string>> {
  const { data, error } = await admin
    .from('account_welcomes')
    .select('user_id')
    .gte('sent_at', `${dayKey(now)}T00:00:00Z`)
  if (error) throw error
  return new Set((data ?? []).map((r) => r.user_id as string))
}

async function sendAccountWelcomes(
  accounts: NewAccount[],
  now: Date,
): Promise<{ sent: number; skipped: number; failed: number }> {
  const out = { sent: 0, skipped: 0, failed: 0 }
  for (const batch of chunks(accounts, BATCH)) {
    const allowed = batch.filter((a) => !ALLOWLIST || ALLOWLIST.has(a.email.toLowerCase()))
    out.skipped += batch.length - allowed.length
    if (!allowed.length) continue

    // The claim: a row per account. Two runs at once race on the primary key,
    // and only the rows this run inserted come back.
    const { data, error } = await admin
      .from('account_welcomes')
      .upsert(
        allowed.map((a) => ({ user_id: a.user_id, sent_at: now.toISOString() })),
        { onConflict: 'user_id', ignoreDuplicates: true },
      )
      .select('user_id, unsubscribe_token')
    if (error) {
      console.error('send-emails: claiming account welcomes failed:', error)
      out.failed += allowed.length
      continue
    }
    const tokens = new Map(
      (data ?? []).map((r) => [r.user_id as string, r.unsubscribe_token as string]),
    )
    const mine = allowed.filter((a) => tokens.has(a.user_id))
    out.skipped += allowed.length - mine.length
    if (!mine.length) continue

    const messages: Message[] = mine.map((a) => {
      const token = tokens.get(a.user_id) as string
      const email = renderAccountWelcome(unsubscribePageUrl(token))
      return {
        from: FROM,
        reply_to: REPLY_TO,
        to: [a.email],
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: listUnsubscribeHeaders(UNSUBSCRIBE_FUNCTION_URL, token),
        tags: [{ name: 'kind', value: 'account-welcome' }],
      }
    })
    const ids = mine.map((a) => a.user_id)
    const key = `pip-account-welcome-${(await idempotencyKey('welcome', now, ids)).slice(-32)}`
    const ok = await sendBatch(messages, key).catch((err) => {
      console.error('send-emails: Resend request failed:', err)
      return false
    })
    if (ok) {
      out.sent += mine.length
      continue
    }
    // Not sent: take the rows back, so the next hour tries again.
    const { error: undo } = await admin.from('account_welcomes').delete().in('user_id', ids)
    if (undo) console.error('send-emails: releasing account welcomes failed:', undo)
    out.failed += mine.length
  }
  return out
}
