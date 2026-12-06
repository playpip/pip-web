'use client'

// The leaderboard (docs/rating.md): the top 100 by Pip Rating, the rows around
// you, and this week's climbers. A face, a name and a rating, nothing else:
// never the Roll. Live: it reloads when a row changes, and every minute anyway.

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { PageShell } from '@/components/PageShell'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { BadgeMarks, profileHref } from '@/components/social/parts'
import type { Badge } from '@/lib/social/badges'
import { handlesFor, socialEnabled } from '@/lib/social/api'
import { trackOnce } from '@/lib/analytics'
import { Share2 } from 'lucide-react'
import { Flair } from '@/components/Flair'
import { ShareRating } from './ShareRating'
import { devSignedIn } from '@/lib/multiplayer/client'
import { bandFor, bandProgress, isProvisional, ratingOf, weekStartOf } from '@/lib/rating'
import { ratingEnabled } from '@/lib/rating/local'
import { sendRating } from '@/lib/rating/rate'
import { type Board, type BoardRow, readBoard, watchBoard } from '@/lib/rating/remote'
import { useHydrated } from '@/lib/useHydrated'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'
import { BandLadder } from './BandLadder'
import { RatingSheet } from './RatingSheet'

type Tab = 'top' | 'around' | 'climbers'

export function LeaderboardScreen() {
  const router = useRouter()
  const hydrated = useHydrated()
  const signedIn = useSync((s) => s.status === 'signed-in') || devSignedIn()
  const ready = useSync((s) => s.ready) || devSignedIn()
  const [board, setBoard] = useState<Board | null>(null)
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState<Tab>('top')
  // Who each row is, so a signed-in player can open their profile.
  const [people, setPeople] = useState<
    Map<string, { handle: string; badges: Badge[]; flair: string | null }>
  >(() => new Map())
  const ids = useMemo(
    () =>
      board
        ? [
            ...new Set(
              [...board.top, ...board.climbers, ...(board.around?.rows ?? [])].map((r) => r.userId),
            ),
          ]
        : [],
    [board],
  )
  // The ids as one string: a reload that brings the same rows asks nothing.
  const idsKey = ids.join(',')
  useEffect(() => {
    const list = idsKey ? idsKey.split(',') : []
    if (!signedIn || !socialEnabled() || list.length === 0) return
    let live = true
    void handlesFor(list).then((m) => {
      if (live) setPeople(m)
    })
    return () => {
      live = false
    }
  }, [signedIn, idsKey])

  useEffect(() => trackOnce('leaderboard-opened'), [])

  const load = useCallback(() => {
    void readBoard(weekStartOf(Date.now())).then((b) => {
      if (b) setBoard(b)
      setFailed(!b)
    })
  }, [])

  useEffect(() => {
    if (!ratingEnabled()) return
    let stop = () => {}
    let cancelled = false
    const first = setTimeout(load, 0)
    const every = setInterval(load, 60_000)
    void watchBoard(load).then((s) => {
      if (cancelled) s()
      else stop = s
    })
    return () => {
      cancelled = true
      clearTimeout(first)
      clearInterval(every)
      stop()
    }
  }, [load])

  // Hands still waiting on this device go up first, so your own row is there
  // when you look, not after the next one. The board reloads once they land.
  useEffect(() => {
    if (!ratingEnabled() || !signedIn) return
    void sendRating()
      .catch(() => {})
      .then(load)
  }, [signedIn, load])

  return (
    <PageShell leading="back" backLabel="Back" onBack={() => router.push('/game')}>
      {/* The page's own column, measured in rem (`@container`) so the sidebar
          and a bigger text size both count: the board on the left, where you
          stand on the right once there is room for both. */}
      <div className="@container flex w-full flex-col">
        <header className="mb-6 px-1">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Leaderboard</h1>
          <p className="mt-1.5 text-muted-foreground">By Pip Rating. Updated live.</p>
        </header>

        {!ratingEnabled() ? (
          <p className="text-sm text-muted-foreground">The leaderboard is not open yet.</p>
        ) : (
          <div className="grid grid-cols-1 items-start gap-5 @4xl:grid-cols-[minmax(0,1fr)_22rem] @4xl:gap-8">
            {hydrated && ready && (
              <aside className="@4xl:sticky @4xl:top-6 @4xl:order-last">
                {signedIn ? <YouCard place={board?.around?.place} /> : <GuestCard />}
              </aside>
            )}
            <div className="flex min-w-0 flex-col gap-5">
              <Tabs tab={tab} onPick={setTab} />
              {failed && !board ? (
                <p className="text-sm text-muted-foreground">
                  The leaderboard could not be reached.
                </p>
              ) : !board ? (
                <Rows rows={null} />
              ) : tab === 'top' ? (
                board.top.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nobody is on the board yet. Call or fold in a hand of Hold’em while signed in
                    and you’ll be the first.
                  </p>
                ) : (
                  <Rows rows={board.top} people={people} />
                )
              ) : tab === 'climbers' ? (
                board.climbers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nobody has climbed yet this week.</p>
                ) : (
                  <Rows rows={board.climbers} climb people={people} />
                )
              ) : board.around ? (
                <Rows
                  rows={board.around.rows}
                  firstPlace={board.around.firstPlace}
                  you={board.around.place}
                  people={people}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  {signedIn
                    ? 'You are not on the leaderboard yet. Play a few hands, or check you are not hidden in your rating.'
                    : 'Make an account to join the leaderboard.'}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </PageShell>
  )
}

const TABS: { value: Tab; label: string }[] = [
  { value: 'top', label: 'Top 100' },
  { value: 'around', label: 'Around you' },
  { value: 'climbers', label: 'This week' },
]

function Tabs({ tab, onPick }: { tab: Tab; onPick: (tab: Tab) => void }) {
  return (
    <div role="tablist" className="grid grid-cols-3 gap-1 rounded-2xl bg-foreground/[0.05] p-1">
      {TABS.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={tab === t.value}
          onClick={() => {
            sound.play('tap')
            onPick(t.value)
          }}
          className="relative min-h-10 rounded-xl text-sm font-medium transition"
        >
          {tab === t.value && (
            <motion.span
              layoutId="leaderboard-tab"
              className="absolute inset-0 rounded-xl bg-foreground/[0.1] shadow-sm shadow-black/30"
              transition={{ type: 'spring', stiffness: 500, damping: 36 }}
            />
          )}
          <span className={cn('relative', tab !== t.value && 'text-muted-foreground')}>
            {t.label}
          </span>
        </button>
      ))}
    </div>
  )
}

/** Where you stand: your number, its band, your place, and how far the next band is. */
function YouCard({ place }: { place?: number }) {
  const rating = useProfile((s) => s.rating)
  const value = ratingOf(rating.core)
  const provisional = isProvisional(rating.core.decisions)
  const { band, next, toNext } = bandProgress(value)
  const [sheet, setSheet] = useState(false)
  const [sharing, setSharing] = useState(false)
  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-foreground/10 bg-foreground/[0.03] p-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Your Pip Rating</p>
          <p className="text-4xl font-semibold tracking-tight tabular-nums">
            {value.toLocaleString('en-GB')}
          </p>
        </div>
        {place !== undefined && (
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Place</p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">
              {place.toLocaleString('en-GB')}
            </p>
          </div>
        )}
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium">{provisional ? 'Provisional' : band.name}</span>
          {next && !provisional && (
            <span className="text-muted-foreground tabular-nums">
              {toNext.toLocaleString('en-GB')} to {next.name}
            </span>
          )}
        </div>
        <BandLadder rating={value} provisional={provisional} className="mt-3" />
      </div>
      {!provisional && rating.peak !== null && rating.peak > value && (
        <p className="text-sm text-muted-foreground tabular-nums">
          Peak {rating.peak.toLocaleString('en-GB')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            sound.play('tap')
            setSharing(true)
          }}
          className="flex min-w-[8rem] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
        >
          <Share2 className="size-4" /> Share
        </button>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            sound.play('tap')
            setSheet(true)
          }}
          className="min-w-[8rem] flex-1 rounded-xl border border-foreground/15 px-3 py-2.5 text-center text-sm font-medium transition hover:bg-foreground/[0.06]"
        >
          How it’s graded
        </button>
      </div>
      <RatingSheet open={sheet} onOpenChange={setSheet} />
      <ShareRating open={sharing} onOpenChange={setSharing} place={place} />
    </div>
  )
}

/** A guest's own number, on this device only. */
function GuestCard() {
  const rating = useProfile((s) => s.rating)
  const value = ratingOf(rating.core)
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4 @2xl:flex-row @2xl:items-center @2xl:justify-between @2xl:gap-4 @4xl:flex-col @4xl:items-stretch">
      <div>
        <p className="text-xs text-muted-foreground">Your Pip Rating, on this device</p>
        <p className="text-2xl font-semibold tabular-nums">
          {value.toLocaleString('en-GB')}
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            {isProvisional(rating.core.decisions) ? 'Provisional' : bandFor(value)}
          </span>
        </p>
      </div>
      <Link
        href="/game?account=new"
        className="rounded-xl border border-foreground/15 px-3 py-2.5 text-center text-sm font-medium transition hover:bg-foreground/[0.06] @2xl:shrink-0"
      >
        Make an account to join the leaderboard
      </Link>
    </div>
  )
}

function Rows({
  rows,
  climb = false,
  firstPlace = 1,
  you,
  people,
}: {
  rows: BoardRow[] | null
  climb?: boolean
  firstPlace?: number
  you?: number
  /** Handles and badges by account, when signed in: a row with one opens the profile. */
  people?: Map<string, { handle: string; badges: Badge[]; flair: string | null }>
}) {
  const ownFlair = useProfile((s) => s.flair)
  if (!rows) {
    return (
      <ul className="flex flex-col gap-2" aria-busy>
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="h-14 animate-pulse rounded-2xl bg-foreground/[0.04]" />
        ))}
      </ul>
    )
  }
  return (
    <ol className="flex flex-col overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/[0.02]">
      {rows.map((row, i) => {
        const place = firstPlace + i
        const mine = you !== undefined && place === you
        const who = people?.get(row.userId)
        return (
          <motion.li
            key={row.userId}
            layout
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i, 12) * 0.02, duration: 0.25 }}
            className={cn('border-b border-foreground/[0.06] last:border-b-0', mine && 'bg-pip/10')}
          >
            <RowLink handle={who?.handle}>
              <span
                className={cn(
                  'w-8 shrink-0 text-center text-sm font-semibold tabular-nums',
                  !climb && place <= 3 ? 'text-streak' : 'text-muted-foreground',
                )}
              >
                {climb ? i + 1 : place}
              </span>
              {row.avatar ? (
                <PlayerAvatar spec={row.avatar} size={36} />
              ) : (
                <span className="size-9 shrink-0 rounded-full bg-foreground/[0.08]" />
              )}
              <span className="flex min-w-0 flex-1 items-center text-sm font-medium">
                <span className="truncate">{row.name}</span>
                {/* Your own is the one on this device: live before the server has it. */}
                <Flair id={mine ? ownFlair : who?.flair} size={14} className="ml-1.5" />
                {who && <BadgeMarks badges={who.badges} />}
                {mine && <span className="ml-1.5 text-xs text-muted-foreground">You</span>}
              </span>
              <span className="text-right tabular-nums">
                <span className="block text-sm font-semibold">
                  {row.rating.toLocaleString('en-GB')}
                </span>
                {climb && <span className="block text-xs text-emerald-500">▲{row.weekGain}</span>}
              </span>
            </RowLink>
          </motion.li>
        )
      })}
    </ol>
  )
}

/** A row: a link to the player's profile when there is one to open. */
function RowLink({ handle, children }: { handle?: string; children: React.ReactNode }) {
  const row = 'flex min-h-14 items-center gap-3 px-3 py-2'
  if (!handle) return <div className={row}>{children}</div>
  return (
    <Link
      href={profileHref(handle)}
      onClick={() => sound.play('tap')}
      className={cn(row, 'transition hover:bg-foreground/[0.04] active:bg-foreground/[0.06]')}
    >
      {children}
    </Link>
  )
}
