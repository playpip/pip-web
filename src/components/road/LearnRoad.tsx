'use client'

// Webb's course as a road (Will, 2027-01-02: "learn with Webb needs the same 3D
// ladder"). The same lessons, drills and tour as the shelf (learn/CourseShelf),
// in the order to do them. The shelf is one tap away, and holds what there is
// to read.
//
// **A members' step says so and goes where the shelf's row goes**: a lesson or a
// drill you cannot open yet keeps its place on the road, and its button reads
// what the membership is (docs/membership.md: invited, never uninvited).

import { AFTER_HOURS_EXAM } from '@/config/venues'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { PageShell } from '@/components/PageShell'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { drillHref } from '@/components/drills/exit'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { characterById } from '@/config/cast'
import { canPlayDrill, drillKind, membershipForDrill } from '@/config/drills'
import { guideBySlug } from '@/config/learn'
import { included, membershipFor } from '@/config/membership'
import { canTakeLesson, lessonById, membershipForLesson } from '@/config/lessons'
import { EXAM_PASS, EXAM_SIZE, examFor } from '@/lib/exams'
import {
  type Bend,
  DRILL_STEP_ANSWERS,
  type LearnItem,
  type LearnStop,
  learnItemId,
  learnRoad,
  standingAt,
  stepsDone,
} from '@/lib/road/steps'
import { sound } from '@/lib/sound'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { useProfile } from '@/store/profile'
import { useRoadFriends } from './friends'
import { Road } from './Road'
import { NextStep, OnButton, PlaceArt, RoadLayout, RoadProgress, StepList } from './RoadPanel'
import { useWalk } from './walk'
import { ViewButton } from './view'

interface Way {
  title: string
  line: string
  href: string
  /** What the button says. */
  go: string
  locked: boolean
}

/** What an item says, and where a tap on it goes for this player. */
function wayTo(item: LearnItem, member: boolean, known: boolean): Way {
  if (item.kind === 'tour')
    return {
      title: 'The tour',
      line: 'The order of play and what beats what, in eight short pages.',
      href: '/game/learn/tour',
      go: 'Take the tour',
      locked: false,
    }
  if (item.kind === 'lesson') {
    const lesson = lessonById(item.id)
    const locked = known && !canTakeLesson(lesson, member)
    return {
      title: lesson.title,
      line: lesson.hook,
      href: locked ? membershipForLesson(item.id) : `/game/lessons/${item.id}`,
      go: locked ? 'See the membership' : 'Play the lesson',
      locked,
    }
  }
  if (item.kind === 'exam') {
    const exam = examFor(item.level)
    if (!exam) throw new Error(`No exam at level ${item.level}`)
    const locked = known && !included(exam, member)
    return {
      title: `${exam.title}, the exam`,
      line: `${exam.line} ${EXAM_SIZE} spots, ${EXAM_PASS} to pass.${exam.level === AFTER_HOURS_EXAM ? ' It is one of the three keys to After hours.' : ''}`,
      href: locked ? membershipFor('lessons') : `/game/exam/${exam.level}`,
      go: locked ? 'See the membership' : 'Sit the exam',
      locked,
    }
  }
  const kind = drillKind(item.id)
  const locked = known && !canPlayDrill(kind, member)
  return {
    title: kind.title,
    line: kind.blurb,
    href: locked ? membershipForDrill(item.id) : drillHref(item.id, 'app'),
    go: locked ? 'See the membership' : 'Practise',
    locked,
  }
}

/** Drawn once the profile has been read: the walk starts from what it says. */
export function LearnRoad() {
  const router = useRouter()
  const webb = characterById('webb')
  const member = useEntitlement()
  // A padlock waits for the membership to be known, as on the shelf.
  const known = useMembership((s) => s.checked)
  const lessons = useProfile((s) => s.lessons)
  const drills = useProfile((s) => s.drills)
  const handsPlayed = useProfile((s) => s.stats.handsPlayed)
  const exams = useProfile((s) => s.exams)
  const bends = useMemo(
    () => learnRoad({ lessons, drills, handsPlayed, exams }),
    [lessons, drills, handsPlayed, exams],
  )
  const friends = useRoadFriends('learn')
  const steps = bends.flatMap((b) => b.steps)
  const items = bends.flatMap((b) => b.about.items)
  const standing = standingAt(bends)
  const walk = useWalk('learn', standing, (i) => {
    // The last step of a level, which is not the last of a bend when it runs on.
    const level = (n: number) => bends.find((b) => b.steps.some((s) => s.id === steps[n]?.id))?.sub
    return level(i) !== level(i + 1)
  })
  const next = steps[standing] ?? null
  const at = bends.find((b) => b.steps.some((s) => s.id === next?.id)) ?? bends[bends.length - 1]
  const [view, setView] = useState<Bend<LearnStop>>(at)
  const [item, setItem] = useState<LearnItem | null>(null)
  const [place, setPlace] = useState<Bend<LearnStop> | null>(null)

  const way = items[standing] ? wayTo(items[standing], member, known) : null
  const on = way ? (
    <OnButton href={way.href} locked={way.locked}>
      {way.go}
    </OnButton>
  ) : (
    <OnButton href="/game/drills">Keep practising</OnButton>
  )
  const levelSteps = bends.filter((b) => b.sub === at.sub).flatMap((b) => b.steps)
  const tapped = item ? wayTo(item, member, known) : null

  return (
    <PageShell leading="back" backLabel="Back" onBack={() => router.push('/game')} fill>
      <RoadLayout
        panel={
          <>
            <div className="flex items-center gap-3">
              {webb && <PlayerAvatar spec={webb.avatar} size={48} />}
              <h1 className="text-2xl font-semibold tracking-tight">Learn with Webb</h1>
            </div>
            <RoadProgress done={stepsDone(bends)} of={steps.length} />
            <PlaceArt name={`learn-${at.about.level.level}`} className="h-44" />
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{at.about.level.title}</h2>
              <p className="text-sm text-muted-foreground">{at.about.level.blurb}</p>
            </div>
            <StepList steps={levelSteps} accent={at.accent} next={next?.id ?? null} />
            <div className="mt-auto">{on}</div>
          </>
        }
        road={
          <Road
            label="Learn with Webb"
            bends={bends}
            standing={standing}
            walk={walk}
            friends={friends}
            onView={setView}
            onPlace={setPlace}
            onStep={(bend, i) => setItem(bend.about.items[i])}
            placeNote={(bend) => (
              <span className="mt-0.5 text-xs text-muted-foreground">
                {bend.sub} · {bend.about.level.level === 1 ? 'Free' : 'Members'}
              </span>
            )}
            header={
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  {webb && (
                    <PlayerAvatar
                      spec={webb.avatar}
                      size={40}
                      className="hidden shrink-0 @[14rem]:block"
                    />
                  )}
                  <div className="min-w-0">
                    <h1 className="truncate font-semibold leading-tight tracking-tight @4xl:hidden">
                      Learn<span className="hidden @[14rem]:inline"> with Webb</span>
                    </h1>
                    <p
                      aria-live="polite"
                      className="hidden truncate text-sm text-muted-foreground @[18rem]:block"
                    >
                      {view.about.level.title}
                    </p>
                  </div>
                </div>
                <ViewButton view="road" />
              </div>
            }
            footer={
              <div className="mx-auto flex max-w-md flex-col gap-2.5">
                <NextStep
                  where={way ? `Next in ${at.about.level.title}` : 'Learn with Webb'}
                  title={way?.title ?? 'Every step done'}
                  line={way?.line ?? 'Practice is the part that never finishes.'}
                  className="px-1"
                />
                {on}
              </div>
            }
            end={
              <div className="flex max-w-xs flex-col items-center gap-2 text-center">
                {webb && <PlayerAvatar spec={webb.avatar} size={72} />}
                <p className="text-xl font-semibold tracking-tight">End of the book</p>
                <p className="text-sm text-muted-foreground text-balance">
                  Webb says there is always another chapter. He has not said when.
                </p>
              </div>
            }
          />
        }
      />

      <Sheet open={tapped !== null} onOpenChange={(isOpen) => !isOpen && setItem(null)}>
        {tapped && item && (
          <SheetContent title={tapped.title} onClose={() => setItem(null)}>
            <div className="flex flex-col gap-5 px-5 pb-5">
              <p className="text-muted-foreground">
                {tapped.line}
                {tapped.locked && ' Comes with the membership.'}
              </p>
              {item.kind === 'drill' && (
                <p className="text-sm text-muted-foreground">
                  {steps.find((s) => s.id === learnItemId(item))?.done
                    ? 'Step done.'
                    : `Answer ${DRILL_STEP_ANSWERS} to tick it off. ${Math.min(DRILL_STEP_ANSWERS, drills[item.id]?.answered ?? 0)} so far.`}
                </p>
              )}
              <OnButton href={tapped.href} locked={tapped.locked}>
                {tapped.go}
              </OnButton>
            </div>
          </SheetContent>
        )}
      </Sheet>

      <Sheet open={place !== null} onOpenChange={(isOpen) => !isOpen && setPlace(null)}>
        {place && (
          <SheetContent title={place.about.level.title} onClose={() => setPlace(null)}>
            <div className="flex flex-col gap-5 px-5 pb-6">
              <PlaceArt name={place.art} className="h-40" />
              <p className="text-muted-foreground">{place.about.level.blurb}</p>
              <StepList
                steps={bends.filter((b) => b.sub === place.sub).flatMap((b) => b.steps)}
                accent={place.accent}
                next={next?.id ?? null}
              />
              <Reading level={place.about.level} />
            </div>
          </SheetContent>
        )}
      </Sheet>
    </PageShell>
  )
}

/** What there is to read on a level, free on all of them. */
function Reading({ level }: { level: LearnStop['level'] }) {
  const guides = level.items.flatMap((i) => (i.kind === 'guide' ? [guideBySlug(i.slug)] : []))
  if (guides.length === 0) return null
  return (
    <div>
      <p className="text-sm font-medium text-muted-foreground">Read, free</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {guides.map(
          (guide) =>
            guide && (
              <Link
                key={guide.slug}
                href={`/game/learn/${guide.slug}`}
                onClick={() => sound.play('tap')}
                className="rounded-xl bg-foreground/[0.06] px-3 py-2 text-sm font-medium transition hover:bg-foreground/[0.12]"
              >
                {guide.title}
              </Link>
            ),
        )}
      </div>
    </div>
  )
}
