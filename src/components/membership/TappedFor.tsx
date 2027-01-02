'use client'

// The answer to the tap, in place of the page's own headline.
//
// Every padlock in the app goes to `/membership` with `?for=<feature id>`
// (`membershipFor` in config/membership.ts). Until 2026-12-23 the answer was a
// box under the headline: the feature's whole blurb, then lists of what it
// holds, 619 pixels down a phone. Now the tapped thing *is* the top of the page:
// its name, one line, a picture of it, and Join. The blurb and the lists are in
// a fold under that.
//
// A tap that names something narrower than its feature gets that thing's own
// name and line: a drill (`&drill=`), a twist (`&table=`), a lesson
// (`&lesson=`) or a shop item (`&item=`).
//
// **`useTapped` is null without a `?for=` it recognises**, and before
// hydration, so the static HTML and the markdown mirror are the plain page for
// everybody. The query string is read from `window.location` rather than
// `useSearchParams`, which would suspend the prerendered page.
//
// **Each picture loads on its own**, on the client, so nobody's page carries
// the drill generator, the course or the shop but the one who tapped it. Every
// one is drawn from the product's own code and configs, never typed out.
//
// A tap on the review also names the session already kept on this device
// (`waitingSessionLine`), read from local storage. Nothing is sent anywhere.

import dynamic from 'next/dynamic'
import { ChevronDown, Star } from 'lucide-react'
import { MistakePicture } from '@/components/membership/Pictures'
import { RoomPicture, RoomPoints } from '@/components/membership/MultiplayerSpotlight'
import { SAMPLED_DRILLS, tappedDrill } from '@/config/drills'
import { tappedLesson } from '@/config/lessons'
import { type MembershipFeature, tappedFeature } from '@/config/membership'
import { tappedShopItem, tappedShopLine } from '@/config/shop'
import { tappedFamily } from '@/config/venues'
import { FREE_REPORT_COPY } from '@/lib/membership/freeReport'
import type { MembershipSamples } from '@/lib/membership/pageSamples'
import { waitingSessionLine } from '@/lib/review/highlights'
import { loadReview } from '@/lib/review/session'
import { useHydrated } from '@/lib/useHydrated'
import { useMoney } from '@/lib/useMoney'

const TappedSpot = dynamic(() => import('./TappedSpot').then((m) => m.TappedSpot), {
  ssr: false,
})

const TappedOmaha = dynamic(() => import('./TappedOmaha').then((m) => m.TappedOmaha), {
  ssr: false,
})

const TappedShortDeck = dynamic(() => import('./TappedShortDeck').then((m) => m.TappedShortDeck), {
  ssr: false,
})

const TappedHiLo = dynamic(() => import('./TappedHiLo').then((m) => m.TappedHiLo), {
  ssr: false,
})

const TappedDeepStack = dynamic(() => import('./TappedDeepStack').then((m) => m.TappedDeepStack), {
  ssr: false,
})

const TappedDrillSpot = dynamic(() => import('./TappedDrillSpot').then((m) => m.TappedDrillSpot), {
  ssr: false,
})

const TappedLesson = dynamic(() => import('./TappedLesson').then((m) => m.TappedLesson), {
  ssr: false,
})

const TappedMultiplayer = dynamic(
  () => import('./TappedMultiplayer').then((m) => m.TappedMultiplayer),
  {
    ssr: false,
  },
)

const TappedBots = dynamic(() => import('./TappedBots').then((m) => m.TappedBots), {
  ssr: false,
})

const TappedBlackjack = dynamic(() => import('./TappedBlackjack').then((m) => m.TappedBlackjack), {
  ssr: false,
})

const TappedCoaching = dynamic(() => import('./TappedCoaching').then((m) => m.TappedCoaching), {
  ssr: false,
})

const TappedFamily = dynamic(() => import('./TappedFamily').then((m) => m.TappedFamily), {
  ssr: false,
})

const TappedQuick = dynamic(() => import('./TappedQuick').then((m) => m.TappedQuick), {
  ssr: false,
})

const TappedGodView = dynamic(() => import('./TappedGodView').then((m) => m.TappedGodView), {
  ssr: false,
})

const TappedDaily = dynamic(() => import('./TappedDaily').then((m) => m.TappedDaily), {
  ssr: false,
})

const TappedGraph = dynamic(() => import('./TappedGraph').then((m) => m.TappedGraph), {
  ssr: false,
})

const TappedWeek = dynamic(() => import('./TappedTraining').then((m) => m.TappedWeek), {
  ssr: false,
})

const TappedLate = dynamic(() => import('./TappedTraining').then((m) => m.TappedLate), {
  ssr: false,
})

const TappedAvatar = dynamic(() => import('./TappedWear').then((m) => m.TappedAvatar), {
  ssr: false,
})

const TappedShelf = dynamic(() => import('./TappedWear').then((m) => m.TappedShelf), {
  ssr: false,
})

/** What was tapped to get here, or null for the plain page. */
export function useTapped(): MembershipFeature | null {
  const hydrated = useHydrated()
  if (!hydrated) return null
  // Back from checkout the same `?for=` rides along, on the way to the welcome.
  if (new URLSearchParams(window.location.search).has('joined')) return null
  return tappedFeature(window.location.search)
}

/** The tapped thing's own name and line, where the tap named one inside its feature. */
function named(feature: MembershipFeature, search: string): { title: string; line: string } {
  const drill = tappedDrill(search)
  if (drill) return { title: drill.title, line: drill.blurb }
  const family = tappedFamily(search)
  if (family) return { title: family.name, line: family.short }
  const lesson = tappedLesson(search)
  if (lesson) return { title: lesson.title, line: lesson.blurb }
  const item = tappedShopItem(search)
  if (item)
    return {
      title: item.name,
      line: item.blurb.replace(/\s*Comes with the membership\.$/, ''),
    }
  return feature
}

export function TappedFor({
  feature,
  samples,
  children,
}: {
  feature: MembershipFeature
  samples: MembershipSamples
  /** The price and Join, under the picture. */
  children: React.ReactNode
}) {
  const { search } = window.location
  const { title, line } = named(feature, search)
  const waiting = feature.id === 'review' ? waitingSessionLine(loadReview()) : null
  const drill = tappedDrill(search)

  return (
    <>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-pip/30 bg-pip/[0.08] px-3 py-1 text-xs font-medium">
        <Star className="size-3 fill-pip text-pip" />
        Part of the membership
      </span>
      <h1
        id="tapped-for"
        className="mt-3 text-balance text-[2.1rem] font-semibold leading-tight tracking-tight md:mt-4 md:text-5xl"
      >
        {title}
      </h1>
      <p className="mt-2 max-w-xl text-base text-muted-foreground md:text-lg">{line}</p>
      {waiting && <p className="mt-2 font-medium tabular-nums">{waiting}</p>}
      {feature.id === 'coaching' && <p className="mt-2 font-medium">{FREE_REPORT_COPY.offer}</p>}

      {/* The height is held while a picture loads, so Join does not jump. */}
      <div className="mt-5 min-h-48 w-full max-w-xl md:mt-7">
        {feature.id === 'review' && <MistakePicture sample={samples.mistake} />}
        {feature.id === 'multiplayer' && (
          <>
            <RoomPicture />
            <RoomPoints />
          </>
        )}
        {feature.id === 'bots' && <TappedBots />}
        {feature.id === 'coaching' && <TappedCoaching />}
        {feature.id === 'river' && <TappedSpot />}
        {feature.id === 'drills' &&
          (drill && SAMPLED_DRILLS.includes(drill.id) ? (
            <TappedDrillSpot kind={drill} />
          ) : (
            // No drill named, or one with no spot of its own to deal.
            <TappedSpot />
          ))}
        {feature.id === 'lessons' && <TappedLesson search={search} />}
        {feature.id === 'omaha' && <TappedOmaha />}
        {feature.id === 'shortdeck' && <TappedShortDeck />}
        {feature.id === 'hilo' && <TappedHiLo />}
        {feature.id === 'blackjack' && <TappedBlackjack />}
        {feature.id === 'rooms' && <TappedDeepStack />}
        {feature.id === 'side-tables' && <TappedFamily family={tappedFamily(search)} />}
        {feature.id === 'quick-games' && <TappedQuick />}
        {feature.id === 'avatar' && <TappedAvatar />}
        {feature.id === 'cosmetics' && <TappedShelf search={search} />}
        {feature.id === 'god-view' && <TappedGodView />}
        {feature.id === 'daily-reward' && <TappedDaily />}
        {feature.id === 'plan' && <TappedWeek />}
        {feature.id === 'after-hours' && <TappedLate />}
        {feature.id === 'progress' && <TappedGraph of="drill" />}
        {feature.id === 'rating' && <TappedGraph of="rating" />}
      </div>

      {children}

      <details className="group mt-3 w-full max-w-xl">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
          The details
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <TapDetails feature={feature} search={search} />
      </details>
    </>
  )
}

/** The full account, for whoever wants it: the blurb, and what a tap's own thing adds to it. */
function TapDetails({ feature, search }: { feature: MembershipFeature; search: string }) {
  const money = useMoney()
  const family = tappedFamily(search)
  const item = tappedShopItem(search)
  return (
    <div className="space-y-3 pb-2 text-sm leading-relaxed text-muted-foreground">
      {family && <p>{family.note}</p>}
      {item && (
        <p>
          {item.name}
          {tappedShopLine(item, money)}
        </p>
      )}
      <p>{feature.blurb}</p>
      {feature.id === 'multiplayer' && <TappedMultiplayer />}
    </div>
  )
}
