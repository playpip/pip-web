// One player's slow games: a Durable Object per account.
//
// A room knows who is at it; nothing knows which rooms one person is at. This
// object is that index. Each slow room sends every player at it their own
// mini table (`SlowCard`, already redacted for them) whenever it changes, and
// this keeps them for Home, counts them against the limit, and decides what to
// tell the player, and when, from the rules in `lib/multiplayer/notices.ts`.
//
// It also holds what those notices need: the player's quiet hours and
// switches (Settings → Notifications) and the devices they allowed pushes on.
// All of it is keyed by the account, so it works the same on every device.
//
// And the pushes that are not about a game (`lib/multiplayer/nudges.ts`):
// somebody passing them on the Pip Rating board, their streak ending,
// friends (requests, challenges, table invites), open tables, and somebody
// joining a table they opened and are not at.
// A live room they host is kept here too until it is dealt (`SlowCard.live`),
// so they can leave it open; it never counts as a slow game.
// The streak is checked once a day from the synced profile, for as long as
// they have a device to push to.
//
// And the days their free room and free quick match were last spent
// (`lib/multiplayer/freeRoom.ts`), so the room a week and match a day hold on every
// device and cannot be reset from the browser.

import { DurableObject } from 'cloudflare:workers'
import {
  DEFAULT_PREFS,
  awake,
  emailSlot,
  nextDue,
  deviceId,
  planNotice,
  type Notice,
  type PlayPrefs,
  type PushDevice,
} from '@/lib/multiplayer/notices'
import {
  nextStreakCheck,
  nextUtcMidnight,
  joinedPush,
  passedCopy,
  ratingPushAllowed,
  readPlayStreak,
  readTableNews,
  socialPush,
  streakCopy,
  tablePush,
  tablePushAllowed,
  type PushCopy,
  type SocialPush,
} from '@/lib/multiplayer/nudges'
import { liveCardStale, noticeCopy, type SlowCard } from '@/lib/multiplayer/slowCard'
import { MAX_SLOW_GAMES } from '@/lib/multiplayer/slow'
import { FREE_SLOW_GAMES, freeSpent, utcDay, type FreeLeft } from '@/lib/multiplayer/freeRoom'
import { json, type Env } from './env'
import { accountCheckDue } from '@/lib/multiplayer/accountGone'
import { lobbyStub } from './lobby'
import {
  accountGone,
  emailOf,
  gameUrl,
  offLink,
  profileStateOf,
  pushAll,
  sendEmail,
  turnEmail,
} from './notify'

/** The daily free tables, and where the day each was last spent is kept. */
export type FreeDaily = 'room' | 'quick'
const FREE_KEYS: Record<FreeDaily, string> = { room: 'freeRoomDay', quick: 'freeQuickDay' }

/** Devices one account may register. The oldest is dropped past this. */
const MAX_DEVICES = 10

/** Friend pushes held through the quiet hours. The oldest is dropped past this. */
const MAX_HELD_SOCIAL = 10

/** The pushes that are not about a game, and when each is next due. */
interface Nudges {
  /** The next streak check, or null while there is no device to push to. */
  streakAt: number | null
  /** A "passed you" waiting out the quiet hours; a newer one replaces it. */
  passed: { copy: PushCopy; at: number } | null
  /** When the last "passed you" went, for the twelve-hour gap. */
  passedLastAt: number | null
  /** Friend pushes waiting out the quiet hours (never a live table's). Missing before 2026-11-22. */
  social: { copy: PushCopy; url: string; tag: string; at: number }[]
  /** When the last open-table push went, a friend's and anybody's. Missing before 2026-11-23. */
  tableLastAt: { friend: number | null; any: number | null }
}

const NO_NUDGES: Nudges = {
  streakAt: null,
  passed: null,
  passedLastAt: null,
  social: [],
  tableLastAt: { friend: null, any: null },
}

export class Player extends DurableObject<Env> {
  private async get<T>(key: string, fallback: T): Promise<T> {
    return ((await this.ctx.storage.get<T>(key)) ?? fallback) as T
  }

  private async games(): Promise<Record<string, SlowCard>> {
    return this.get<Record<string, SlowCard>>('games', {})
  }

  private async prefs(): Promise<PlayPrefs> {
    return { ...DEFAULT_PREFS, ...(await this.get<Partial<PlayPrefs>>('prefs', {})) }
  }

  private async devices(): Promise<PushDevice[]> {
    return this.get<PushDevice[]>('devices', [])
  }

  private async notices(): Promise<Record<string, Notice>> {
    return this.get<Record<string, Notice>>('notices', {})
  }

  private async nudges(): Promise<Nudges> {
    return { ...NO_NUDGES, ...(await this.get<Partial<Nudges>>('nudges', {})) }
  }

  /** One alarm for everything: the soonest of the game notices and the nudges. */
  private async arm(notices?: Record<string, Notice>): Promise<void> {
    const n = await this.nudges()
    const due = [
      nextDue(Object.values(notices ?? (await this.notices()))),
      n.streakAt,
      n.passed?.at,
      ...n.social.map((s) => s.at),
    ]
    const at = due.reduce<number | null>(
      (min, t) => (t == null ? min : min === null || t < min ? t : min),
      null,
    )
    if (at === null) await this.ctx.storage.deleteAlarm()
    else await this.ctx.storage.setAlarm(at)
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const userId = url.searchParams.get('user') ?? ''
    if (userId) await this.ctx.storage.put('user', userId)
    switch (`${request.method} ${url.pathname}`) {
      case 'GET /games': {
        const now = Date.now()
        const games = Object.values(await this.games()).filter(
          (g) => g.phase !== 'closed' && !liveCardStale(g, now),
        )
        return json({ games }, 200)
      }
      case 'GET /open': {
        const open = Object.values(await this.games()).filter(
          (g) => !g.live && (g.phase === 'lobby' || g.phase === 'playing'),
        )
        return json({ open: open.length, max: MAX_SLOW_GAMES }, 200)
      }
      case 'GET /free': {
        // What is left of their free hosting, whether or not they are a member.
        const now = Date.now()
        const hostedOpen = Object.values(await this.games()).filter(
          (g) => !g.live && g.isHost && (g.phase === 'lobby' || g.phase === 'playing'),
        ).length
        return json(
          {
            room: !freeSpent('room', await this.get<string | null>(FREE_KEYS.room, null), now),
            quick: !freeSpent('quick', await this.get<string | null>(FREE_KEYS.quick, null), now),
            slow: hostedOpen < FREE_SLOW_GAMES,
          } satisfies FreeLeft,
          200,
        )
      }
      case 'POST /free/claim': {
        // Read and written with nothing awaited between, so two tables
        // opened at once cannot both have the free one.
        const { kind } = (await request.json()) as { kind?: FreeDaily }
        const key = kind && FREE_KEYS[kind]
        if (!key) return json({ ok: false }, 400)
        const now = Date.now()
        const previous = await this.get<string | null>(key, null)
        if (freeSpent(kind as FreeDaily, previous, now)) return json({ ok: false }, 200)
        await this.ctx.storage.put(key, utcDay(now))
        return json({ ok: true, previous }, 200)
      }
      case 'POST /free/release': {
        // The table could not be opened after all: today's is theirs again.
        const body = (await request.json()) as { kind?: FreeDaily; previous?: string | null }
        const key = body.kind && FREE_KEYS[body.kind]
        if (!key) return json({ ok: false }, 400)
        if (typeof body.previous === 'string') await this.ctx.storage.put(key, body.previous)
        else await this.ctx.storage.delete(key)
        return json({ ok: true }, 200)
      }
      case 'POST /card':
        return this.card((await request.json()) as SlowCard)
      case 'POST /dismiss': {
        const { code, left } = (await request.json()) as { code?: string; left?: boolean }
        const games = await this.games()
        // A finished game can be swiped away, and one waiting for players once
        // the room has let them leave it. One being played is not yours to drop.
        const phase = code ? games[code]?.phase : undefined
        if (code && (phase === 'finished' || (phase === 'lobby' && left))) {
          delete games[code]
          await this.ctx.storage.put('games', games)
        }
        return json({ ok: true }, 200)
      }
      case 'GET /prefs':
        return json(
          {
            prefs: await this.prefs(),
            // Whether they have ever saved any: until then the timezone is a guess.
            set: (await this.ctx.storage.get('prefs')) !== undefined,
            devices: (await this.devices()).map((d) => ({ kind: d.kind, id: deviceId(d) })),
          },
          200,
        )
      case 'POST /prefs': {
        const next = (await request.json()) as PlayPrefs
        await this.ctx.storage.put('prefs', next)
        // New quiet hours can move the streak check.
        const n = await this.nudges()
        if (n.streakAt !== null) {
          await this.ctx.storage.put('nudges', {
            ...n,
            streakAt: nextStreakCheck(Date.now(), next),
          })
          await this.arm()
        }
        return json({ prefs: next, rooms: await this.liveCodes() }, 200)
      }
      case 'POST /devices': {
        const device = (await request.json()) as PushDevice
        const others = (await this.devices()).filter((d) => deviceId(d) !== deviceId(device))
        await this.ctx.storage.put('devices', [...others, device].slice(-MAX_DEVICES))
        // Somebody to push to: the daily streak check starts.
        const n = await this.nudges()
        if (n.streakAt === null) {
          await this.ctx.storage.put('nudges', {
            ...n,
            streakAt: nextStreakCheck(Date.now(), await this.prefs()),
          })
          await this.arm()
        }
        return json({ ok: true }, 200)
      }
      case 'POST /nudge/passed': {
        // From the outbox drain (index.ts `scheduled`), never from a client.
        const { name, rank } = (await request.json()) as { name?: string; rank?: number | null }
        const prefs = await this.prefs()
        const n = await this.nudges()
        const now = Date.now()
        if (
          typeof name === 'string' &&
          prefs.push &&
          prefs.rating &&
          (await this.devices()).length > 0 &&
          ratingPushAllowed(n.passedLastAt, now)
        ) {
          const copy = passedCopy(name, typeof rank === 'number' ? rank : null)
          await this.ctx.storage.put('nudges', { ...n, passed: { copy, at: awake(now, prefs) } })
          await this.arm()
        }
        return json({ ok: true }, 200)
      }
      case 'POST /nudge/social': {
        // From the outbox drain (index.ts `scheduled`), never from a client.
        await this.social(socialPush(await request.json()))
        return json({ ok: true }, 200)
      }
      case 'POST /nudge/joined': {
        // From a room they host and are not at (room.ts), never from a client.
        await this.social(joinedPush(await request.json()))
        return json({ ok: true }, 200)
      }
      case 'POST /nudge/table': {
        // From the open tables list (lobby.ts), never from a client.
        const news = readTableNews(await request.json())
        const prefs = await this.prefs()
        const devices = await this.devices()
        const n = await this.nudges()
        const now = Date.now()
        if (news && devices.length > 0 && tablePushAllowed(news, prefs, n.tableLastAt, now)) {
          const { copy, url, tag } = tablePush(news)
          await this.ctx.storage.put('devices', await this.pushTo(devices, copy, url, tag))
          const kind = news.friend && prefs.friends ? 'friend' : 'any'
          await this.ctx.storage.put('nudges', {
            ...n,
            tableLastAt: { ...n.tableLastAt, [kind]: now },
          })
        }
        return json({ ok: true }, 200)
      }
      case 'POST /devices/remove': {
        const { id } = (await request.json()) as { id?: string }
        await this.ctx.storage.put(
          'devices',
          (await this.devices()).filter((d) => deviceId(d) !== id),
        )
        return json({ ok: true }, 200)
      }
      case 'POST /forget': {
        // The account is being deleted: nothing of it stays here. A slow game
        // still running can send one more card, which holds no device, no
        // switch and no email address (only the deleted account's id), and the
        // room's own close removes it.
        await this.ctx.storage.deleteAlarm()
        await this.ctx.storage.deleteAll()
        return json({ ok: true }, 200)
      }
      case 'POST /email-off': {
        await this.ctx.storage.put('prefs', { ...(await this.prefs()), email: false })
        const notices = await this.notices()
        for (const n of Object.values(notices)) n.emailAt = null
        await this.ctx.storage.put('notices', notices)
        await this.arm(notices)
        return json({ ok: true }, 200)
      }
    }
    return new Response(null, { status: 404 })
  }

  /**
   * A push under the Friends switch: now, or in the quiet hours held until they
   * end. One about a live table is dropped instead: it is gone by morning. Unless
   * it is their own, with somebody joining it: that always goes.
   */
  private async social(push: SocialPush | null): Promise<void> {
    const prefs = await this.prefs()
    const devices = await this.devices()
    if (!push || !prefs.push || !prefs.friends || devices.length === 0) return
    const now = Date.now()
    const at = push.always ? now : awake(now, prefs)
    if (at === now) {
      const left = await this.pushTo(devices, push.copy, push.url, push.tag)
      await this.ctx.storage.put('devices', left)
      return
    }
    if (push.live) return
    const n = await this.nudges()
    const held = n.social.filter((h) => h.tag !== push.tag)
    await this.ctx.storage.put('nudges', {
      ...n,
      social: [...held, { copy: push.copy, url: push.url, tag: push.tag, at }].slice(
        -MAX_HELD_SOCIAL,
      ),
    })
    await this.arm()
  }

  /** Codes of the games still being played, so a change of quiet hours can reach them. */
  private async liveCodes(): Promise<string[]> {
    return Object.values(await this.games())
      .filter((g) => !g.live && (g.phase === 'lobby' || g.phase === 'playing'))
      .map((g) => g.code)
  }

  /** A room's latest for this player: kept, and whatever it calls for planned. */
  private async card(card: SlowCard): Promise<Response> {
    const games = await this.games()
    const notices = await this.notices()
    for (const g of Object.values(games)) if (liveCardStale(g, Date.now())) delete games[g.code]
    if (card.phase === 'closed') {
      delete games[card.code]
      delete notices[card.code]
    } else {
      // Older news arriving late never overwrites newer.
      const prev = games[card.code]
      if (prev && prev.updatedAt > card.updatedAt) return json({ ok: true }, 200)
      games[card.code] = card
      const planned = planNotice(
        notices[card.code],
        card,
        await this.prefs(),
        (await this.devices()).length > 0,
        Date.now(),
      )
      if (planned) notices[card.code] = planned
      else delete notices[card.code]
    }
    await this.ctx.storage.put('games', games)
    await this.ctx.storage.put('notices', notices)
    await this.arm(notices)
    return json({ ok: true }, 200)
  }

  async alarm(): Promise<void> {
    try {
      if (await this.forgetIfGone()) return
    } catch (e) {
      console.error('account check failed', { error: String(e) })
    }
    try {
      await this.deliverNudges()
    } catch (e) {
      console.error('nudges failed', { error: String(e) })
    }
    try {
      await this.deliver()
    } catch (e) {
      console.error('notices failed', { error: String(e) })
    }
  }

  /**
   * An account deleted by hand never called `/forget`, so at most once a day a
   * waking index asks whether its account still exists, and if Supabase says
   * it does not, forgets everything the way `/forget` does
   * (`lib/multiplayer/accountGone`). True when it forgot.
   */
  private async forgetIfGone(): Promise<boolean> {
    const now = Date.now()
    if (!accountCheckDue(await this.get<number | null>('accountCheckedAt', null), now)) return false
    const userId = await this.get<string>('user', '')
    if (!userId) return false
    await this.ctx.storage.put('accountCheckedAt', now)
    if (!(await accountGone(this.env, userId))) return false
    // Off the open tables announcements too, as `/notify/forget` does.
    await lobbyStub(this.env)
      .fetch('https://lobby/subscribe', {
        method: 'POST',
        body: JSON.stringify({ userId, on: false }),
      })
      .catch((e: unknown) => console.error('open tables switch not cleared', String(e)))
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
    console.log('account deleted elsewhere: player forgotten')
    return true
  }

  /** Pushes to every device, and returns the ones still there. */
  private async pushTo(
    devices: PushDevice[],
    copy: PushCopy,
    url: string,
    tag: string,
  ): Promise<PushDevice[]> {
    const gone = await pushAll(this.env, devices, { ...copy, url, tag })
    return gone.length ? devices.filter((d) => !gone.includes(deviceId(d))) : devices
  }

  /** The board, the streak and held friend pushes, whichever is due. Re-arms through `deliver`. */
  private async deliverNudges(): Promise<void> {
    const now = Date.now()
    const n = await this.nudges()
    const prefs = await this.prefs()
    let devices = await this.devices()
    const send = async (copy: PushCopy, url: string, tag: string) => {
      devices = await this.pushTo(devices, copy, url, tag)
    }

    const due = n.social.filter((h) => h.at <= now)
    if (due.length) {
      n.social = n.social.filter((h) => h.at > now)
      if (prefs.push && prefs.friends) for (const h of due) await send(h.copy, h.url, h.tag)
    }

    if (n.passed && n.passed.at <= now) {
      if (prefs.push && prefs.rating) {
        await send(n.passed.copy, '/game/leaderboard', 'pip-rating')
        n.passedLastAt = now
      }
      n.passed = null
    }

    if (n.streakAt !== null && n.streakAt <= now) {
      if (awake(now, prefs) !== now) {
        // Quiet through every check time: it waits for them to wake.
        n.streakAt = awake(now, prefs)
      } else if (devices.length === 0) {
        // Nobody to tell: the check stops until a device is allowed again.
        n.streakAt = null
      } else {
        if (prefs.push && prefs.streak) {
          const userId = await this.get<string>('user', '')
          const copy = userId
            ? streakCopy(readPlayStreak(await profileStateOf(this.env, userId)), now)
            : null
          if (copy) await send(copy, '/game', 'pip-streak')
        }
        // Tomorrow's: today's has just been.
        n.streakAt = nextStreakCheck(nextUtcMidnight(now), prefs)
      }
    }

    await this.ctx.storage.put('devices', devices)
    await this.ctx.storage.put('nudges', n)
  }

  private async deliver(): Promise<void> {
    const now = Date.now()
    const userId = await this.get<string>('user', '')
    const games = await this.games()
    const notices = await this.notices()
    const prefs = await this.prefs()
    let devices = await this.devices()

    for (const n of Object.values(notices)) {
      if (n.pushAt === null || n.pushAt > now) continue
      n.pushAt = null
      const card = games[n.code]
      const copy = card && noticeCopy(card, now)
      // Nothing to say, or they are looking at the table already.
      if (!card || !copy || card.watching || !prefs.push || !prefs.slow) continue
      const gone = await pushAll(this.env, devices, {
        ...copy,
        url: gameUrl(card.code),
        tag: `pip-${card.code}`,
      })
      if (gone.length) devices = devices.filter((d) => !gone.includes(deviceId(d)))
    }
    await this.ctx.storage.put('devices', devices)

    const emailDue = Object.values(notices).some((n) => n.emailAt !== null && n.emailAt <= now)
    if (emailDue) {
      // Every game still waiting on them, the one that came due or not.
      const waiting = Object.values(games)
        .filter((g) => g.yourTurn && !g.watching && notices[g.code]?.key === g.turnKey)
        .sort((a, b) => (a.dueAt ?? 0) - (b.dueAt ?? 0))
      const last = await this.get<number | null>('lastEmailAt', null)
      const slot = emailSlot(now, last, prefs)
      if (!prefs.email || waiting.length === 0) {
        for (const n of Object.values(notices))
          if (n.emailAt !== null && n.emailAt <= now) n.emailAt = null
      } else if (slot > now) {
        for (const n of Object.values(notices))
          if (n.emailAt !== null && n.emailAt <= now) n.emailAt = slot
      } else {
        const to = userId ? await emailOf(this.env, userId) : null
        if (to) {
          const off = await offLink(this.env, userId)
          await sendEmail(this.env, to, turnEmail(waiting, now, off), off)
        }
        await this.ctx.storage.put('lastEmailAt', now)
        // One email covers every game in it.
        for (const n of Object.values(notices)) n.emailAt = null
      }
    }

    // Spent notices are kept (their key stops the same turn being told twice)
    // until the game moves on; the alarm only needs the ones still due.
    await this.ctx.storage.put('notices', notices)
    await this.arm(notices)
  }
}
