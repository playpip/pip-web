'use client'

// The one ask for email, on the lobby (Will, 2026-12-20).
//
// The box that turns email on sits on the sign-up form and nowhere else. A
// player who makes their account with "Continue with Google" from the sign-in
// form never sees it, and nor does anybody whose eye went straight to the
// button. By mid-December 30 of 405 accounts had email on, and the reminder
// that would bring a lapsed streak back had almost nobody to go to.
//
// So an account that has **never answered** (no `email_prefs` row) is asked
// here, once per device, the way `LobbyPush` asks about notifications:
// furniture under the Roll, two buttons, gone for good whichever is pressed.
// Still opt-in (docs/email.md rule 1): nothing is turned on that the player
// did not just turn on, and "Not now" is remembered.
//
// It waits its turn. While the browser's notifications card is still
// unanswered this stays away, so the lobby never asks two things at once.

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Mail } from 'lucide-react'
import { track, trackOnce } from '@/lib/analytics'
import {
  ALL_EMAIL,
  emailAnswered,
  emailAskedBefore,
  emailReady,
  markEmailAsked,
  writeEmailPrefs,
} from '@/lib/email/prefs'
import { pushAskedBefore, pushSupport } from '@/lib/push'
import { roomsConfigured } from '@/lib/multiplayer/client'
import { sound } from '@/lib/sound'
import { useSync } from '@/store/sync'

/** Is the notifications card (LobbyPush) still waiting on an answer here? */
function pushCardWaiting(): boolean {
  if (!roomsConfigured() || pushSupport() !== 'web') return false
  return Notification.permission === 'default' && !pushAskedBefore()
}

export function LobbyEmail() {
  const signedIn = useSync((s) => s.status === 'signed-in')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!signedIn || !emailReady() || emailAskedBefore() || pushCardWaiting()) return
    let live = true
    void emailAnswered().then((answered) => {
      // Only a clear "never": a row that could not be read is not a no.
      if (live && answered === false) {
        trackOnce('email-ask-seen')
        setOpen(true)
      }
    })
    return () => {
      live = false
    }
  }, [signedIn])

  const answer = async (yes: boolean) => {
    sound.play('tap')
    markEmailAsked()
    setOpen(false)
    // Two literal calls: the /privacy registry reads event names from the source.
    if (yes) track('email-ask-on')
    else track('email-ask-dismissed')
    if (yes) await writeEmailPrefs(ALL_EMAIL)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          className="mt-4 flex w-full max-w-md flex-wrap items-center gap-3 rounded-2xl bg-foreground/[0.05] p-3 ring-1 ring-foreground/10"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
            <Mail className="size-4" />
          </span>
          <p className="min-w-40 flex-1 text-sm font-medium leading-snug">
            An email when your streak is about to end, and a summary on Mondays?
          </p>
          <div className="ml-auto flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => void answer(false)}
              className="min-h-11 px-2 text-sm text-muted-foreground transition hover:text-foreground"
            >
              Not now
            </button>
            <button
              type="button"
              onClick={() => void answer(true)}
              className="min-h-11 rounded-xl bg-primary px-3.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.97]"
            >
              Turn on
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
