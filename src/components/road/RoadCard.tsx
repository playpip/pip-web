'use client'

// The top of Home: your stretch of the road, what to do next, and the button
// that does it (Will, 2027-01-02). It took the place of the "Next up" card, the
// ladder's strip and the Play button, which said the same table three times.
//
// The road in it is the real one (Road `peek`), so your piece walks here when
// you come back from a table. A tap on it opens the whole thing.

import { useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Moon, Play } from 'lucide-react'
import { track } from '@/lib/analytics'
import { homeRoad, lateKeys, nextOn, placeAt } from '@/lib/road/next'
import { ladderRoad, lateRoad, standingAt, stepsDone } from '@/lib/road/steps'
import { sound } from '@/lib/sound'
import { useMoney } from '@/lib/useMoney'
import { Road } from './Road'
import { Keys, PlaceArt } from './RoadPanel'
import { useRoadPlayer } from './useRoadPlayer'
import { useWalk } from './walk'

const LAST_OF_ROOM = (step: number) => step % 5 === 4
const nothing = () => {}

/** Drawn once the profile has been read: the walk starts from what it says. */
export function RoadCard({ playing }: { playing: boolean }) {
  const player = useRoadPlayer()
  const which = homeRoad(player)
  // Keyed: the two roads keep their own place, and the walk reads it as it mounts.
  return <Card key={which} late={which === 'late'} playing={playing} player={player} />
}

function Card({
  late,
  playing,
  player,
}: {
  late: boolean
  /** A table is open: the card over this one goes back to it, so no button here. */
  playing: boolean
  player: ReturnType<typeof useRoadPlayer>
}) {
  const router = useRouter()
  const money = useMoney()
  const { records } = player
  const bends = useMemo(() => (late ? lateRoad(records) : ladderRoad(records)), [late, records])
  const standing = standingAt(bends)
  const walk = useWalk(late ? 'late' : 'ladder', standing, LAST_OF_ROOM)
  const at = placeAt(bends)
  const on = nextOn(late ? 'late' : 'ladder', bends, player, money)
  const name = late ? 'After hours' : 'The Ladder'
  const href = late ? '/game/late' : '/game/ladder'
  const done = stepsDone(bends)
  const of = bends.reduce((n, b) => n + b.steps.length, 0)
  // The way into After hours, said once it is close enough to want.
  const keys = lateKeys(player)
  const near = !late && keys[0].done

  return (
    <motion.section
      aria-label={name}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="@container w-full"
    >
      <div className="grid overflow-hidden rounded-3xl border border-foreground/10 bg-foreground/[0.02] @[46rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Link
          href={href}
          onClick={() => sound.play('tap')}
          aria-label={`${name}, ${done} of ${of} steps. Open the road`}
          className="group relative isolate h-[17.5rem] overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-inset @[46rem]:order-2 @[46rem]:h-auto @[46rem]:min-h-[25rem]"
        >
          {/* Drawn larger and shrunk, so more of the road is in the window. */}
          <div
            inert
            className="absolute top-0 left-0 size-[133.34%] origin-top-left scale-75 transition-transform duration-500 group-hover:scale-[0.77] motion-reduce:transition-none"
          >
            <Road
              label={name}
              bends={bends}
              standing={standing}
              walk={walk}
              onStep={nothing}
              onPlace={nothing}
              onView={nothing}
              placeNote={() => null}
              peek
            />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-linear-to-b from-background/70 via-transparent via-25% to-transparent"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-background to-transparent @[46rem]:hidden"
          />
          <span className="absolute top-3 left-4 flex items-center gap-1.5 font-semibold">
            {late && <Moon aria-hidden className="size-4 text-pip" />}
            {name}
          </span>
          <span className="absolute top-3 right-3 hidden rounded-full bg-popover/90 px-3 py-1 text-xs font-semibold tabular-nums @[16rem]:block">
            {done} of {of} steps
          </span>
        </Link>

        <div className="flex min-w-0 flex-col gap-4 p-4 @[46rem]:justify-center @[46rem]:p-7">
          <div className="flex items-center gap-3">
            {on.kind === 'free' && (
              <PlaceArt
                name="kitchen"
                className="mx-0 hidden h-24 w-28 shrink-0 @[18rem]:block @[46rem]:hidden"
              />
            )}
            <div className="min-w-0">
              {on.kind === 'free' && (
                <PlaceArt name="kitchen" className="mx-0 mb-4 hidden h-40 @[46rem]:block" />
              )}
              <p className="text-sm font-medium text-pip">
                {on.kind === 'free'
                  ? 'Way back in'
                  : on.kind === 'step'
                    ? `Next at ${at.title}`
                    : 'Next'}
              </p>
              <h2 className="mt-0.5 text-2xl font-semibold leading-tight tracking-tight text-balance @[46rem]:text-3xl">
                {on.kind === 'gate' ? 'Get into After hours' : on.title}
              </h2>
              {on.kind !== 'gate' && (
                <p className="mt-1.5 text-sm text-muted-foreground @[46rem]:text-base">{on.line}</p>
              )}
            </div>
          </div>
          {on.kind === 'gate' && (
            <div className="-mx-2">
              <Keys keys={keys} />
            </div>
          )}
          {!playing && (
            <button
              type="button"
              onClick={() => {
                sound.play('tap')
                track('home-play-tapped')
                router.push(
                  on.kind === 'gate'
                    ? on.href
                    : `${on.href}${on.href.includes('?') ? '&' : '?'}from=home`,
                )
              }}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-center font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
            >
              {on.kind !== 'gate' && (
                <Play aria-hidden className="hidden size-4 shrink-0 fill-current @[16rem]:block" />
              )}
              {on.go}
              {on.kind === 'step' && (
                <span className="hidden font-medium opacity-70 @[18rem]:inline">
                  {money(at.about.buyIn)}
                </span>
              )}
            </button>
          )}
          {near && (
            <Link
              href="/game/late"
              onClick={() => sound.play('tap')}
              className="flex items-center gap-2 self-start text-sm text-muted-foreground transition hover:text-foreground"
            >
              <Moon aria-hidden className="size-4 shrink-0 text-pip" />
              After hours: {keys.filter((k) => k.done).length} of {keys.length} keys. See how to get
              in
            </Link>
          )}
        </div>
      </div>
    </motion.section>
  )
}
