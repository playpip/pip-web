'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { inApp } from './nativeApp'

// How often to re-check for a new deploy while the app stays open (an installed
// PWA can run for days). Also checked whenever the tab becomes visible again.
const UPDATE_INTERVAL_MS = 60 * 60 * 1000

// How long a new version waits before the prompt shows. Pip deploys several
// times a day, so a returning player nearly always has one waiting; it is
// applied on their next move between screens (below), and the prompt is only
// for someone who stays on one screen.
const PROMPT_DELAY_MS = 60 * 1000

/**
 * Registers the offline service worker (production only) and surfaces when a new
 * version is waiting. `applyUpdate()` tells the waiting worker to take over; the
 * page reloads once it does. See public/sw.js for the other half of the dance.
 *
 * A waiting version is applied without asking when the player moves to another
 * screen: the reload lands on the screen they were going to anyway.
 * `updateReady` turns true only once it has waited `PROMPT_DELAY_MS`.
 */
export function useServiceWorkerUpdate(): { updateReady: boolean; applyUpdate: () => void } {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  const [prompt, setPrompt] = useState(false)
  const reloading = useRef(false)
  const pathname = usePathname()
  const lastPath = useRef(pathname)

  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    waiting?.postMessage({ type: 'SKIP_WAITING' })
  }, [pathname, waiting])

  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setPrompt(true), PROMPT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [waiting])

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    // Not in the store app. Its web view loads the live site, so a worker would
    // only add a "new version" prompt to an app that updates by itself, and
    // iOS doesn't run one there anyway (no App-Bound Domains).
    if (inApp()) return

    let registration: ServiceWorkerRegistration | null = null

    // A worker is "ready to apply" only when one is already controlling the page
    // — otherwise it's the first install, which activates silently (no prompt).
    const offerIfWaiting = (sw: ServiceWorker | null) => {
      if (sw && navigator.serviceWorker.controller) setWaiting(sw)
    }

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        registration = reg
        offerIfWaiting(reg.waiting)
        const watch = (installing: ServiceWorker | null) => {
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed') offerIfWaiting(installing)
          })
        }
        // The browser checks for a new worker on every page load by itself, so
        // one can already be installing by the time `register` resolves, and
        // its `updatefound` has been and gone.
        watch(reg.installing)
        reg.addEventListener('updatefound', () => watch(reg.installing))
      })
      .catch(() => {})

    // The waiting worker called skipWaiting → it now controls us → reload once
    // so every open tab lands on the new assets together. The catch: the FIRST
    // install also fires controllerchange (via clients.claim in the worker's
    // activate), and reloading there is the first-visit double-load — the page
    // already shows the current assets. Tell the two apart by whether a worker
    // was controlling us *just before* this change: an update replaces an
    // existing controller (reload); the initial claim replaces nothing (don't).
    // Tracked live, not captured once, so a fresh tab that gets claimed and then
    // sees an in-session update still reloads on the update.
    let controlled = Boolean(navigator.serviceWorker.controller)
    const onControllerChange = () => {
      const wasControlled = controlled
      controlled = true
      if (reloading.current || !wasControlled) return
      reloading.current = true
      location.reload()
    }
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)

    const check = () => registration?.update().catch(() => {})
    const interval = setInterval(check, UPDATE_INTERVAL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
      document.removeEventListener('visibilitychange', onVisible)
      clearInterval(interval)
    }
  }, [])

  return {
    updateReady: waiting !== null && prompt,
    applyUpdate: () => waiting?.postMessage({ type: 'SKIP_WAITING' }),
  }
}
