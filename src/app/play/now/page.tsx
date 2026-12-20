'use client'

import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { dealHref, ensurePlayer } from '@/components/onboarding/firstSeat'
import { Splash } from '@/components/Splash'
import { trackOnce } from '@/lib/analytics'
import { useHydrated } from '@/lib/useHydrated'

// `/play/now`: one tap from a page a search lands on to a seat at a table.
//
// The landing pages say "type a name and you are dealt in", and the button
// under that sentence used to open a form. Of the visitors who reached the
// form's first step in the week to 1 November, a third never got past it. A
// reader who pressed "Play a hand now" asked for a hand, so this makes them a
// player with the placeholder name and a face (`ensurePlayer`, the same one a
// scanned transfer link gets), and sits them down. The name and the face are
// one tap away on the lobby afterwards, which already offers "Choose a name"
// to anybody playing as the placeholder.
//
// `?to=<venue>` asks for a particular free table (`/five-card-draw` asks for
// The Parlour's first stake); `dealHref` checks it and falls back to the
// Welcome Table. Under `/play`, so it is noindex with the tables.
function Deal() {
  const router = useRouter()
  const to = useSearchParams().get('to')
  const hydrated = useHydrated()
  useEffect(() => {
    if (!hydrated) return
    ensurePlayer()
    trackOnce('landing-dealt-in')
    router.replace(dealHref(to))
  }, [hydrated, to, router])
  return <Splash />
}

export default function Page() {
  return (
    <Suspense fallback={<Splash />}>
      <Deal />
    </Suspense>
  )
}
