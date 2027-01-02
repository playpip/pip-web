'use client'

// "Game reviews" on the stats page (Will, 2026-12-24): your latest games as
// rows to open, with each one's accuracy, in place of a stack of text links
// that each said "Review". Games come from the account (docs/games.md);
// without one, they are the few this device keeps.

import { useCallback, useMemo, useState } from 'react'
import Link from 'next/link'
import { Card, CardLabel } from '@/components/profile/bento'
import { membershipFor } from '@/config/membership'
import { dailyDateKey } from '@/lib/daily'
import type { GameKind, GameRow } from '@/lib/games/api'
import { FREE_REVIEW_COPY } from '@/lib/membership/freeReview'
import { devMember } from '@/lib/multiplayer/client'
import { listRoomReviews } from '@/lib/multiplayer/review'
import { accuracyOf } from '@/lib/review/accuracy'
import { loadReview, type ReviewSession } from '@/lib/review/session'
import { useHydrated } from '@/lib/useHydrated'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'
import { GameList, GameRowLink, GameRows, gamesHref } from './GameList'

/** Games shown here; the rest are a tap away. */
const SHOWN = 5

const LINK =
  'text-sm text-muted-foreground underline underline-offset-4 transition hover:text-foreground'

export function GameReviews() {
  const hydrated = useHydrated()
  const ready = useSync((s) => s.ready)
  const signedIn = useSync((s) => s.status === 'signed-in')
  const member = useEntitlement() || devMember()
  const settled = useMembership((s) => s.checked)
  const spent = useProfile((s) => s.freeReview?.date === dailyDateKey())

  const [average, setAverage] = useState<{ accuracy: number; games: number } | null>(null)
  const onLoaded = useCallback((games: GameRow[]) => setAverage(averageOf(games)), [])

  return (
    <Card>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <CardLabel>Game reviews</CardLabel>
        {signedIn && average && (
          <p className="text-right text-xs text-muted-foreground tabular-nums">
            <span className="text-sm font-semibold text-foreground">{average.accuracy}%</span>{' '}
            average accuracy
            <span className="hidden sm:inline">, last {average.games} games</span>
          </p>
        )}
      </div>
      {!hydrated || !ready ? (
        <div className="h-40 animate-pulse rounded-2xl bg-foreground/[0.04]" aria-busy />
      ) : signedIn ? (
        <GameList
          handle={null}
          limit={SHOWN}
          empty="Play a table and your games show up here."
          // Offline, or Pip cannot be reached: the games this device keeps
          // are still here to open.
          unreachable={<DeviceGames />}
          onLoaded={onLoaded}
        />
      ) : (
        <DeviceGames />
      )}
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        {/* Said once here, so no row has to. Not before the membership has answered. */}
        <p className="text-sm text-muted-foreground">
          {hydrated && !member && settled && (
            <>
              {spent ? FREE_REVIEW_COPY.used : FREE_REVIEW_COPY.list}{' '}
              {spent && (
                <Link href={membershipFor('review')} className={LINK}>
                  {FREE_REVIEW_COPY.action}
                </Link>
              )}
            </>
          )}
        </p>
        {hydrated && ready && (
          <Link href={signedIn ? gamesHref(null) : '/game?account=new'} className={LINK}>
            {signedIn ? 'All games' : 'Make an account to keep every game'}
          </Link>
        )}
      </div>
    </Card>
  )
}

/** The mean of the games that have an accuracy. Null under two: one game is its own row. */
function averageOf(games: GameRow[]): { accuracy: number; games: number } | null {
  const rated = games.flatMap((g) => (g.accuracy === null ? [] : [g.accuracy]))
  if (rated.length < 2) return null
  return {
    accuracy: Math.round(rated.reduce((a, b) => a + b, 0) / rated.length),
    games: rated.length,
  }
}

const ROOM_KIND: Record<NonNullable<ReviewSession['room']>['kind'], GameKind> = {
  private: 'private',
  quick: 'open',
  slow: 'slow',
}

/**
 * Without an account, or when the account's games cannot be read: the last solo
 * session, and the multiplayer games kept on this device.
 */
function DeviceGames() {
  const games = useMemo(() => {
    const last = loadReview()
    return [...(last && last.hands.length > 0 ? [last] : []), ...listRoomReviews()]
      .sort((a, b) => b.startedAt - a.startedAt)
      .slice(0, SHOWN)
  }, [])
  if (games.length === 0) {
    return (
      <p className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] px-4 py-5 text-sm text-muted-foreground">
        Play a table and your last game shows up here.
      </p>
    )
  }
  return (
    <GameRows>
      {games.map((s) => (
        <li key={s.room?.code ?? 'solo'}>
          <GameRowLink
            mine
            href={s.room ? `/game/review?room=${s.room.code}` : '/game/review'}
            game={{
              kind: s.room ? ROOM_KIND[s.room.kind] : s.cash ? 'cash' : 'tournament',
              title: s.venueName,
              accent: s.accent,
              startedAt: s.startedAt,
              endedAt: s.endedAt,
              outcome: s.outcome,
              hands: s.hands.length + s.dropped,
              net: s.hands.reduce((n, h) => n + (h.record.heroDelta ?? 0), 0),
              accuracy: accuracyOf(s.hands),
            }}
          />
        </li>
      ))}
    </GameRows>
  )
}
