'use client'

// Your friends on the road (Will, 2027-01-02: "cool to see where friends are at
// like chess.com"). Only friends, both ways agreed, and only the ones who show
// it: "Your place on the road" in Your profile, on unless they turn it off
// (lib/social/card). The database leaves out the rest (`my_friends`).

import { useEffect, useState } from 'react'
import type { AvatarSpec } from '@/lib/avatar'
import { myFriends, socialEnabled } from '@/lib/social/api'
import type { RoadPlace } from '@/lib/social/card'
import { useSocial } from '@/store/social'
import { useSync } from '@/store/sync'

export interface RoadFriend {
  handle: string
  name: string
  avatar: AvatarSpec | null
  /** The step they are on, counted from 0. */
  step: number
}

/** Friends on this road, once they are known. Nobody, signed out or offline. */
export function useRoadFriends(road: keyof RoadPlace): RoadFriend[] {
  const signedIn = useSync((s) => s.status === 'signed-in')
  const [friends, setFriends] = useState<RoadFriend[]>([])
  useEffect(() => {
    if (!signedIn || !socialEnabled()) return
    let gone = false
    // Your own place first, so a friend opening theirs finds you up to date.
    void useSocial.getState().sendRoad()
    void myFriends().then((r) => {
      if (gone || !r.ok) return
      setFriends(
        r.value.flatMap((f) =>
          f.status === 'friends' && f.road
            ? [{ handle: f.handle, name: f.name, avatar: f.avatar, step: f.road[road] }]
            : [],
        ),
      )
    })
    return () => {
      gone = true
    }
  }, [signedIn, road])
  return signedIn ? friends : NOBODY
}

const NOBODY: RoadFriend[] = []
