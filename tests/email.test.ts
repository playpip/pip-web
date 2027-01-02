import { readFileSync } from 'node:fs'
import test from 'ava'
import { BONUS_DAYS, MILESTONES, PICK_DAYS, rewardFor, yourTable } from '@/lib/dailyReward'
import { VENUES } from '@/config/venues'
import { dailyNumber as appDailyNumber } from '@/lib/daily'
// The pure half of the email Edge Functions. Deno imports it as `email.ts`;
// here it is imported without the extension, which tsx resolves the same way.
import {
  DIGEST_HOUR_UTC,
  type Facts,
  type PrefsRow,
  REMINDER_HOUR_UTC,
  addDays,
  dailyNumber,
  dueKind,
  listUnsubscribeHeaders,
  liveStreak,
  parseToken,
  readFacts,
  readStreak,
  render,
  renderAccountWelcome,
  sameSecret,
  snapshotOf,
  streakAtRisk,
  weekOf,
  LADDER_RUNGS,
  BONUS_DAYS as EMAIL_BONUS_DAYS,
  PICK_DAYS as EMAIL_PICK_DAYS,
  STREAK_ITEMS,
  chips,
  tableBuyIn,
  rewardChips,
  streakLapsed,
} from '../supabase/functions/_shared/email'

const TOKEN = '3f2b8c1e-9d4a-4e6b-8a7c-1d2e3f4a5b6c'
/** Wednesday 7 October 2026. */
const WED = '2026-10-07'
/** Monday 12 October 2026. */
const MON = '2026-10-12'
const at = (day: string, hour: number) => new Date(`${day}T${String(hour).padStart(2, '0')}:05:00Z`)

const row = (over: Partial<PrefsRow> = {}): PrefsRow => ({
  user_id: 'u1',
  weekly_digest: true,
  daily_reminder: true,
  unsubscribe_token: TOKEN,
  created_at: '2026-09-01T00:00:00Z',
  last_sent_welcome: '2026-09-01T01:00:00Z',
  last_sent_reminder: null,
  last_sent_digest: null,
  digest_snapshot: null,
  ...over,
})

const facts = (over: Partial<Facts> = {}): Facts => ({
  roll: 12_400,
  lastPlayed: null,
  streak: { current: 3, best: 3 },
  counters: { hands: 500, tournaments: 40, wins: 6 },
  ...over,
})

// --- dates ---------------------------------------------------------------

test('the Daily number matches the app’s, so an email never names the wrong deal', (t) => {
  for (const day of ['2026-07-16', '2026-07-17', WED, '2027-01-01', '2028-02-29']) {
    t.is(dailyNumber(day), appDailyNumber(day), day)
  }
  t.is(dailyNumber('2026-07-16'), 1)
})

test('addDays crosses months and years', (t) => {
  t.is(addDays('2026-10-01', -1), '2026-09-30')
  t.is(addDays('2026-12-31', 1), '2027-01-01')
})

// --- reading the profile -------------------------------------------------

test('readFacts takes what the profile holds and nothing it does not', (t) => {
  const f = readFacts({
    roll: 9_000,
    streak: { current: 4, best: 9, lastDate: '2026-10-06' },
    stats: { handsPlayed: 10, tournamentsEntered: 2, tournamentsWon: 1, handsWon: 4 },
  })
  t.deepEqual(f, {
    roll: 9_000,
    lastPlayed: '2026-10-06',
    streak: { current: 4, best: 9 },
    tableBuyIn: 100,
    counters: { hands: 10, tournaments: 2, wins: 1 },
  })
})

test('readFacts never throws on a strange blob', (t) => {
  for (const state of [null, undefined, 3, 'x', [], { roll: 'lots' }, { daily: { date: 7 } }]) {
    const f = readFacts(state)
    t.is(f.roll, null)
    t.is(f.lastPlayed, null)
  }
  t.is(readFacts({ stats: { handsPlayed: 1 } }).counters, null, 'half the counters is none')
  t.is(readFacts({ roll: -5 }).roll, null)
})

test("readStreak reads the profile's streak", (t) => {
  t.deepEqual(readStreak({ streak: { current: 4, best: 9, lastDate: WED } }), {
    current: 4,
    best: 9,
  })
  t.deepEqual(readStreak({ streak: { current: 3 } }), { current: 3, best: null })
})

test('no streak in the profile means no streak, never a guessed one', (t) => {
  t.is(readStreak({}), null)
  t.is(readStreak({ streak: { lastDate: WED } }), null)
  t.is(readStreak({ streak: 'long' }), null)
  t.is(readStreak(null), null)
})

test('a streak is only said while it is alive', (t) => {
  const s = { current: 5, best: 5 }
  t.is(liveStreak(facts({ streak: s, lastPlayed: WED }), WED), 5)
  t.is(liveStreak(facts({ streak: s, lastPlayed: '2026-10-06' }), WED), 5)
  t.is(liveStreak(facts({ streak: s, lastPlayed: '2026-10-05' }), WED), null, 'already broken')
  t.is(liveStreak(facts({ streak: { current: 0, best: 3 }, lastPlayed: WED }), WED), null)
})

// --- who is due what -----------------------------------------------------

test('at risk means a hand yesterday and none yet today', (t) => {
  t.true(streakAtRisk(facts({ lastPlayed: '2026-10-06' }), WED))
  t.false(streakAtRisk(facts({ lastPlayed: WED }), WED), 'already played today')
  t.false(streakAtRisk(facts({ lastPlayed: '2026-10-05' }), WED), 'missed yesterday')
  t.false(streakAtRisk(facts({ lastPlayed: null }), WED), 'never played')
  t.false(streakAtRisk(facts({ lastPlayed: '2026-10-06', streak: null }), WED), 'no streak')
})

test('the reminder goes once, from the evening, to someone who asked', (t) => {
  const f = facts({ lastPlayed: '2026-10-06' })
  t.is(dueKind(row(), f, at(WED, REMINDER_HOUR_UTC)), 'reminder')
  t.is(dueKind(row(), f, at(WED, REMINDER_HOUR_UTC - 1)), null, 'too early')
  t.is(dueKind(row({ daily_reminder: false }), f, at(WED, 20)), null, 'not asked for')
  t.is(
    dueKind(row({ last_sent_reminder: `${WED}T18:05:00Z` }), f, at(WED, 19)),
    null,
    'already sent today',
  )
  t.is(
    dueKind(row({ last_sent_reminder: '2026-10-06T18:05:00Z' }), f, at(WED, 19)),
    'reminder',
    'yesterday’s send does not count',
  )
  t.is(dueKind(row(), facts({ lastPlayed: WED }), at(WED, 20)), null, 'played today')
})

test('the summary goes on Monday from the morning, once', (t) => {
  t.is(dueKind(row(), facts(), at(MON, DIGEST_HOUR_UTC)), 'digest')
  t.is(dueKind(row(), facts(), at(MON, DIGEST_HOUR_UTC - 1)), null)
  t.is(dueKind(row(), facts(), at(WED, 12)), null, 'not Monday')
  t.is(dueKind(row({ weekly_digest: false }), facts(), at(MON, 12)), null)
  t.is(dueKind(row({ last_sent_digest: `${MON}T09:05:00Z` }), facts(), at(MON, 12)), null)
})

test('one email a day at most, whatever the kinds', (t) => {
  const f = facts({ lastPlayed: '2026-10-11' })
  // Monday morning sent the summary; Monday evening's reminder waits.
  t.is(dueKind(row({ last_sent_digest: `${MON}T09:05:00Z` }), f, at(MON, 19)), null)
  // A welcome today holds everything else until tomorrow.
  t.is(
    dueKind(
      row({ created_at: `${MON}T08:00:00Z`, last_sent_welcome: `${MON}T08:05:00Z` }),
      f,
      at(MON, 19),
    ),
    null,
  )
})

test('a welcome follows a fresh opt-in, and only a fresh one', (t) => {
  const fresh = row({ created_at: `${WED}T10:00:00Z`, last_sent_welcome: null })
  t.is(dueKind(fresh, null, at(WED, 11)), 'welcome', 'no profile is fine for a welcome')
  t.is(dueKind({ ...fresh, created_at: '2026-09-01T00:00:00Z' }, null, at(WED, 11)), null)
  t.is(
    dueKind({ ...fresh, weekly_digest: false, daily_reminder: false }, null, at(WED, 11)),
    null,
    'both switches off',
  )
})

test('no synced profile, nothing to say', (t) => {
  t.is(dueKind(row(), null, at(MON, 12)), null)
  t.is(dueKind(row(), null, at(WED, 20)), null)
})

// --- the weekly numbers --------------------------------------------------

test('the week is the difference from the last snapshot', (t) => {
  const then = new Date('2026-10-05T09:05:00Z')
  const snap = snapshotOf(facts({ roll: 10_000 }), then)
  const now = facts({ roll: 12_400, counters: { hands: 640, tournaments: 46, wins: 8 } })
  t.deepEqual(weekOf(now, snap, at(MON, 9)), {
    label: 'This week',
    played: { hands: 140, tournaments: 6, wins: 2 },
    rollChange: 2_400,
    ratingChange: null,
  })
})

test('a reset in between drops the counts rather than reporting negatives', (t) => {
  const snap = snapshotOf(facts(), new Date('2026-10-05T09:05:00Z'))
  const week = weekOf(
    facts({ roll: 1_000, counters: { hands: 3, tournaments: 0, wins: 0 } }),
    snap,
    at(MON, 9),
  )
  t.is(week?.played, null)
  t.is(week?.rollChange, 1_000 - 12_400)
})

test('no snapshot, no week', (t) => {
  t.is(weekOf(facts(), null, at(MON, 9)), null)
  t.is(weekOf(facts(), { at: 'never' }, at(MON, 9)), null)
})

test('an older snapshot is labelled with its date', (t) => {
  const snap = snapshotOf(facts(), new Date('2026-09-21T09:05:00Z'))
  t.is(weekOf(facts(), snap, at(MON, 9))?.label, 'Since 21 September')
})

// --- rendering -----------------------------------------------------------

const prefs = { weekly_digest: true, daily_reminder: true, digest_snapshot: null }
const unsubscribeUrl = `https://playpip.io/unsubscribe?token=${TOKEN}`

test('the reminder names today’s Daily and links to the Daily', (t) => {
  const email = render({
    kind: 'reminder',
    now: at(WED, 18),
    facts: facts({ lastPlayed: '2026-10-06', streak: { current: 5, best: 5 } }),
    prefs,
    unsubscribeUrl,
  })
  t.is(email.subject, 'Your day 6 reward is waiting')
  t.regex(email.text, /Your streak is 5 days\./)
  t.regex(email.text, /Daily, #\d+, is free/)
  t.regex(email.html, /href="https:\/\/playpip\.io\/game"/)
  t.true(email.text.includes(unsubscribeUrl))
  t.true(email.html.includes(unsubscribeUrl))
})

test('the summary says only what it can read', (t) => {
  const first = render({ kind: 'digest', now: at(MON, 9), facts: facts(), prefs, unsubscribeUrl })
  t.regex(first.text, /Your Roll: 12,400 chips\./)
  t.notRegex(first.text, /This week/, 'no snapshot, so no weekly numbers')
  t.notRegex(first.text, /streak/i)
  t.regex(first.text, new RegExp(`Today's Daily is #${appDailyNumber(MON)}\\.`))

  const later = render({
    kind: 'digest',
    now: at(MON, 9),
    facts: facts({
      roll: 12_400,
      counters: { hands: 501, tournaments: 41, wins: 6 },
      lastPlayed: MON,
      streak: { current: 3, best: 7 },
    }),
    prefs: {
      ...prefs,
      digest_snapshot: snapshotOf(facts({ roll: 12_500 }), new Date('2026-10-05T09:05:00Z')),
    },
    unsubscribeUrl,
  })
  t.regex(later.text, /This week: 1 hand, 1 tournament, 0 wins\./)
  t.regex(later.text, /Your Roll: 12,400 chips, down 100 chips\./)
  t.regex(later.text, /Streak: 3 days\./)
})

test('no currency symbol ever sits next to a chip count', (t) => {
  const email = render({ kind: 'digest', now: at(MON, 9), facts: facts(), prefs, unsubscribeUrl })
  t.notRegex(email.text, /[$£€¥]/)
  t.notRegex(email.html, /[$£€¥]/)
})

test('the welcome lists only what was turned on', (t) => {
  const one = render({
    kind: 'welcome',
    now: at(WED, 10),
    facts: null,
    prefs: { ...prefs, weekly_digest: false },
    unsubscribeUrl,
  })
  t.regex(one.text, /A reminder at 18:00 UTC/)
  t.notRegex(one.text, /summary/)
})

test('every email is dark, has a plain-text twin, and says how to stop it', (t) => {
  for (const kind of ['welcome', 'reminder', 'digest'] as const) {
    const email = render({
      kind,
      now: at(MON, 19),
      facts: facts({ lastPlayed: '2026-10-11' }),
      prefs,
      unsubscribeUrl,
    })
    t.regex(email.html, /<meta name="color-scheme" content="dark">/, kind)
    t.regex(email.text, /Unsubscribe: https:\/\/playpip\.io\/unsubscribe\?token=/, kind)
    t.notRegex(email.text, /<[a-z]/i, `${kind}: HTML in the plain text`)
    t.true(email.subject.length > 0 && email.subject.length < 60, kind)
  }
})

// --- unsubscribe ---------------------------------------------------------

test('one-click unsubscribe headers follow RFC 8058', (t) => {
  const h = listUnsubscribeHeaders('https://x.supabase.co/functions/v1/unsubscribe', TOKEN)
  t.is(h['List-Unsubscribe'], `<https://x.supabase.co/functions/v1/unsubscribe?token=${TOKEN}>`)
  t.is(h['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click')
})

test('only a uuid is a token', (t) => {
  t.is(parseToken(TOKEN.toUpperCase()), TOKEN)
  t.is(parseToken(` ${TOKEN} `), TOKEN)
  for (const bad of [null, undefined, '', 'abc', `${TOKEN}x`, "' or 1=1 --"]) {
    t.is(parseToken(bad), null, String(bad))
  }
})

test('the cron secret must match exactly', (t) => {
  t.true(sameSecret('s3cret-value', 's3cret-value'))
  t.false(sameSecret('s3cret-valu', 's3cret-value'))
  t.false(sameSecret('s3cret-valuex', 's3cret-value'))
  t.false(sameSecret('', 's3cret-value'))
  t.false(sameSecret(null, 's3cret-value'))
  t.false(sameSecret('anything', ''))
})

// --- the plumbing, read as source ----------------------------------------
//
// The functions are Deno and cannot run here. What can be checked is the
// handful of lines whose absence would make them unsafe.

const code = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf-8')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/^\s*\/\/.*$/gm, ' ')

test('send-emails refuses anyone without the cron secret', (t) => {
  const send = code('supabase/functions/send-emails/index.ts')
  const config = readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf-8')
  t.regex(config, /\[functions\.send-emails\]\s*verify_jwt = false/)
  t.regex(config, /\[functions\.unsubscribe\]\s*verify_jwt = false/)
  const check = send.indexOf("sameSecret(req.headers.get('x-cron-secret'), CRON_SECRET)")
  t.true(check > 0, 'the secret is not checked')
  t.true(check < send.indexOf('await optedIn()'), 'something is read before the secret is checked')
})

test('send-emails claims the day before it sends, and only sends what it claimed', (t) => {
  const send = code('supabase/functions/send-emails/index.ts')
  const claimAt = send.indexOf('await claim(')
  const sendAt = send.indexOf('await sendBatch(')
  t.true(claimAt > 0 && sendAt > claimAt)
  t.regex(send, /batch\.filter\(\(d\) => claimed\.has\(d\.row\.user_id\)\)/)
  t.regex(send, /'Idempotency-Key': key/)
  t.regex(send, /headers: listUnsubscribeHeaders\(/, 'an email without one-click unsubscribe')
})

test('the account welcome is claimed before it is sent, and taken back if it is not', (t) => {
  const send = code('supabase/functions/send-emails/index.ts')
  const body = send.slice(send.indexOf('async function sendAccountWelcomes('))
  const claimAt = body.indexOf(".from('account_welcomes')")
  const sendAt = body.indexOf('await sendBatch(')
  t.true(claimAt > 0 && sendAt > claimAt, 'sent before the row that stops a second one')
  t.regex(body, /ignoreDuplicates: true/, 'two runs at once could both claim an account')
  t.regex(body, /allowed\.filter\(\(a\) => tokens\.has\(a\.user_id\)\)/)
  t.true(body.indexOf('.delete()') > sendAt, 'a failed send keeps its claim, so it never retries')
  t.regex(body, /headers: listUnsubscribeHeaders\(/, 'an email without one-click unsubscribe')
  // One email a day in all: whoever got it today is passed over for the rest.
  t.regex(send, /if \(welcomed\.has\(row\.user_id\)\) continue/)
})

test('unsubscribe can only switch email off', (t) => {
  const unsub = code('supabase/functions/unsubscribe/index.ts')
  t.regex(unsub, /\.update\(\{ weekly_digest: false, daily_reminder: false \}\)/)
  t.notRegex(unsub, /: true/, 'something in unsubscribe turns a switch on')
  t.regex(unsub, /\.eq\('unsubscribe_token', token\)/)
})

// --- the table -----------------------------------------------------------

test('email_prefs: own row only, switches only, gone with the account', (t) => {
  const sql = readFileSync(
    new URL('../supabase/migrations/20261007090000_email_prefs.sql', import.meta.url),
    'utf-8',
  ).replace(/^\s*--.*$/gm, ' ')
  t.regex(sql, /user_id\s+uuid primary key references auth\.users on delete cascade/)
  t.regex(sql, /alter table public\.email_prefs enable row level security/)
  t.regex(sql, /weekly_digest\s+boolean not null default false/, 'opt-in means off by default')
  t.regex(sql, /daily_reminder\s+boolean not null default false/, 'opt-in means off by default')
  // A player who could write their own last_sent_* could be emailed twice;
  // one who could write the snapshot could make the summary say anything.
  t.regex(sql, /revoke insert, update, delete on public\.email_prefs from authenticated/)
  t.regex(
    sql,
    /grant update \(user_id, weekly_digest, daily_reminder\) on public\.email_prefs to authenticated/,
  )
  t.regex(
    sql,
    /grant insert \(user_id, weekly_digest, daily_reminder\) on public\.email_prefs to authenticated/,
  )
  t.regex(sql, /revoke all on public\.email_prefs from anon/)
})

// --- the daily reward in the reminder --------------------------------------

test("the email's reward sum is the app's, for every day and table", (t) => {
  for (const venue of VENUES) {
    for (let day = 1; day <= 30; day++) {
      for (const member of [false, true]) {
        t.is(rewardChips(day, venue.buyIn, member), rewardFor(day, venue.buyIn, member).chips)
      }
    }
  }
})

test("the email's ladder is the app's, and finds the same table", (t) => {
  t.deepEqual(
    LADDER_RUNGS,
    VENUES.map((v) => ({ id: v.id, buyIn: v.buyIn })),
  )
  const records = { garage: { won: 2 }, pub: { won: 1 } }
  t.is(tableBuyIn(records), yourTable(records).buyIn)
  t.is(tableBuyIn(null), yourTable({}).buyIn)
  for (let n = 0; n <= VENUES.length; n++) {
    const won = Object.fromEntries(VENUES.slice(0, n).map((v) => [v.id, { won: 1 }]))
    t.is(tableBuyIn(won), yourTable(won).buyIn, `${n} won`)
  }
})

test('the email names the same streak items on the same days as the app', (t) => {
  t.deepEqual(
    STREAK_ITEMS.map((i) => i.day),
    MILESTONES.map((m) => m.day),
  )
  for (const [i, m] of MILESTONES.entries()) {
    t.true(STREAK_ITEMS[i].name.toLowerCase().includes(m.name.toLowerCase()), m.id)
  }
})

test("the email's pick days and bonus days are the app's", (t) => {
  t.deepEqual([...EMAIL_PICK_DAYS], [...PICK_DAYS])
  t.deepEqual(EMAIL_BONUS_DAYS, BONUS_DAYS)
})

test("the reminder says what tomorrow's claim pays, and what a member gets", (t) => {
  const email = render({
    kind: 'reminder',
    now: at(WED, 18),
    facts: facts({ lastPlayed: '2026-10-06', streak: { current: 5, best: 5 }, tableBuyIn: 300 }),
    prefs,
    unsubscribeUrl,
  })
  t.true(email.text.includes(`Today's reward is ${chips(rewardFor(6, 300, false).chips)}.`))
  t.true(email.text.includes(`Members get ${chips(rewardFor(6, 300, true).chips)}.`))
  t.regex(email.text, /On day 7, 1 day from now, you pick one of three things to keep/)
})

test("a member's reminder says their doubled reward and no upsell", (t) => {
  const email = render({
    kind: 'reminder',
    now: at(WED, 18),
    facts: facts({
      lastPlayed: '2026-10-06',
      streak: { current: 6, best: 6 },
      tableBuyIn: 300,
      member: true,
    }),
    prefs,
    unsubscribeUrl,
  })
  t.true(email.text.includes(`Today's reward is ${chips(rewardFor(7, 300, true).chips)}.`))
  t.notRegex(email.text, /Members get/)
  // Day 7 is a pick of three, so the email says there is a choice.
  t.regex(email.text, /you pick one of three things to keep/)
})

test('the day after a streak ends, one email offers day 1', (t) => {
  const lapsed = facts({ lastPlayed: '2026-10-05', streak: { current: 9, best: 9 } })
  t.true(streakLapsed(lapsed, WED))
  t.false(streakLapsed(lapsed, '2026-10-09'), 'only on the first day after')
  t.false(streakLapsed(facts({ lastPlayed: '2026-10-05', streak: { current: 1, best: 1 } }), WED))
  t.is(dueKind(row(), lapsed, at(WED, REMINDER_HOUR_UTC)), 'reminder')
  const email = render({ kind: 'reminder', now: at(WED, 18), facts: lapsed, prefs, unsubscribeUrl })
  t.is(email.subject, 'Start a new streak today')
  t.regex(email.text, /Your 9-day streak ended at midnight/)
})

// --- the account welcome ----------------------------------------------------

test('the account welcome says the account exists, and sells nothing', (t) => {
  const url = 'https://playpip.io/unsubscribe?token=abc'
  const email = renderAccountWelcome(url)
  t.is(email.subject, 'Your Pip account is ready')
  // It is the one email sent without being asked for, so it says so and
  // carries the way to refuse anything further.
  t.regex(email.text, /only email you will get unless you ask for more/)
  t.true(email.text.includes(`Unsubscribe: ${url}`))
  t.true(email.html.includes(url))
  t.regex(email.text, /to make sure nothing else is ever sent/)
  // An account notice, not a pitch: nothing about the membership or a price.
  for (const body of [email.text, email.html]) {
    t.notRegex(body, /member|£|\$|price|upgrade|offer/i)
  }
  // The other emails' foot points at switches this player has not turned on.
  t.notRegex(email.text, /turn it off in Pip/)
  t.deepEqual(renderAccountWelcome(url), email, 'same link, same bytes')
})

test('the opted-in emails keep their own foot', (t) => {
  const email = render({
    kind: 'welcome',
    now: new Date('2026-12-21T10:00:00Z'),
    facts: null,
    prefs: { weekly_digest: true, daily_reminder: true, digest_snapshot: null },
    unsubscribeUrl: 'https://playpip.io/unsubscribe?token=abc',
  })
  t.regex(email.text, /Or turn it off in Pip, under Settings → Notifications\./)
  t.regex(email.html, /Unsubscribe<\/a>, or turn it off in Pip under Settings → Notifications\./)
})

// --- the Monday summary, rewritten 2026-12-20 --------------------------------

const lastMonday = new Date('2026-10-05T09:05:00Z')

test('the summary leads with the rating, its move and the place on the board', (t) => {
  const before = snapshotOf(facts({ rating: { value: 1380, place: null, of: null } }), lastMonday)
  const email = render({
    kind: 'digest',
    now: at(MON, 9),
    facts: facts({
      counters: { hands: 540, tournaments: 42, wins: 7 },
      rating: { value: 1412, place: 14, of: 212 },
    }),
    prefs: { ...prefs, digest_snapshot: before },
    unsubscribeUrl,
  })
  t.regex(email.text, /Your Pip Rating: 1,412, up 32 this week\./)
  t.regex(email.text, /You are 14th of 212 on the leaderboard\./)
  t.true(
    email.text.indexOf('Your Pip Rating') < email.text.indexOf('Your Roll'),
    'the Roll leads again',
  )
  // Hidden, flagged or provisional: the rating is said, the place is not.
  const offBoard = render({
    kind: 'digest',
    now: at(MON, 9),
    facts: facts({ rating: { value: 1412, place: null, of: null } }),
    prefs,
    unsubscribeUrl,
  })
  t.regex(offBoard.text, /Your Pip Rating: 1,412\./)
  t.notRegex(offBoard.text, /leaderboard/)
  // No rating read, no rating line.
  t.notRegex(
    render({ kind: 'digest', now: at(MON, 9), facts: facts(), prefs, unsubscribeUrl }).text,
    /Rating/,
  )
})

test('a member with games kept this week is sent to review them', (t) => {
  const member = render({
    kind: 'digest',
    now: at(MON, 9),
    facts: facts({ member: true, gamesToReview: 3 }),
    prefs,
    unsubscribeUrl,
  })
  t.regex(member.text, /3 games from this week are ready to review\./)
  t.regex(member.text, /Review your week: https:\/\/playpip\.io\/game\/games/)
  // Not a member: the same count says nothing, and the button stays the Daily.
  const free = render({
    kind: 'digest',
    now: at(MON, 9),
    facts: facts({ member: false, gamesToReview: 3 }),
    prefs,
    unsubscribeUrl,
  })
  t.notRegex(free.text, /review/i)
  t.regex(free.text, /Play today's Daily/)
})

test('a quiet week is said once, in a sentence, and not sent again', (t) => {
  const same = facts()
  const played = snapshotOf(same, lastMonday)
  const quiet = render({
    kind: 'digest',
    now: at(MON, 9),
    facts: same,
    prefs: { ...prefs, digest_snapshot: played },
    unsubscribeUrl,
  })
  t.regex(quiet.text, /You did not play this week\. Everything is where you left it\./)
  t.notRegex(quiet.text, /no hands played/)
  t.regex(quiet.subject, /^Today's Daily is #\d+$/)

  // That summary stores a quiet snapshot; the Monday after, still nothing played.
  const stored = snapshotOf(same, at(MON, 9), played)
  t.true(stored.quiet)
  const next = new Date('2026-10-19T09:05:00Z')
  t.is(dueKind(row({ digest_snapshot: stored, daily_reminder: false }), same, next), null)
  // One hand since, and the summary is back.
  const back = facts({
    counters: { hands: (same.counters?.hands ?? 0) + 1, tournaments: 40, wins: 6 },
  })
  t.is(dueKind(row({ digest_snapshot: stored, daily_reminder: false }), back, next), 'digest')
  // A week with play in it is never stored as quiet.
  t.false(snapshotOf(back, next, stored).quiet)
})
