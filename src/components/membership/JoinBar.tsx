'use client'

// The way to the plans, on a phone: once under the hero's picture, and then as
// a slim bar at the foot of the screen while neither that nor the plans are in
// view. The plans sit below the pictures there, and in the week to 1 November
// 2026 2 tabs of 28 scrolled as far as Join, so the price has to come along.
//
// **The bar is `sticky`, not `fixed`**: it is the last thing in `<main>`, so it
// comes to rest above the footer instead of covering it. It is furniture on a
// page the player chose to open (docs/brand.md principle 5): it covers nothing
// they were doing and there is nothing to close. From `lg` up the plans are
// beside the headline and neither is drawn.

import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { plansIn } from '@/components/membership/Join'
import { checkoutReady } from '@/config/membership'
import { trackOnce } from '@/lib/analytics'
import type { ShownPrice } from '@/lib/membership/store'
import { appSupports } from '@/lib/nativeApp'
import { sound } from '@/lib/sound'
import { useInApp } from '@/lib/useInApp'
import { cn } from '@/lib/utils'
import { useEntitlement } from '@/store/entitlement'

const HERO_JOIN = 'hero-join'

/** What the two say: the price, and whether there is anything here to join. */
function useOffer(price: ShownPrice) {
  const app = useInApp()
  const member = useEntitlement()
  const sells = checkoutReady() && (!app || appSupports('purchase'))
  // The store wants the sum it bills in front, so the app leads with the month.
  const yearly = plansIn(price, { perMonthFirst: true }).annual
  const from = app
    ? { big: price.monthly, small: 'a month' }
    : { big: `From ${yearly.price}`, small: yearly.per }
  return { member, sells, from }
}

/** Under the hero's picture on a phone. A member's says so, in the same box, so nothing moves. */
export function HeroJoin({ price }: { price: ShownPrice }) {
  const { member, sells, from } = useOffer(price)
  return (
    <div id={HERO_JOIN} className="mt-5 w-full max-w-xl lg:hidden">
      <Link
        href="#plans"
        onClick={() => {
          sound.play('tap')
          if (!member) trackOnce('membership-hero-join-tapped')
        }}
        className="flex h-14 w-full items-center justify-center rounded-2xl bg-primary text-base font-semibold text-primary-foreground transition active:scale-[0.98]"
      >
        {member ? 'Your membership' : sells ? 'Join' : 'See the plans'}
      </Link>
      <p className="mt-2.5 text-center text-sm text-muted-foreground">
        {member ? (
          'You’re a member.'
        ) : (
          <>
            <span className="font-semibold tabular-nums text-foreground">{from.big}</span>{' '}
            {from.small}
          </>
        )}
      </p>
    </div>
  )
}

/** Is either way of joining on screen already? True on the server, so the bar is never in the HTML's first paint. */
function useJoinInView(): boolean {
  return useSyncExternalStore(
    (changed) => {
      window.addEventListener('scroll', changed, { passive: true })
      window.addEventListener('resize', changed)
      return () => {
        window.removeEventListener('scroll', changed)
        window.removeEventListener('resize', changed)
      }
    },
    () =>
      [HERO_JOIN, 'plans'].some((id) => {
        const box = document.getElementById(id)?.getBoundingClientRect()
        return Boolean(box && box.top < window.innerHeight && box.bottom > 0)
      }) || window.scrollY < 40,
    () => true,
  )
}

export function JoinBar({ price }: { price: ShownPrice }) {
  const { member, sells, from } = useOffer(price)
  const hidden = useJoinInView()
  if (member || !sells) return null
  return (
    <div
      inert={hidden}
      className={cn(
        'sticky bottom-0 z-30 border-t border-foreground/[0.08] bg-background/85 px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-xl transition-opacity duration-200 lg:hidden',
        hidden && 'pointer-events-none opacity-0',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm leading-tight">
          <span className="block font-semibold tabular-nums">{from.big}</span>
          <span className="block text-xs text-muted-foreground">{from.small}</span>
        </p>
        <Link
          href="#plans"
          onClick={() => {
            sound.play('tap')
            trackOnce('membership-bar-join-tapped')
          }}
          className="flex h-11 shrink-0 items-center justify-center rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground transition active:scale-[0.97]"
        >
          Join
        </Link>
      </div>
    </div>
  )
}
