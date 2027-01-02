'use client'

// The month's skill (lib/month, docs/training.md): one thing for everybody, how
// far along you are, and your friends beside you. Free.

import { useEffect, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { PageShell } from '@/components/PageShell'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Splash } from '@/components/Splash'
import { drillHref } from '@/components/drills/exit'
import { canPlayDrill, drillKind } from '@/config/drills'
import { trackOnce } from '@/lib/analytics'
import { dailyDateKey } from '@/lib/daily'
import { MONTH_GOAL, daysLeftInMonth, monthOf, rightThisMonth, skillFor } from '@/lib/month'
import { sound } from '@/lib/sound'
import { useAccent } from '@/lib/useAccent'
import { useHydrated } from '@/lib/useHydrated'
import { cn } from '@/lib/utils'
import { useEntitlement } from '@/store/entitlement'
import { useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'
import { MonthPath, type Walker } from './MonthPath'
import { useMonthFriends } from './useMonthFriends'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
export const monthName = (month: string): string => MONTHS[Number(month.slice(5, 7)) - 1]

export function MonthScreen() {
  const router = useRouter()
  const hydrated = useHydrated()
  if (!hydrated) return <Splash />
  return (
    <PageShell leading="back" backLabel="Menu" onBack={() => router.push('/game')}>
      <Month />
    </PageShell>
  )
}

function Month() {
  const today = dailyDateKey()
  const month = monthOf(today)
  const skill = skillFor(month)
  const member = useEntitlement()
  const accent = useAccent()
  const name = useProfile((s) => s.name)
  const avatar = useProfile((s) => s.avatar)
  const right = useProfile((s) => rightThisMonth(s.month, month))
  const signedIn = useSync((s) => s.status === 'signed-in')
  const friends = useMonthFriends(month)
  const left = daysLeftInMonth(today)
  const drill = skill.drills.map(drillKind).find((kind) => canPlayDrill(kind, member))
  useEffect(() => trackOnce('month-opened'), [])

  const table = useMemo<(Walker & { you?: boolean })[]>(
    () =>
      [...friends, { handle: '', name, avatar, right, you: true }].sort(
        (a, b) => b.right - a.right,
      ),
    [friends, name, avatar, right],
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="@container mx-auto flex w-full max-w-4xl flex-col gap-6"
    >
      <header className="px-1">
        <p className="text-sm font-medium text-pip">{monthName(month)}’s skill</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">{skill.title}</h1>
        <p className="mt-2 max-w-xl text-muted-foreground">{skill.line}</p>
      </header>

      <section className="rounded-3xl border border-foreground/10 bg-foreground/[0.02] p-4 @2xl:p-6">
        <MonthPath right={right} accent={accent} friends={friends} />
        <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <p className="text-4xl font-semibold tabular-nums tracking-tight">
            {right}
            <span className="text-lg font-medium text-muted-foreground">
              {' '}
              of {MONTH_GOAL} right
            </span>
          </p>
          <p className="text-sm text-muted-foreground">
            {right >= MONTH_GOAL
              ? 'Done. It keeps counting.'
              : left === 1
                ? 'Last day'
                : `${left} days left`}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
        <section className="flex flex-col gap-4 rounded-3xl border border-foreground/10 bg-foreground/[0.02] p-5">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">How it counts</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Every time you get one right at a Hold’em table, it counts. So does a right answer on{' '}
              {skill.drills.map((id) => drillKind(id).title).join(' or ')}. Getting one wrong costs
              nothing.
            </p>
          </div>
          <div className="mt-auto flex flex-col gap-2">
            <Way href="/game/ladder" main>
              Find a table
            </Way>
            {drill && <Way href={drillHref(drill.id, 'app')}>Practise it</Way>}
          </div>
        </section>

        <section className="rounded-3xl border border-foreground/10 bg-foreground/[0.02] p-5">
          <h2 className="text-lg font-semibold tracking-tight">You and your friends</h2>
          <ol className="mt-3 flex flex-col gap-1">
            {table.map((row, i) => (
              <li
                key={row.you ? 'you' : row.handle}
                className={cn(
                  'flex items-center gap-2 rounded-2xl px-3 py-2 @[16rem]:gap-3',
                  row.you && 'bg-foreground/[0.06] font-semibold',
                )}
              >
                <span className="hidden w-5 text-sm tabular-nums text-muted-foreground @[16rem]:block">
                  {i + 1}
                </span>
                {row.avatar && <PlayerAvatar spec={row.avatar} size={32} />}
                {row.you ? (
                  <span className="min-w-0 flex-1 truncate">You</span>
                ) : (
                  <Link
                    href={`/game/player?h=${encodeURIComponent(row.handle)}`}
                    className="min-w-0 flex-1 truncate hover:underline"
                  >
                    {row.name}
                  </Link>
                )}
                <span className="tabular-nums">{row.right}</span>
              </li>
            ))}
          </ol>
          {friends.length === 0 && (
            <p className="mt-3 px-3 text-sm text-muted-foreground">
              {signedIn
                ? 'Just you so far. Friends show up here once they have got one right.'
                : 'With an account, your friends show up here too.'}{' '}
              <Link
                href={signedIn ? '/game/friends' : '/settings'}
                className="font-medium text-foreground underline underline-offset-4"
              >
                {signedIn ? 'Find friends' : 'Make one'}
              </Link>
            </p>
          )}
        </section>
      </div>
    </motion.div>
  )
}

function Way({
  href,
  main,
  children,
}: {
  href: string
  main?: boolean
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      onClick={() => sound.play('tap')}
      className={cn(
        'flex min-h-12 items-center justify-center rounded-2xl px-3 py-2.5 text-center font-semibold transition active:scale-[0.98]',
        main
          ? 'bg-primary text-primary-foreground hover:bg-primary/90'
          : 'bg-foreground/[0.07] hover:bg-foreground/[0.12]',
      )}
    >
      {children}
    </Link>
  )
}
