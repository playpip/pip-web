'use client'

// Where the learning pages are being read: on the website (`/learn`, the
// pages a search lands on) or inside the app (`/game/learn`, with the sidebar).
//
// The words are the same in both. Only the frame and where the links go
// differ, so the app's routes wrap the very same pages in `<InApp>` and the
// pieces below read it. It is a context rather than a query string because the
// site is a static export: both routes are prerendered whole, in their own
// frame, with nothing to settle on hydration.

import { createContext, useContext } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { LegalPage } from '@/components/marketing/LegalPage'

// The app's shell, fetched only where it is drawn. A website page never asks
// for it (see InAppFrame); an in-app page is prerendered with it as before.
const InAppFrame = dynamic(() => import('./InAppFrame').then((m) => m.InAppFrame))

const Place = createContext(false)

/** Everything under this is being read inside the app. */
export function InApp({ children }: { children: React.ReactNode }) {
  return <Place.Provider value={true}>{children}</Place.Provider>
}

export function useInApp(): boolean {
  return useContext(Place)
}

/** The shelf: the app's, or the website's. */
export const learnHome = (inApp: boolean) => (inApp ? '/game/learn' : '/learn')

/** A written guide, in the frame the reader is already in. */
export const guideHref = (slug: string, inApp: boolean) => `${learnHome(inApp)}/${slug}`

/** A link to a guide that stays in the frame the reader is in. */
export function GuideAnchor({
  slug,
  className,
  children,
}: {
  slug: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <Link href={guideHref(slug, useInApp())} className={className}>
      {children}
    </Link>
  )
}

/** Only on the website: what a stranger from a search needs and a player does not. */
export function SiteOnly({ children }: { children: React.ReactNode }) {
  return useInApp() ? null : children
}

/**
 * The frame around a page of prose: the marketing column on the website, the
 * app's own shell (sidebar, Back to the shelf) inside the app.
 */
export function LearnFrame({
  title,
  siteBack = true,
  children,
}: {
  title: string
  /** On the website, the quiet "Learn poker" link above the title. */
  siteBack?: boolean
  children: React.ReactNode
}) {
  const inApp = useInApp()
  if (!inApp) {
    return (
      <LegalPage
        title={title}
        back={siteBack ? { href: '/learn', label: 'Learn poker' } : undefined}
      >
        {children}
      </LegalPage>
    )
  }
  return <InAppFrame title={title}>{children}</InAppFrame>
}
