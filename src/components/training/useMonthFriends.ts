'use client'

import { useEffect, useState } from 'react'
import { myFriends, socialEnabled } from '@/lib/social/api'
import { useSocial } from '@/store/social'
import { useSync } from '@/store/sync'
import type { Walker } from './MonthPath'

const NOBODY: Walker[] = []

/** Friends who show their progress and have got one right this month, most first. */
export function useMonthFriends(month: string): Walker[] {
  const signedIn = useSync((s) => s.status === 'signed-in')
  const [friends, setFriends] = useState<Walker[]>(NOBODY)
  useEffect(() => {
    if (!signedIn || !socialEnabled()) return
    let gone = false
    void useSocial.getState().sendRoad()
    void myFriends().then((r) => {
      if (gone || !r.ok) return
      setFriends(
        r.value
          .flatMap((f) => {
            const their = f.status === 'friends' ? f.road?.month : null
            return their?.month === month && their.right > 0
              ? [{ handle: f.handle, name: f.name, avatar: f.avatar, right: their.right }]
              : []
          })
          .sort((a, b) => b.right - a.right),
      )
    })
    return () => {
      gone = true
    }
  }, [signedIn, month])
  return signedIn ? friends : NOBODY
}
