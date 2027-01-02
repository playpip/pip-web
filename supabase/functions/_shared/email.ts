// The pure half of Pip's email: who is due what, and what it says.
//
// **No Deno, no npm, no network in this file.** It is imported by the
// `send-emails` and `unsubscribe` Edge Functions (Deno) and by
// tests/email.test.ts (Node, AVA via tsx), so it may only use what both
// runtimes have. Anything that touches the database, the clock or Resend lives
// in the functions themselves. See docs/email.md.
//
// The rules the code keeps:
//
//   * Opt-in only. A row in `email_prefs` with a switch on is the only reason
//     anybody gets anything.
//   * At most one email per player per UTC day, whatever the kinds.
//   * Never invent a number. Every figure in an email is read from the synced
//     profile, or from the snapshot the last email stored. When a figure cannot
//     be read, the line that would hold it is left out.

export const SITE_URL = 'https://playpip.io'
export const PLAY_URL = `${SITE_URL}/play/daily`
/** The lobby, where the daily reward card is. */
export const LOBBY_URL = `${SITE_URL}/game`
/** A member's kept games, where the review opens from. */
export const GAMES_URL = `${SITE_URL}/game/games`
/** The domain verified in Resend is the `mail.` subdomain; replies go to the inbox on the root. */
export const FROM = 'Pip <hello@mail.playpip.io>'
export const REPLY_TO = 'hello@playpip.io'

/** The Daily reminder goes out from this hour (UTC), six hours before it closes. */
export const REMINDER_HOUR_UTC = 18
/** The weekly summary goes out on Mondays from this hour (UTC). */
export const DIGEST_HOUR_UTC = 9
/** `Date.getUTCDay()` for Monday. */
export const DIGEST_WEEKDAY = 1
/** A welcome is only sent for rows created this recently, so an old row never gets one. */
export const WELCOME_WINDOW_MS = 2 * 86_400_000

const DAY_MS = 86_400_000
/** Daily #1 was 16 July 2026 (UTC). Must match DAILY_EPOCH_UTC in src/lib/daily.ts. */
const DAILY_EPOCH_UTC = Date.UTC(2026, 6, 16)

// --- dates ---------------------------------------------------------------

/** The UTC day key, e.g. "2026-10-07". */
export function dayKey(at: Date): string {
  return at.toISOString().slice(0, 10)
}

/** The day key `days` after (or before, when negative) `key`. */
export function addDays(key: string, days: number): string {
  return dayKey(new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS))
}

/** Which Daily a day key is. Same sum as `dailyNumber` in src/lib/daily.ts. */
export function dailyNumber(key: string): number {
  return Math.floor((Date.parse(`${key}T00:00:00Z`) - DAILY_EPOCH_UTC) / DAY_MS) + 1
}

/** The day key of a stored timestamp, or null. */
function sentOn(at: string | null | undefined): string | null {
  if (!at) return null
  const t = Date.parse(at)
  return Number.isNaN(t) ? null : dayKey(new Date(t))
}

// --- reading the synced profile ------------------------------------------

/** The streak (days in a row with a hand played), as far as the profile says one. */
export interface Streak {
  current: number
  best: number | null
}

/** Lifetime counters from `state.stats`. */
export interface Counters {
  hands: number
  tournaments: number
  wins: number
}

/** What an email may say about a player. Every field is optional on purpose. */
export interface Facts {
  roll: number | null
  /** UTC day key of the last day they played a hand (`state.streak.lastDate`). */
  lastPlayed: string | null
  streak: Streak | null
  counters: Counters | null
  /** The buy-in at the player's table (lowest ladder rung not won): what the daily reward is counted in. */
  tableBuyIn?: number | null
  /** A live membership (`memberships.status`), read by the function, not the profile. */
  member?: boolean
  /**
   * The Pip Rating as the server holds it (`ratings`), read by the function.
   * `place` and `of` only for a player the leaderboard shows: not hidden, not
   * flagged, past the provisional count.
   */
  rating?: { value: number; place: number | null; of: number | null } | null
  /** Games kept on the account in the last week, for a member's review line. */
  gamesToReview?: number | null
}

type Obj = Record<string, unknown>

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const count = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null

/** The streak, from `state.streak` (`src/lib/streak.ts`). Null means no streak line. */
export function readStreak(state: unknown): Streak | null {
  if (!isObj(state) || !isObj(state.streak)) return null
  const current = count(state.streak.current)
  if (current === null) return null
  return { current, best: count(state.streak.best) }
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/

/** Everything an email may use, from a `profiles.state` blob. Never throws. */
export function readFacts(state: unknown): Facts {
  if (!isObj(state)) return { roll: null, lastPlayed: null, streak: null, counters: null }
  const last = isObj(state.streak) ? state.streak.lastDate : null
  const lastPlayed = typeof last === 'string' && DAY_KEY.test(last) ? last : null
  const stats = isObj(state.stats) ? state.stats : null
  const hands = stats ? count(stats.handsPlayed) : null
  const tournaments = stats ? count(stats.tournamentsEntered) : null
  const wins = stats ? count(stats.tournamentsWon) : null
  return {
    roll: count(state.roll),
    lastPlayed,
    streak: readStreak(state),
    tableBuyIn: tableBuyIn(state.venueRecords),
    counters:
      hands !== null && tournaments !== null && wins !== null ? { hands, tournaments, wins } : null,
  }
}

/**
 * The streak only if it is still alive on `today`: the last hand was today or
 * yesterday. A streak stored on a profile nobody has opened for a week is a
 * number from the past, and saying it would be saying something untrue.
 */
export function liveStreak(facts: Facts, today: string): number | null {
  if (!facts.streak || facts.streak.current < 1 || !facts.lastPlayed) return null
  if (facts.lastPlayed !== today && facts.lastPlayed !== addDays(today, -1)) return null
  return facts.streak.current
}

/**
 * Missed yesterday after a run of at least two days: the streak ended at the
 * last midnight. True on that one day only, so the email it sends is sent once.
 */
export function streakLapsed(facts: Facts, today: string): boolean {
  return facts.lastPlayed === addDays(today, -2) && (facts.streak?.current ?? 0) >= 2
}

// --- the daily reward ----------------------------------------------------
//
// A copy of src/lib/dailyReward's sums, because this file may not import the
// app. tests/email.test.ts holds the two to the same answer for every day and
// rank, so they cannot drift.

const REWARD_LADDER = [1, 1.25, 1.5, 1.75, 2, 2.5, 3]

/** The ladder's rungs in order, with their buy-ins (config/venues `VENUES`). */
export const LADDER_RUNGS: readonly { id: string; buyIn: number }[] = [
  { id: 'garage', buyIn: 100 },
  { id: 'pub', buyIn: 300 },
  { id: 'poolhall', buyIn: 750 },
  { id: 'cardroom', buyIn: 2_000 },
  { id: 'casino', buyIn: 5_000 },
  { id: 'riverboat', buyIn: 15_000 },
  { id: 'penthouse', buyIn: 40_000 },
  { id: 'montecarlo', buyIn: 100_000 },
  { id: 'vegas', buyIn: 300_000 },
  { id: 'mainevent', buyIn: 1_000_000 },
]

/**
 * The buy-in at the last rung beaten: one below the lowest not yet won (the top
 * one once all are, the bottom one before any is). `yourTable` in the app.
 */
export function tableBuyIn(venueRecords: unknown): number {
  const records = isObj(venueRecords) ? venueRecords : {}
  const won = (id: string) => {
    const r = records[id]
    return isObj(r) && typeof r.won === 'number' && r.won > 0
  }
  const next = LADDER_RUNGS.findIndex((r) => !won(r.id))
  return LADDER_RUNGS[next === -1 ? LADDER_RUNGS.length - 1 : Math.max(0, next - 1)].buyIn
}

/**
 * What the streak hands over, by the day it is earned: the app's `MILESTONES`
 * (lib/dailyReward), in its order. The three on day 7 are the pick.
 */
export const STREAK_ITEMS: readonly { day: number; name: string }[] = [
  { day: 7, name: 'the Ember ring' },
  { day: 7, name: 'The Campfire background' },
  { day: 7, name: 'The Lighthouse background' },
  { day: 12, name: 'the Gilt ring, for 3 days' },
  { day: 14, name: 'the Kindling card back' },
  { day: 18, name: 'The Harbour background' },
  { day: 21, name: 'the Regulars’ Table, where Maud plays' },
  { day: 30, name: 'the Hearth dealer button' },
  { day: 35, name: 'the Lock-In card back, for 3 days' },
  { day: 40, name: 'The Night Train background' },
  { day: 45, name: 'the Ember flair' },
  { day: 60, name: 'the Embers table finish' },
  { day: 70, name: 'the Smoke table finish, for 5 days' },
  { day: 75, name: 'The Observatory background' },
  { day: 90, name: 'the Northern Lights background' },
  { day: 100, name: 'The Hundred' },
  { day: 120, name: 'The Bridge background' },
  { day: 150, name: 'the Crackle sound pack' },
  { day: 200, name: 'the Phoenix card back' },
  { day: 220, name: 'the Comet flair' },
  { day: 250, name: 'The Balloons background' },
  { day: 300, name: 'The Picture House background' },
  { day: 365, name: 'The Year' },
]

/** The days a player chooses one thing to keep (lib/dailyReward `PICK_DAYS`). */
export const PICK_DAYS: readonly number[] = [7, 28, 56]

/** Days that pay extra buy-ins on top (lib/dailyReward `BONUS_DAYS`). */
export const BONUS_DAYS: Readonly<Record<number, number>> = {
  3: 1,
  5: 1.5,
  10: 3,
  25: 5,
  50: 10,
  180: 20,
}

/** A chip count a person would say out loud. Same rounding as the app's `roundNice`. */
function roundNice(n: number): number {
  const step = n < 100 ? 5 : n < 1_000 ? 25 : n < 10_000 ? 250 : n < 100_000 ? 2_500 : 5_000
  return Math.max(step, Math.round(n / step) * step)
}

/** The chips the daily reward pays on this streak day. Same sum as `rewardFor`. */
export function rewardChips(streakDay: number, buyIn: number, member: boolean): number {
  // Past the first week the top rate holds.
  const rate = Math.min(Math.max(1, streakDay), REWARD_LADDER.length)
  const bonus = BONUS_DAYS[streakDay] ? roundNice(buyIn * BONUS_DAYS[streakDay]) : 0
  const chips = roundNice(buyIn * REWARD_LADDER[rate - 1]) + bonus
  return member ? chips * 2 : chips
}

/** What the reward lines say about a given streak day. */
function rewardLines(facts: Facts, streakDay: number): string[] {
  const peak = facts.tableBuyIn ?? LADDER_RUNGS[0].buyIn
  const member = facts.member === true
  const lines = [`Today's reward is ${chips(rewardChips(streakDay, peak, member))}.`]
  if (!member) lines.push(`Members get ${chips(rewardChips(streakDay, peak, true))}.`)
  // A pick day is a choice, and the email does not know what is left of it, so
  // it says there is one. The things given on a day of their own are named.
  const given = STREAK_ITEMS.filter((item) => !PICK_DAYS.includes(item.day))
  if (streakDay === PICK_DAYS[0]) {
    lines.push('Claim it and you pick one of three things to keep.')
    return lines
  }
  const due = given.find((item) => item.day === streakDay)
  if (due) {
    lines.push(`Claim it and ${due.name} is yours too.`)
    return lines
  }
  const next = given.find((item) => item.day > streakDay)
  const pick = streakDay < PICK_DAYS[0] ? PICK_DAYS[0] : null
  if (pick !== null && (!next || pick < next.day)) {
    const left = pick - streakDay
    lines.push(
      `On day ${pick}, ${plural(left, 'day', 'days')} from now, you pick one of three things to keep.`,
    )
  } else if (next) {
    const left = next.day - streakDay
    lines.push(
      `${next.name[0].toUpperCase()}${next.name.slice(1)} comes on day ${next.day}, ${plural(left, 'day', 'days')} from now.`,
    )
  }
  return lines
}

// --- who is due what -----------------------------------------------------

export type Kind = 'welcome' | 'reminder' | 'digest'

/** The `email_prefs` columns the sender reads. */
export interface PrefsRow {
  user_id: string
  weekly_digest: boolean
  daily_reminder: boolean
  unsubscribe_token: string
  created_at: string
  last_sent_welcome: string | null
  last_sent_reminder: string | null
  last_sent_digest: string | null
  digest_snapshot: unknown
}

/** The column that records when each kind was last sent. */
export const SENT_COLUMN = {
  welcome: 'last_sent_welcome',
  reminder: 'last_sent_reminder',
  digest: 'last_sent_digest',
} as const satisfies Record<Kind, keyof PrefsRow>

/** Played a hand yesterday and none yet today: the streak ends at midnight UTC. */
export function streakAtRisk(facts: Facts, today: string): boolean {
  return facts.lastPlayed === addDays(today, -1) && (facts.streak?.current ?? 0) > 0
}

/**
 * What, if anything, this player is due at `now`. Null for nothing.
 *
 * `facts` is null when the player has no synced profile, which rules out the
 * reminder and the summary (there is nothing true to say) but not the welcome.
 * One email per UTC day at most: anything already sent today ends the question.
 */
export function dueKind(row: PrefsRow, facts: Facts | null, now: Date): Kind | null {
  if (!row.weekly_digest && !row.daily_reminder) return null
  const today = dayKey(now)
  const sentToday = [row.last_sent_welcome, row.last_sent_reminder, row.last_sent_digest].some(
    (at) => sentOn(at) === today,
  )
  if (sentToday) return null

  const created = Date.parse(row.created_at)
  if (
    !row.last_sent_welcome &&
    !Number.isNaN(created) &&
    now.getTime() - created < WELCOME_WINDOW_MS
  ) {
    return 'welcome'
  }
  if (!facts) return null

  if (
    row.daily_reminder &&
    now.getUTCHours() >= REMINDER_HOUR_UTC &&
    (streakAtRisk(facts, today) || streakLapsed(facts, today))
  ) {
    return 'reminder'
  }
  if (
    row.weekly_digest &&
    now.getUTCDay() === DIGEST_WEEKDAY &&
    now.getUTCHours() >= DIGEST_HOUR_UTC
  ) {
    // The last summary already said they had not played, and they still have
    // not: nothing is sent until there is a hand to report (2026-12-20).
    const last = readSnapshot(row.digest_snapshot)
    if (last?.quiet && quietSince(facts, row.digest_snapshot)) return null
    return 'digest'
  }
  return null
}

// --- the weekly numbers --------------------------------------------------

/** What the last summary (or welcome) saw, stored so the next one can subtract. */
export interface Snapshot {
  at: string
  roll: number | null
  counters: Counters | null
  /** The Pip Rating then, so the next summary can say which way it moved. */
  rating?: number | null
  /**
   * The summary this was stored by had no hands in it. A second quiet week in
   * a row is not sent (`dueKind`): one "you did not play" is news, two is a nag.
   */
  quiet?: boolean
}

/**
 * What a summary (or welcome) stores for the next one. `previous` is the
 * snapshot it was itself subtracted from, to tell a quiet week.
 */
export function snapshotOf(facts: Facts, now: Date, previous?: unknown): Snapshot {
  return {
    at: now.toISOString(),
    roll: facts.roll,
    counters: facts.counters,
    rating: facts.rating?.value ?? null,
    quiet: quietSince(facts, previous),
  }
}

/** No hand played since the snapshot. False when either side cannot say. */
export function quietSince(facts: Facts, rawSnapshot: unknown): boolean {
  const snap = readSnapshot(rawSnapshot)
  if (!snap?.counters || !facts.counters) return false
  return facts.counters.hands === snap.counters.hands
}

function readSnapshot(raw: unknown): Snapshot | null {
  if (!isObj(raw) || typeof raw.at !== 'string' || Number.isNaN(Date.parse(raw.at))) return null
  const c = isObj(raw.counters) ? raw.counters : null
  const hands = c ? count(c.hands) : null
  const tournaments = c ? count(c.tournaments) : null
  const wins = c ? count(c.wins) : null
  return {
    at: raw.at,
    roll: count(raw.roll),
    counters:
      hands !== null && tournaments !== null && wins !== null ? { hands, tournaments, wins } : null,
    rating: count(raw.rating),
    quiet: raw.quiet === true,
  }
}

/** Played since the snapshot, and the Roll's change. Each part null when unknown. */
export interface Week {
  /** "This week" or "Since 7 October". */
  label: string
  played: Counters | null
  rollChange: number | null
  /** The Pip Rating's move since the snapshot. Null when either side is unknown. */
  ratingChange: number | null
}

/**
 * The difference between now and the stored snapshot, or null when there is
 * no snapshot to subtract from.
 *
 * A counter that went down means the profile was reset in between, and a
 * difference across a reset is not a number of anything, so the played line
 * goes. The Roll moves both ways and is kept either way.
 */
export function weekOf(facts: Facts, rawSnapshot: unknown, now: Date): Week | null {
  const snap = readSnapshot(rawSnapshot)
  if (!snap) return null
  const age = now.getTime() - Date.parse(snap.at)
  const label =
    age <= 8 * DAY_MS
      ? 'This week'
      : `Since ${new Date(snap.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`

  let played: Counters | null = null
  if (facts.counters && snap.counters) {
    const hands = facts.counters.hands - snap.counters.hands
    const tournaments = facts.counters.tournaments - snap.counters.tournaments
    const wins = facts.counters.wins - snap.counters.wins
    if (hands >= 0 && tournaments >= 0 && wins >= 0) played = { hands, tournaments, wins }
  }
  const rollChange = facts.roll !== null && snap.roll !== null ? facts.roll - snap.roll : null
  const ratingChange = facts.rating && snap.rating != null ? facts.rating.value - snap.rating : null
  return { label, played, rollChange, ratingChange }
}

// --- rendering -----------------------------------------------------------

export interface Rendered {
  subject: string
  html: string
  text: string
}

export interface RenderContext {
  kind: Kind
  now: Date
  facts: Facts | null
  /** The row's prefs, so the welcome can say what was turned on. */
  prefs: Pick<PrefsRow, 'weekly_digest' | 'daily_reminder' | 'digest_snapshot'>
  /** The page link in the footer (playpip.io/unsubscribe?token=…). */
  unsubscribeUrl: string
}

export function chips(n: number): string {
  return `${Math.round(n).toLocaleString('en-GB')} ${Math.abs(n) === 1 ? 'chip' : 'chips'}`
}

const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** The body as data: short paragraphs, then one button. Rendered twice below. */
interface Body {
  subject: string
  heading: string
  lines: string[]
  button: { label: string; url: string } | null
  why: string
  /**
   * What follows the Unsubscribe link at the foot. The default points at the
   * switches; the account welcome has no switch on to turn off.
   */
  after?: string
}

/** The foot's default: where the switches are. */
const AFTER_UNSUBSCRIBE = 'or turn it off in Pip under Settings → Notifications.'

function reminderBody(ctx: RenderContext): Body {
  const today = dayKey(ctx.now)
  const no = dailyNumber(today)
  const why = 'You turned on streak reminders in Pip.'
  const button = { label: "Claim today's reward", url: LOBBY_URL }

  // The day after a streak ended: day 1 is waiting.
  if (ctx.facts && streakLapsed(ctx.facts, today)) {
    const ended = ctx.facts.streak?.current ?? 0
    return {
      subject: 'Start a new streak today',
      heading: 'Start a new streak',
      lines: [
        `Your ${ended}-day streak ended at midnight. Anything you earned on the way is still yours.`,
        ...rewardLines(ctx.facts, 1),
      ],
      button,
      why,
    }
  }

  const streak = (ctx.facts ? liveStreak(ctx.facts, today) : null) ?? 1
  return {
    subject: `Your day ${streak + 1} reward is waiting`,
    heading: `Keep your ${streak}-day streak`,
    lines: [
      `Your streak is ${plural(streak, 'day', 'days')}. Claim today's reward or play one hand before midnight UTC to keep it.`,
      ...(ctx.facts ? rewardLines(ctx.facts, streak + 1) : []),
      `Today's Daily, #${no}, is free.`,
    ],
    button,
    why,
  }
}

const ordinal = (n: number): string => {
  const tail = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n.toLocaleString('en-GB')}${tail[(v - 20) % 10] ?? tail[v] ?? tail[0]}`
}

/**
 * The Monday summary (rewritten 2026-12-20).
 *
 * It used to lead with the Roll and tell a player who had not played "This
 * week: no hands played", and a member got the same email as everybody else.
 * Now it leads with what moved: the Pip Rating and which way it went, the
 * place on the board, then the week's play and the Roll. A member with games
 * kept this week is pointed at their review. A quiet week says so once, in a
 * sentence, and offers the Daily; a second quiet week is not sent at all.
 *
 * Still rule 3: every figure is read or subtracted, and a figure that cannot
 * be read leaves its line out.
 */
function digestBody(ctx: RenderContext): Body {
  const today = dayKey(ctx.now)
  const facts = ctx.facts
  const lines: string[] = []
  const week = facts ? weekOf(facts, ctx.prefs.digest_snapshot, ctx.now) : null
  const quiet = week?.played ? week.played.hands === 0 && week.played.tournaments === 0 : false

  if (facts?.rating) {
    const value = facts.rating.value.toLocaleString('en-GB')
    const move = week?.ratingChange ?? null
    lines.push(
      move === null || move === 0
        ? `Your Pip Rating: ${value}.`
        : `Your Pip Rating: ${value}, ${move > 0 ? 'up' : 'down'} ${Math.abs(move).toLocaleString('en-GB')} ${week?.label === 'This week' ? 'this week' : week?.label.toLowerCase()}.`,
    )
    if (facts.rating.place !== null && facts.rating.of !== null) {
      lines.push(
        `You are ${ordinal(facts.rating.place)} of ${facts.rating.of.toLocaleString('en-GB')} on the leaderboard.`,
      )
    }
  }

  if (week?.played) {
    const { hands, tournaments, wins } = week.played
    lines.push(
      quiet
        ? week.label === 'This week'
          ? 'You did not play this week. Everything is where you left it.'
          : `You have not played ${week.label.toLowerCase()}. Everything is where you left it.`
        : `${week.label}: ${plural(hands, 'hand', 'hands')}, ${plural(tournaments, 'tournament', 'tournaments')}, ${plural(wins, 'win', 'wins')}.`,
    )
  }
  if (facts?.roll != null) {
    const c = week?.rollChange ?? null
    lines.push(
      c === null || c === 0
        ? `Your Roll: ${chips(facts.roll)}.`
        : `Your Roll: ${chips(facts.roll)}, ${c > 0 ? 'up' : 'down'} ${chips(Math.abs(c))}.`,
    )
  }
  const streak = facts ? liveStreak(facts, today) : null
  if (streak !== null) lines.push(`Streak: ${plural(streak, 'day', 'days')}.`)

  // A member's games are kept for review; a week with some in it is worth a look.
  const games = facts?.member ? (facts.gamesToReview ?? 0) : 0
  if (games > 0) {
    lines.push(
      `${plural(games, 'game', 'games')} from this week ${games === 1 ? 'is' : 'are'} ready to review.`,
    )
  }

  const no = dailyNumber(today)
  lines.push(`Today's Daily is #${no}.`)
  return {
    subject: quiet ? `Today's Daily is #${no}` : 'Your week on Pip',
    heading: 'Your week on Pip',
    lines,
    button:
      games > 0
        ? { label: 'Review your week', url: GAMES_URL }
        : { label: "Play today's Daily", url: PLAY_URL },
    why: 'You turned on the weekly summary in Pip.',
  }
}

function welcomeBody(ctx: RenderContext): Body {
  const lines = ['Email from Pip is on. You will get:']
  if (ctx.prefs.daily_reminder) {
    lines.push(`A reminder at ${REMINDER_HOUR_UTC}:00 UTC on a day your streak is about to end.`)
  }
  if (ctx.prefs.weekly_digest) {
    lines.push('A summary every Monday: your Roll, what you played that week, and your streak.')
  }
  lines.push(
    'At most one email a day. Turn either off in Settings → Notifications, or use the link below to stop all of them.',
  )
  return {
    subject: 'Email from Pip is on',
    heading: 'Email from Pip is on',
    lines,
    button: { label: 'Open Pip', url: PLAY_URL },
    why: 'You turned on email in Pip.',
  }
}

const BODIES: Record<Kind, (ctx: RenderContext) => Body> = {
  welcome: welcomeBody,
  reminder: reminderBody,
  digest: digestBody,
}

/**
 * How long after an account is made its welcome may still go, and how long
 * the sender waits first, so a box ticked at sign-up (which gets the opt-in
 * welcome instead) has landed before anybody is counted.
 */
export const ACCOUNT_WELCOME_WINDOW_MS = WELCOME_WINDOW_MS
export const ACCOUNT_WELCOME_WAIT_MS = 10 * 60_000

/** Where the email switches are. */
export const SETTINGS_URL = `${SITE_URL}/settings`

/**
 * The one email an account gets without asking (docs/email.md rule 1): that it
 * exists, what it keeps, and where the reminder is. An account notice, not a
 * pitch: no offer, no price, nothing about the membership. Sent once.
 */
function accountWelcomeBody(): Body {
  return {
    subject: 'Your Pip account is ready',
    heading: 'Your account is ready',
    lines: [
      'Your Roll, your streak and your rating now follow you to any device you sign in on.',
      'This is the only email you will get unless you ask for more. If you would like one when your streak is about to end, and a summary on Mondays, you can turn those on.',
    ],
    button: { label: 'Turn on reminders', url: SETTINGS_URL },
    why: 'You got this because you made a Pip account.',
    after: 'to make sure nothing else is ever sent.',
  }
}

/** The account welcome, rendered. Pure: same link, same bytes. */
export function renderAccountWelcome(unsubscribeUrl: string): Rendered {
  const body = accountWelcomeBody()
  return {
    subject: body.subject,
    html: toHtml(body, unsubscribeUrl),
    text: toText(body, unsubscribeUrl),
  }
}

/** Subject, HTML and plain text for one email. Pure: same input, same bytes. */
export function render(ctx: RenderContext): Rendered {
  const body = BODIES[ctx.kind](ctx)
  return {
    subject: body.subject,
    html: toHtml(body, ctx.unsubscribeUrl),
    text: toText(body, ctx.unsubscribeUrl),
  }
}

function toText(body: Body, unsubscribeUrl: string): string {
  return [
    body.heading,
    '',
    ...body.lines.flatMap((line) => [line, '']),
    ...(body.button ? [`${body.button.label}: ${body.button.url}`, ''] : []),
    '--',
    body.why,
    `Unsubscribe: ${unsubscribeUrl}`,
    body.after ?? 'Or turn it off in Pip, under Settings → Notifications.',
    '',
  ].join('\n')
}

// Inline styles only: mail clients drop <style> blocks unpredictably. Black and
// grey, like the app, with `color-scheme: dark` so clients that would invert a
// light email leave this one alone.
const BG = '#0a0a0a'
const FG = '#ededed'
const MUTED = '#a1a1a1'
const BUTTON_BG = '#ededed'
const BUTTON_FG = '#171717'
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"

function toHtml(body: Body, unsubscribeUrl: string): string {
  const p = (text: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:${FG};">${escapeHtml(text)}</p>`
  const button = body.button
    ? `<p style="margin:24px 0 32px;"><a href="${escapeHtml(body.button.url)}" style="display:inline-block;padding:12px 20px;border-radius:12px;background:${BUTTON_BG};color:${BUTTON_FG};font-size:15px;font-weight:600;text-decoration:none;">${escapeHtml(body.button.label)}</a></p>`
    : ''
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escapeHtml(body.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${BG};color:${FG};font-family:${FONT};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BG};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
<tr><td>
<p style="margin:0 0 24px;font-size:18px;font-weight:600;letter-spacing:-0.01em;color:${FG};">pip</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:600;color:${FG};">${escapeHtml(body.heading)}</h1>
${body.lines.map(p).join('\n')}
${button}
<p style="margin:0;font-size:13px;line-height:1.5;color:${MUTED};">${escapeHtml(body.why)} <a href="${escapeHtml(unsubscribeUrl)}" style="color:${MUTED};text-decoration:underline;">Unsubscribe</a>${body.after === undefined ? `, ${AFTER_UNSUBSCRIBE}` : ` ${escapeHtml(body.after)}`}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

// --- unsubscribe ---------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** A well-formed unsubscribe token, lower-cased, or null. */
export function parseToken(raw: string | null | undefined): string | null {
  const t = raw?.trim() ?? ''
  return UUID.test(t) ? t.toLowerCase() : null
}

/** The page link in the email body. A static page on the site, with a button. */
export function unsubscribePageUrl(token: string): string {
  return `${SITE_URL}/unsubscribe?token=${encodeURIComponent(token)}`
}

/**
 * RFC 8058 one-click unsubscribe. Mail providers POST
 * `List-Unsubscribe=One-Click` to the URL in angle brackets, with no cookies
 * and no page, so it points straight at the Edge Function.
 */
export function listUnsubscribeHeaders(functionUrl: string, token: string): Record<string, string> {
  return {
    'List-Unsubscribe': `<${functionUrl}?token=${encodeURIComponent(token)}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  }
}

/** Compare a presented secret with the expected one without an early exit. */
export function sameSecret(presented: string | null | undefined, expected: string): boolean {
  if (!presented || !expected) return false
  let diff = presented.length ^ expected.length
  for (let i = 0; i < expected.length; i++) {
    diff |= (presented.charCodeAt(i % (presented.length || 1)) ?? 0) ^ expected.charCodeAt(i)
  }
  return diff === 0
}
