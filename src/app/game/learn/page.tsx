'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { ArrowRight, Calculator, Lock, RotateCcw, Target } from 'lucide-react'
import { CourseShelf } from '@/components/learn/CourseShelf'
import { MistakesReady } from '@/components/mistakes/MistakesReady'
import { PageShell } from '@/components/PageShell'
import { LearnRoad } from '@/components/road/LearnRoad'
import { useRoadView, ViewButton } from '@/components/road/view'
import { Splash } from '@/components/Splash'
import { InApp } from '@/components/learn/place'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { characterById } from '@/config/cast'
import { MISTAKES_DRILL } from '@/config/drills'
import { included, membershipFor } from '@/config/membership'
import { sound } from '@/lib/sound'
import { useHydrated } from '@/lib/useHydrated'
import { useEntitlement, useMembership } from '@/store/entitlement'

// `/game/learn`: Webb's shelf inside the app, with the sidebar. The same
// course as /learn, which stays the public page a search lands on; this one
// keeps a player in the app rather than walking them out to the website.

function DoCard({
  href,
  icon: Icon,
  title,
  aside,
  children,
}: {
  href: string
  icon: typeof Calculator
  title: string
  /** Beside the title, at the far end: a count, or a padlock. */
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      onClick={() => sound.play('tap')}
      className="group block rounded-2xl border border-foreground/10 p-5 transition hover:border-foreground/20 hover:bg-foreground/[0.02]"
    >
      <Icon className="size-5 text-muted-foreground transition group-hover:text-foreground" />
      <h3 className="mt-3 flex items-center gap-1.5 font-semibold tracking-tight">
        {title}
        <ArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
        {aside && <span className="ml-auto">{aside}</span>}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{children}</p>
    </Link>
  )
}

/**
 * Your mistakes, first of the things to do: it draws on every level, so it sits
 * beside the course and not in it. In the app only; a visitor to /learn has none.
 */
function MistakesCard() {
  const hydrated = useHydrated()
  const member = useEntitlement()
  const known = useMembership((s) => s.checked)
  const allowed = included(MISTAKES_DRILL, member)
  const gated = known && !allowed
  return (
    <DoCard
      href={gated ? membershipFor('drills') : MISTAKES_DRILL.href}
      icon={RotateCcw}
      title={MISTAKES_DRILL.title}
      aside={
        gated ? (
          <Lock className="size-4 text-muted-foreground" />
        ) : (
          hydrated && allowed && <MistakesReady />
        )
      }
    >
      {MISTAKES_DRILL.blurb}
      {gated && ' Comes with the membership.'}
    </DoCard>
  )
}

/** Webb's road, or the shelf it grew out of (components/road/view). */
export default function Page() {
  const hydrated = useHydrated()
  const view = useRoadView()
  if (!hydrated) return <Splash />
  return view === 'road' ? <LearnRoad /> : <Shelf />
}

function Shelf() {
  const router = useRouter()
  const webb = characterById('webb')
  return (
    <PageShell leading="back" backLabel="Back" onBack={() => router.push('/game')}>
      {/* The shelf on the left; the two things to do beside it once the
          column has room (measured in rem, so the sidebar counts). */}
      {/* The same enter every other menu screen has (SectionScreen): without
          it this was the one tab of the bottom bar that just appeared. */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="@container flex w-full flex-col gap-8"
      >
        <header className="flex items-center gap-4 px-1">
          {webb && <PlayerAvatar spec={webb.avatar} size={56} />}
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Learn with Webb</h1>
            <p className="mt-1 text-muted-foreground">Wrote the book. This is the shelf.</p>
          </div>
          <span className="ml-auto">
            <ViewButton view="list" />
          </span>
        </header>
        <div className="grid grid-cols-1 items-start gap-8 @5xl:grid-cols-[minmax(0,1fr)_19rem]">
          <InApp>
            <CourseShelf />
          </InApp>
          <section className="grid gap-4 @2xl:grid-cols-2 @5xl:sticky @5xl:top-6 @5xl:grid-cols-1">
            <MistakesCard />
            <DoCard href="/game/drills" icon={Target} title="Drills">
              One question at a time, dealt fresh and marked by the engine.
            </DoCard>
            <DoCard
              href="/game/learn/poker-odds-calculator"
              icon={Calculator}
              title="Poker odds calculator"
            >
              Your two cards, the board if there is one, and how many people you are against.
            </DoCard>
          </section>
        </div>
      </motion.div>
    </PageShell>
  )
}
