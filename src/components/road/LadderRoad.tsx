'use client'

// The ladder as a road (Will, 2027-01-02): ten rooms, five steps at each, and
// The Invitational at the far end. The rules are lib/road/steps.
//
// **Every way on goes to the table's own page**, as it did from the grid: that
// is where the buy-in is confirmed, and the one place that says why a table is
// shut. Nothing here decides whether you may sit down.

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PageShell } from '@/components/PageShell'
import { InvitationalTile } from '@/components/menu/InvitationalTile'
import { TablesTabs } from '@/components/menu/TablesTabs'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { type Venue, tablePagePath } from '@/config/venues'
import { type Bend, type Mark, ladderRoad, marksFor, standingAt, stepsDone } from '@/lib/road/steps'
import { sound } from '@/lib/sound'
import { useMoney } from '@/lib/useMoney'
import { useSpendableRoll } from '@/lib/useSpendableRoll'
import { cn } from '@/lib/utils'
import { useProfile } from '@/store/profile'
import { Road } from './Road'
import { OnButton, PlaceArt, RoadLayout, RoadProgress, StepList } from './RoadPanel'
import { Pip } from './Stone'
import { useWalk } from './walk'
import { ViewButton } from './view'

const LAST_OF_ROOM = (step: number) => step % 5 === 4

/** Drawn once the profile has been read: the walk starts from what it says. */
export function LadderRoad() {
  const router = useRouter()
  const money = useMoney()
  const spendable = useSpendableRoll()
  const records = useProfile((s) => s.venueRecords)
  const bends = useMemo(() => ladderRoad(records), [records])
  const standing = standingAt(bends)
  const walk = useWalk('ladder', standing, LAST_OF_ROOM)
  const steps = bends.flatMap((b) => b.steps)
  const next = steps[standing] ?? null
  // Where you are: the room of your next step, or the last once they are all done.
  const at = bends.find((b) => b.steps.some((s) => s.id === next?.id)) ?? bends[bends.length - 1]
  const [view, setView] = useState<Bend<Venue>>(at)
  const [open, setOpen] = useState<Bend<Venue> | null>(null)

  const short = spendable < at.about.buyIn
  const on = (
    <OnButton href={tablePagePath(at.about)}>
      {short
        ? `${at.title} · need ${money(at.about.buyIn)}`
        : `Play · buy-in ${money(at.about.buyIn)}`}
    </OnButton>
  )

  return (
    <PageShell leading="back" fill>
      <RoadLayout
        panel={
          <>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">The Ladder</h1>
              <div className="mt-1">
                <RoadProgress done={stepsDone(bends)} of={steps.length} />
              </div>
            </div>
            <PlaceArt name={at.art} className="h-44" />
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{at.title}</h2>
              <p className="text-sm text-muted-foreground">{at.about.tagline}</p>
            </div>
            <StepList steps={at.steps} accent={at.accent} next={next?.id ?? null} />
            <div className="mt-auto">{on}</div>
          </>
        }
        road={
          <Road
            label="The Ladder"
            bends={bends}
            standing={standing}
            walk={walk}
            onView={setView}
            onPlace={setOpen}
            onStep={(bend) => setOpen(bend)}
            placeNote={(bend) => (
              <>
                <span className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                  Buy-in {money(bend.about.buyIn)}
                </span>
                <MarkRow marks={marksFor(records[bend.id])} accent={bend.accent} />
              </>
            )}
            header={
              <>
                <div className="flex items-start justify-between gap-2">
                  <TablesTabs on="ladder" className="min-w-0" />
                  <ViewButton view="road" />
                </div>
                <h1 className="sr-only @4xl:hidden">The Ladder</h1>
                <p aria-live="polite" className="mt-2 px-1 text-sm font-semibold">
                  {view.title}
                </p>
              </>
            }
            footer={
              <div className="mx-auto flex max-w-md flex-col gap-2.5">
                <p className="flex items-baseline justify-between gap-3 px-1">
                  <span className="font-semibold">{next?.label ?? 'Every step done'}</span>
                  <span className="text-sm text-muted-foreground">{at.title}</span>
                </p>
                {on}
              </div>
            }
            end={
              <div className="w-full max-w-64">
                <InvitationalTile />
              </div>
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
