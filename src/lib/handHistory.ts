/**
 * A reviewed session written out as a PokerStars-format hand history.
 *
 * That text format is what hand trackers and analysers read, so a session
 * exported this way opens in them without a converter. Pure: a session in, text
 * out, no browser and no store (the download lives in `handHistoryFile.ts`).
 *
 * **A hand that cannot be written exactly is left out, and counted.** A tracker
 * believes every number it is given, so a history that is nearly right is worse
 * than a shorter one. Each hand is checked before it is written: the chips that
 * went in must equal the chips that were paid out. A hand recorded before
 * `payouts` was kept, a Mystery Card hand, or one whose arithmetic does not
 * close is skipped, and `skipped` says how many.
 *
 * Play-money only, so no currency appears anywhere: a cash table is written as
 * a play-money ring game and a tournament as a freeroll.
 */

import type { Card } from '@/lib/poker/cards'
import type { ActionType } from '@/lib/poker/engine'

const HERO_ID = 'hero'

type ExportAction = { kind: 'action'; playerId: string; type: ActionType; amount?: number }
type ExportEvent = ExportAction | { kind: 'board'; cards: Card[] }

/**
 * What a hand history is written from: the part of a `HandRecord` the format
 * has a line for. A `HandRecord` is one of these, and so is the smaller copy
 * the archive keeps (`slimHand`, lib/handArchive).
 */
export interface ExportableHand {
  smallBlind: number
  bigBlind: number
  events: ExportEvent[]
  reveals: { playerId: string; cards: Card[]; handName?: string }[]
  seats?: { id: string; name: string }[]
  hole?: { playerId: string; cards: Card[] }[]
  mystery?: boolean
  buttonId?: string
  start?: { stacks: Record<string, number>; committed: Record<string, number> }
  payouts?: Record<string, number>
  at?: number
}

/** One sit-down's hands. A `ReviewSession` is one of these. */
export interface ExportSession {
  venueId: string
  venueName: string
  cash: boolean
  startedAt: number
  /** Hands played before the first one held here. */
  dropped: number
  /** `order` is the hand's place in the sit-down, where the list has gaps. */
  hands: { record: ExportableHand; order?: number }[]
}

/**
 * A hand cut down to what the export reads, for keeping in bulk.
 *
 * A full record also carries what the review draws the felt from (every stack
 * after every action, the avatars, what the hero could see at each decision),
 * which is most of its size and nothing a hand history has a line for. Folded
 * opponents' cards go too: the file never shows them.
 */
export function slimHand(record: ExportableHand): ExportableHand {
  return {
    smallBlind: record.smallBlind,
    bigBlind: record.bigBlind,
    events: record.events.map((ev) =>
      ev.kind === 'board'
        ? { kind: 'board', cards: ev.cards }
        : {
            kind: 'action',
            playerId: ev.playerId,
            type: ev.type,
            ...(ev.amount === undefined ? {} : { amount: ev.amount }),
          },
    ),
    reveals: record.reveals.map((r) => ({
      playerId: r.playerId,
      cards: r.cards,
      ...(r.handName ? { handName: r.handName } : {}),
    })),
    ...(record.seats ? { seats: record.seats.map((s) => ({ id: s.id, name: s.name })) } : {}),
    ...(record.hole ? { hole: record.hole.filter((h) => h.playerId === HERO_ID) } : {}),
    ...(record.mystery ? { mystery: true } : {}),
    ...(record.buttonId ? { buttonId: record.buttonId } : {}),
    ...(record.start
      ? { start: { stacks: record.start.stacks, committed: record.start.committed } }
      : {}),
    ...(record.payouts ? { payouts: record.payouts } : {}),
    ...(record.at === undefined ? {} : { at: record.at }),
  }
}

export interface HandHistoryExport {
  text: string
  /** Hands written. */
  exported: number
  /** Hands left out because they could not be written exactly. */
  skipped: number
}

const card = (c: Card) => `${c.rank}${c.suit}`
const cards = (cs: readonly Card[]) => `[${cs.map(card).join(' ')}]`

const ROMAN: [number, string][] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
]

function roman(n: number): string {
  let left = n
  let out = ''
  for (const [value, numeral] of ROMAN) {
    while (left >= value) {
      out += numeral
      left -= value
    }
  }
  return out
}

const EASTERN = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

/** `2026/12/05 14:03:11`, in US Eastern time, which is the clock this format is read in. */
function eastern(ms: number): string {
  const parts = Object.fromEntries(
    EASTERN.formatToParts(new Date(ms)).map((p) => [p.type, p.value]),
  )
  return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`
}

const tableSize = (seats: number) => (seats <= 2 ? 2 : seats <= 6 ? 6 : seats <= 9 ? 9 : 10)

interface HandContext {
  /** A number no other hand in any export shares. */
  id: number
  tournamentId: number
  /** 1-based blind level, counted from the first hand the session still holds. */
  level: number
  when: number
  cash: boolean
  tableName: string
}

/** One hand, or null when it cannot be written exactly. */
function writeHand(record: ExportableHand, ctx: HandContext): string | null {
  const { seats, start, buttonId, payouts } = record
  if (!seats || !start || !buttonId || !payouts || record.mystery) return null

  // Who was dealt in, in seat order. A seat number is the seat's place at the
  // table, so it stays the same from hand to hand as players bust.
  const taken = new Set<string>()
  const players = seats
    .map((s, i) => ({ id: s.id, seat: i + 1, raw: s.name }))
    .filter((p) => p.id in start.stacks)
    .map((p) => {
      // A tracker tells players apart by name, and a line is split at `: `.
      const clean = p.raw.replace(/:/g, '').trim() || `Seat ${p.seat}`
      const name = taken.has(clean) ? `${clean} ${p.seat}` : clean
      taken.add(name)
      return { id: p.id, seat: p.seat, name }
    })
  if (players.length < 2) return null
  const nameOf = new Map(players.map((p) => [p.id, p.name]))

  const button = players.findIndex((p) => p.id === buttonId)
  if (button < 0) return null
  // The engine's blind positions: heads-up the button posts the small blind.
  const sb = players.length === 2 ? button : (button + 1) % players.length
  const bb = (sb + 1) % players.length
  const sbId = players[sb].id
  const bbId = players[bb].id

  const stack: Record<string, number> = {}
  const inFront: Record<string, number> = {}
  const total: Record<string, number> = {}
  for (const p of players) {
    stack[p.id] = start.stacks[p.id] ?? 0
    inFront[p.id] = start.committed[p.id] ?? 0
    total[p.id] = inFront[p.id]
    // Only the two blinds are posted before the cards: anything else is a
    // structure this format has no line for here.
    if (inFront[p.id] > 0 && p.id !== sbId && p.id !== bbId) return null
  }

  const lines: string[] = []
  const allIn = (id: string) => (stack[id] === 0 ? ' and is all-in' : '')

  const date = `${eastern(ctx.when)} ET`
  const stakes = `(${record.smallBlind}/${record.bigBlind})`
  const size = `${tableSize(seats.length)}-max`
  if (ctx.cash) {
    lines.push(`PokerStars Hand #${ctx.id}:  Hold'em No Limit ${stakes} - ${date}`)
    lines.push(
      `Table '${ctx.tableName}' ${size} (Play Money) Seat #${players[button].seat} is the button`,
    )
  } else {
    lines.push(
      `PokerStars Hand #${ctx.id}: Tournament #${ctx.tournamentId}, Freeroll  Hold'em No Limit - Level ${roman(ctx.level)} ${stakes} - ${date}`,
    )
    lines.push(`Table '${ctx.tournamentId} 1' ${size} Seat #${players[button].seat} is the button`)
  }
  for (const p of players) {
    lines.push(`Seat ${p.seat}: ${p.name} (${stack[p.id] + inFront[p.id]} in chips)`)
  }
  if (inFront[sbId] > 0) {
    lines.push(`${players[sb].name}: posts small blind ${inFront[sbId]}${allIn(sbId)}`)
  }
  if (inFront[bbId] > 0) {
    lines.push(`${players[bb].name}: posts big blind ${inFront[bbId]}${allIn(bbId)}`)
  }

  lines.push('*** HOLE CARDS ***')
  const heroCards =
    record.hole?.find((h) => h.playerId === HERO_ID)?.cards ??
    record.reveals.find((r) => r.playerId === HERO_ID)?.cards
  if (heroCards && heroCards.length === 2 && nameOf.has(HERO_ID)) {
    lines.push(`Dealt to ${nameOf.get(HERO_ID)} ${cards(heroCards)}`)
  }

  /** Where each player folded, for the summary. */
  const foldedOn: Record<string, string> = {}
  let street = 'before Flop'
  let board: Card[] = []

  const act = (ev: ExportAction): boolean => {
    const id = ev.playerId
    const name = nameOf.get(id)
    if (!name || foldedOn[id]) return false
    const facing = Math.max(...Object.values(inFront))
    if (ev.type === 'fold') {
      foldedOn[id] = street
      lines.push(`${name}: folds`)
      return true
    }
    if (ev.type === 'check') {
      lines.push(`${name}: checks`)
      return true
    }
    let put: number
    if (ev.type === 'call') {
      put = ev.amount ?? -1
    } else if (ev.type === 'bet' || ev.type === 'raise') {
      // The amount is the total in front of the player once it is made.
      put = (ev.amount ?? -1) - inFront[id]
    } else {
      return false
    }
    if (put <= 0 || put > stack[id]) return false
    stack[id] -= put
    inFront[id] += put
    total[id] += put
    const to = inFront[id]
    if (to <= facing) lines.push(`${name}: calls ${put}${allIn(id)}`)
    else if (facing === 0) lines.push(`${name}: bets ${put}${allIn(id)}`)
    else lines.push(`${name}: raises ${to - facing} to ${to}${allIn(id)}`)
    return true
  }

  for (const ev of record.events) {
    if (ev.kind === 'action') {
      if (!act(ev)) return null
      continue
    }
    // A board event carries the whole board, and an all-in runout deals more
    // than one street in it.
    const next = ev.cards
    if (board.length < 3 && next.length >= 3) {
      lines.push(`*** FLOP *** ${cards(next.slice(0, 3))}`)
      street = 'on the Flop'
    }
    if (board.length < 4 && next.length >= 4) {
      lines.push(`*** TURN *** ${cards(next.slice(0, 3))} ${cards(next.slice(3, 4))}`)
      street = 'on the Turn'
    }
    if (board.length < 5 && next.length >= 5) {
      lines.push(`*** RIVER *** ${cards(next.slice(0, 4))} ${cards(next.slice(4, 5))}`)
      street = 'on the River'
    }
    board = next
    for (const p of players) inFront[p.id] = 0
  }

  // A bet nobody matched goes back to whoever made it rather than into the pot.
  const ranked = players.map((p) => total[p.id]).sort((a, b) => b - a)
  const uncalled = ranked[0] - ranked[1]
  const overbettor = uncalled > 0 ? players.find((p) => total[p.id] === ranked[0]) : undefined
  const won = (id: string) => (payouts[id] ?? 0) - (overbettor?.id === id ? uncalled : 0)

  // The check everything above is held to: every chip that went in came out.
  const paidIn = players.reduce((sum, p) => sum + total[p.id], 0)
  const paidOut = players.reduce((sum, p) => sum + (payouts[p.id] ?? 0), 0)
  if (paidIn !== paidOut || players.some((p) => won(p.id) < 0)) return null
  const pot = paidIn - uncalled

  if (overbettor) lines.push(`Uncalled bet (${uncalled}) returned to ${overbettor.name}`)

  const live = players.filter((p) => !foldedOn[p.id])
  const showdown = live.length >= 2
  const shown = new Map(record.reveals.map((r) => [r.playerId, r]))
  const winners = players.filter((p) => won(p.id) > 0)
  // Somebody who folded cannot have been paid.
  if (winners.some((p) => foldedOn[p.id])) return null

  if (showdown) {
    lines.push('*** SHOW DOWN ***')
    for (const p of live) {
      const reveal = shown.get(p.id)
      if (reveal && reveal.cards.length === 2) {
        const made = reveal.handName ? ` (${reveal.handName})` : ''
        lines.push(`${p.name}: shows ${cards(reveal.cards)}${made}`)
      } else {
        lines.push(`${p.name}: mucks hand`)
      }
    }
  }
  for (const p of winners) lines.push(`${p.name} collected ${won(p.id)} from pot`)
  if (!showdown) for (const p of winners) lines.push(`${p.name}: doesn't show hand`)

  lines.push('*** SUMMARY ***')
  lines.push(`Total pot ${pot} | Rake 0`)
  if (board.length > 0) lines.push(`Board ${cards(board)}`)
  for (const p of players) {
    const tags =
      (p.id === buttonId ? ' (button)' : '') +
      (p.id === sbId ? ' (small blind)' : '') +
      (p.id === bbId ? ' (big blind)' : '')
    let outcome: string
    if (foldedOn[p.id]) {
      outcome = `folded ${foldedOn[p.id]}${total[p.id] === 0 ? " (didn't bet)" : ''}`
    } else if (!showdown) {
      outcome = `collected (${won(p.id)})`
    } else {
      const reveal = shown.get(p.id)
      if (reveal?.cards.length !== 2) {
        outcome = 'mucked'
      } else {
        const made = reveal.handName ? ` with ${reveal.handName}` : ''
        outcome =
          won(p.id) > 0
            ? `showed ${cards(reveal.cards)} and won (${won(p.id)})${made}`
            : `showed ${cards(reveal.cards)} and lost${made}`
      }
    }
    lines.push(`Seat ${p.seat}: ${p.name}${tags} ${outcome}`)
  }

  return lines.join('\n')
}

/** How many hand numbers one sit-down may use before it would run into the next. */
const HANDS_PER_SESSION = 100_000

/** Several sit-downs as one PokerStars-format text file, in the order given. */
export function exportSessions(sessions: readonly ExportSession[]): HandHistoryExport {
  const hands: string[] = []
  let skipped = 0
  for (const session of sessions) {
    const tournamentId = Math.floor(session.startedAt / 1000)
    const tableName = session.venueName.replace(/'/g, '').trim() || 'Pip'
    let level = 0
    let lastBigBlind = -1
    session.hands.forEach(({ record, order: placed }, index) => {
      if (record.bigBlind !== lastBigBlind) {
        level++
        lastBigBlind = record.bigBlind
      }
      const order = placed ?? session.dropped + index + 1
      const text = writeHand(record, {
        id: tournamentId * HANDS_PER_SESSION + (order % HANDS_PER_SESSION),
        tournamentId,
        level,
        // A hand from before `at` was recorded is placed by its order instead.
        when: record.at ?? session.startedAt + order * 30_000,
        cash: session.cash,
        tableName,
      })
      if (text === null) skipped++
      else hands.push(text)
    })
  }
  return {
    text: hands.length > 0 ? `${hands.join('\n\n\n\n')}\n` : '',
    exported: hands.length,
    skipped,
  }
}

/** One session as a PokerStars-format text file. */
export function toPokerStars(session: ExportSession): HandHistoryExport {
  return exportSessions([session])
}

/** `pip-the-garage-20261205-1403.txt`: the table and when the session began. */
export function handHistoryFileName(session: Pick<ExportSession, 'venueId' | 'startedAt'>): string {
  const stamp = eastern(session.startedAt).replace(/[/:]/g, '').replace(' ', '-').slice(0, 13)
  const venue = session.venueId.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'session'
  return `pip-${venue.toLowerCase()}-${stamp}.txt`
}
