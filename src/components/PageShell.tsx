'use client'

import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { AppBar } from './AppBar'
import { BottomBar } from './nav/BottomBar'
import { DesktopSidebar } from './nav/Sidebar'

/**
 * The standard screen frame: the shared AppBar over a `max-w-6xl` content
 * column. Every menu-like page (home, the section browsers, stats) uses this so
 * they line up to the same width and share one navigation bar. The full-screen
 * game table is the deliberate exception — it renders `<AppBar>` directly over
 * an immersive, full-bleed felt.
 */
export function PageShell({
  children,
  settings = 'page',
  tabs = true,
  fill = false,
  ...appBar
}: {
  children: React.ReactNode
  /**
   * The bar at the foot of a phone (`nav/BottomBar`). On by default wherever
   * the sidebar is; off for a screen that is one thing to finish (a tour, a
   * review's summary), which keeps the foot for its own button.
   */
  tabs?: boolean
  /**
   * One screen that does its own scrolling (the roads): the frame is the height
   * of the window and the content is edge to edge in what the bars leave.
   */
  fill?: boolean
} & ComponentProps<typeof AppBar>) {
  // The home lobby (leading='profile') opens with the Roll hero, which brings
  // its own generous top space; the back-led pages open straight into a title,
  // so they need a real gap under the nav bar to breathe.
  const spacious = appBar.leading !== 'profile'
  // A menu screen's gear opens the Settings page; a game hosted in a shell
  // (QuickPage) asks for the sheet instead, so nobody walks off a round.

  // Menu screens get the sidebar (components/nav/Sidebar): standing at the left
  // on a desktop, in a drawer from More in the bottom bar on a phone. A game hosted in a
  // shell (`settings='sheet'`) does not: nobody walks off a round.
  const nav = settings !== 'sheet'
  const bar = nav && tabs

  return (
    <div className={cn(nav && 'lg:flex')}>
      {nav && <DesktopSidebar />}
      {/* `data-shell`: in the store app, the AppBar stays put and <main> scrolls
          under it, like a native screen (globals.css). Nothing changes on the
          web. <main> must stay its direct child: the CSS says so. */}
      <div
        data-shell={spacious ? 'spacious' : 'tight'}
        data-tabs={bar ? '' : undefined}
        data-fill={fill ? '' : undefined}
        className={cn('flex min-w-0 flex-col lg:flex-1', fill ? 'h-dvh' : 'min-h-dvh')}
      >
        <AppBar settings={settings} nav={nav} {...appBar} />
        {/* Padding lives on the outer wrapper and the max-w cap on the inner
          column — the SAME structure as AppBar — so the content column lines up
          exactly with the nav bar's, rather than sitting a padding's-width in. */}
        {fill ? (
          <main
            className={cn(
              'relative min-h-0 flex-1',
              bar && 'mb-[calc(3.5625rem+env(safe-area-inset-bottom))] lg:mb-0',
            )}
          >
            {children}
          </main>
        ) : (
          <main
            className={cn(
              'flex flex-1 flex-col px-6 md:px-10',
              // Room for the bar at the foot of a phone, so the last card clears it.
              bar ? 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-8' : 'pb-8',
              spacious ? 'pt-10 md:pt-14' : 'pt-4',
            )}
          >
            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">{children}</div>
          </main>
        )}
        {bar && <BottomBar />}
      </div>
    </div>
  )
}
