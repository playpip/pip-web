'use client'

// The ladder as a road (Will, 2027-01-02): ten rooms and The Invitational past
// them, five steps at each. The rules are lib/road/steps.
//
// **Every way on goes to the table's own page**, as it did from the grid: that
// is where the buy-in is confirmed, and the one place that says why a table is
// shut. Nothing here decides whether you may sit down.

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Moon, Sun } from 'lucide-react'
import { PageShell } from '@/components/PageShell'
import { TablesTabs } from '@/components/menu/TablesTabs'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import {
  AFTER_HOURS_EXAM,
  KITCHEN_TABLE,
  type Venue,
  tablePagePath,
  venueById,
} from '@/config/venues'
import { examFor, examPassed } from '@/lib/exams'
import {
  type Bend,
  type Mark,
  ladderRoad,
  lateRoad,
  marksFor,
  rebuildAt,
  standingAt,
  stepsDone,
} from '@/lib/road/steps'
import { rungBefore } from '@/lib/sitDown'
import { sound } from '@/lib/sound'
import { useMoney } from '@/lib/useMoney'
import { useFreerollOnOffer, useSpendableRoll } from '@/lib/useSpendableRoll'
import { cn } from '@/lib/utils'
import { useProfile } from '@/store/profile'
import { useRoadFriends } from './friends'
import { Road } from './Road'
import { OnButton, PlaceArt, RoadLayout, RoadProgress, StepList } from './RoadPanel'
import { Pip } from './Stone'
import { useWalk } from './walk'
import { ViewButton } from './view'

const LAST_OF_ROOM = (step: number) => step % 5 === 4

/** Drawn once the profile has been read: the walk starts from what it says. */
export function LadderRoad({ late = false }: { late?: boolean }) {
  const router = useRouter()
  const money = useMoney()
  const spendable = useSpendableRoll()
  const records = useProfile((s) => s.venueRecords)
  const exams = useProfile((s) => s.exams)
  const bends = useMemo(() => (late ? lateRoad(records) : ladderRoad(records)), [late, records])
  const standing = standingAt(bends)
  const walk = useWalk(late ? 'late' : 'ladder', standing, LAST_OF_ROOM)
  const friends = useRoadFriends(late ? 'late' : 'ladder')
  const steps = bends.flatMap((b) => b.steps)
  const next = steps[standing] ?? null
  // Where you are: the room of your next step, or the last once they are all done.
  const at = bends.find((b) => b.steps.some((s) => s.id === next?.id)) ?? bends[bends.length - 1]
  const [view, setView] = useState<Bend<Venue>>(at)
  const [open, setOpen] = useState<Bend<Venue> | null>(null)

  /** The room that has to be won before this one opens, if it has not been. */
  const before = (bend: Bend<Venue>) => {
    const { requiresWin } = bend.about
    if (requiresWin && !((records[requiresWin]?.won ?? 0) > 0))
      return venueById(requiresWin) ?? null
    return rungBefore(bend.about, records)
  }

  // Out of chips, the one way on is the freeroll; short of this room only, it is
  // the dearest one already behind you.
  const broke = useFreerollOnOffer()
  const short = spendable < at.about.buyIn
  const rebuild = short && !broke ? rebuildAt(bends, at, spendable) : null
  const name = late ? 'After hours' : 'The Ladder'
  // What is in front of After hours, in the order to do it.
  const shut = !late
    ? null
    : !((records.mainevent?.won ?? 0) > 0)
      ? { href: '/game/ladder', label: 'Win The Main Event first' }
      : !examPassed(exams, AFTER_HOURS_EXAM)
        ? {
            href: `/game/exam/${AFTER_HOURS_EXAM}`,
            label: `Pass the ${examFor(AFTER_HOURS_EXAM)?.title} exam`,
          }
        : null
  const freeLine = `Out of chips. It costs nothing to sit down, and the winner gets ${money(KITCHEN_TABLE.prize)}. Your place on the road is kept.`
  const on = shut ? (
    <OnButton href={shut.href} locked>
      {shut.label}
    </OnButton>
  ) : broke ? (
    <OnButton href={tablePagePath(KITCHEN_TABLE)}>Play free</OnButton>
  ) : rebuild ? (
    <OnButton href={tablePagePath(rebuild.about)}>Play {rebuild.title}</OnButton>
  ) : (
    <OnButton href={tablePagePath(at.about)}>
      {/* Less of it where large text leaves no room: the table's page says the
          price next. */}
      <span>
        {short ? (
          <>
            <span className="hidden @[18rem]:inline">{at.title} · need </span>
            <span className="@[18rem]:hidden">Need </span>
            {money(at.about.buyIn)}
          </>
        ) : (
          <>
            Play
            <span className="hidden @[18rem]:inline"> · buy-in {money(at.about.buyIn)}</span>
          </>
        )}
      </span>
    </OnButton>
  )

  return (
    <PageShell
      leading="back"
      backLabel={late ? 'The Ladder' : undefined}
      onBack={late ? () => router.push('/game/ladder') : undefined}
      fill
    >
      <RoadLayout
        panel={
          <>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
              <div className="mt-1">
                <RoadProgress done={stepsDone(bends)} of={steps.length} />
              </div>
            </div>
            {broke && !shut ? (
              <>
                <PlaceArt name="kitchen" className="h-52" />
                <div>
                  <h2 className="text-xl font-semibold tracking-tight">{KITCHEN_TABLE.name}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{freeLine}</p>
                </div>
              </>
            ) : (
              <>
                <PlaceArt name={at.art} className="h-44" />
                <div>
                  <h2 className="text-xl font-semibold tracking-tight">{at.title}</h2>
                  <p className="text-sm text-muted-foreground">{at.about.tagline}</p>
                </div>
                <StepList steps={at.steps} accent={at.accent} next={next?.id ?? null} />
                {rebuild && !shut && (
                  <p className="text-sm text-muted-foreground">
                    {at.title} needs {money(at.about.buyIn)}.
                  </p>
                )}
              </>
            )}
            <div className="mt-auto">{on}</div>
          </>
        }
        road={
          <Road
            label={name}
            bends={bends}
            standing={standing}
            walk={walk}
            friends={friends}
            onView={setView}
            onPlace={setOpen}
            onStep={(bend) => setOpen(bend)}
            placeNote={(bend) => (
              <>
                <span className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                  {before(bend)
                    ? `Win ${before(bend)?.name} first`
                    : `Buy-in ${money(bend.about.buyIn)}`}
                </span>
                <MarkRow marks={marksFor(records[bend.id])} accent={bend.accent} />
              </>
            )}
            header={
              <>
                <div className="flex items-start justify-between gap-2">
                  {late ? (
                    <p className="flex min-h-11 min-w-0 items-center gap-2 px-1 text-lg font-semibold tracking-tight">
                      <Moon aria-hidden className="size-5 shrink-0 text-pip" />
                      <span className="truncate">After hours</span>
                    </p>
                  ) : (
                    <TablesTabs on="ladder" className="min-w-0" oneRow />
                  )}
                  {!late && <ViewButton view="road" />}
                </div>
                <h1 className="sr-only @4xl:hidden">{name}</h1>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p
                    aria-live="polite"
                    className="hidden min-w-0 truncate px-1 text-sm font-semibold @[18rem]:block"
                  >
                    {view.title}
                  </p>
                  <Link
                    href={late ? '/game/ladder' : '/game/late'}
                    onClick={() => sound.play('tap')}
                    className="flex shrink-0 items-center gap-1.5 rounded-full bg-popover px-3 py-1.5 text-xs font-semibold shadow-md shadow-black/40 transition active:scale-95"
                  >
                    {late ? (
                      <Sun aria-hidden className="size-3.5" />
                    ) : (
                      <Moon aria-hidden className="size-3.5 text-pip" />
                    )}
                    {late ? 'The Ladder' : 'After hours'}
                  </Link>
                </div>
              </>
            }
            footer={
              <div className="mx-auto flex max-w-md flex-col gap-2.5">
                {broke && !shut ? (
                  <div className="flex items-center gap-3 rounded-3xl bg-popover p-3 shadow-lg shadow-black/50">
                    <PlaceArt
                      name="kitchen"
                      className="mx-0 hidden h-24 w-28 shrink-0 @[18rem]:block"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">{KITCHEN_TABLE.name}</p>
                      {/* Large text has no room for it over the road; the table's page
                          says the same. */}
                      <p className="mt-0.5 hidden text-sm text-muted-foreground @[18rem]:block">
                        {freeLine}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="hidden items-baseline justify-between gap-3 px-1 @[18rem]:flex">
                    <span className="font-semibold">
                      {rebuild && !shut
                        ? `${at.title} needs ${money(at.about.buyIn)}`
                        : (next?.label ?? 'Every step done')}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {rebuild && !shut ? `You have ${money(spendable)}` : at.title}
                    </span>
                  </p>
                )}
                {on}
              </div>
            }
            end={
              late ? (
                <p className="max-w-xs text-center text-sm text-muted-foreground text-balance">
                  The sun comes up. Nobody mentions it.
                </p>
              ) : (
                <Link
                  href="/game/late"
                  onClick={() => sound.play('tap')}
                  className="flex max-w-xs flex-col items-center gap-2 rounded-3xl px-6 py-4 text-center transition hover:bg-foreground/[0.04]"
                >
                  <Moon aria-hidden className="size-8 text-pip" />
                  <span className="text-xl font-semibold tracking-tight">After hours</span>
                  <span className="text-sm text-muted-foreground text-balance">
                    The same ten rooms, once the crowd has gone home. Sharper regulars, faster
                    blinds.
                  </span>
                </Link>
              )
            }
          />
        }
      />

      <Sheet open={open !== null} onOpenChange={(isOpen) => !isOpen && setOpen(null)}>
        {open && (
          <SheetContent title={open.title} onClose={() => setOpen(null)}>
            <div className="flex flex-col gap-5 px-5 pb-5">
              <PlaceArt name={open.art} className="h-40" />
              <p className="text-muted-foreground">
                {open.about.tagline} Buy-in {money(open.about.buyIn)}, {money(open.about.prize)} to
                win.
              </p>
              <StepList steps={open.steps} accent={open.accent} next={next?.id ?? null} />
              <ul className="flex flex-col gap-2">
                {marksFor(records[open.id]).map((mark) => (
                  <li
                    key={mark.id}
                    className="flex items-center gap-3 rounded-2xl bg-foreground/[0.05] px-4 py-3"
                  >
                    <Pip on={mark.done} accent={open.accent} size="size-6 shrink-0" />
                    <span className="flex-1 font-medium">{mark.label}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {mark.done ? 'Done' : mark.note}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => {
                  sound.play('tap')
                  router.push(tablePagePath(open.about))
                }}
                className="min-h-13 rounded-2xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
              >
                Open the table
              </button>
            </div>
          </SheetContent>
        )}
      </Sheet>
    </PageShell>
  )
}

function MarkRow({ marks, accent }: { marks: readonly Mark[]; accent: string }) {
  const done = marks.filter((m) => m.done).length
  return (
    <span className={cn('mt-1.5 flex gap-1')}>
      {marks.map((mark) => (
        <Pip key={mark.id} on={mark.done} accent={accent} size="size-4" />
      ))}
      <span className="sr-only">
        {done} of {marks.length} marks
      </span>
    </span>
  )
}
