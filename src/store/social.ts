'use client'

// Your public profile and your inbox, as far as this device knows them
// (docs/social.md). Like the membership store, nothing happens without an
// account: it reacts to the sync store's session and asks nothing until there
// is one. The friends list and other people's profiles are read by the screens
// that show them, not kept here.

import { create } from 'zustand'
import { cardOf, roadPlace } from '@/lib/social/card'
import {
  type MyProfile,
  type Notice,
  clearNotices,
  ensureMyProfile,
  myNotices,
  readMyProfile,
  readNotices,
  refreshMyCard,
  setProfileFlair,
  socialEnabled,
  watchNotices,
} from '@/lib/social/api'
import { useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'

/** The shown values are sent again at most this often, as the player plays. */
const CARD_EVERY_MS = 30 * 60 * 1000

interface SocialState {
  /** Undefined: not known yet. Null: no public profile. */
  me: MyProfile | null | undefined
  /** Null until read. */
  notices: Notice[] | null
  unread: number
  start: () => void
  loadMe: () => Promise<void>
  setMe: (me: MyProfile) => void
  /** Publish this device's name, face and ring when the profile has others. */
  sendFace: () => Promise<void>
  /** Publish where you are on the roads, when it has moved since it was last sent. */
  sendRoad: () => Promise<void>
  loadNotices: () => Promise<void>
  /** Mark these read here and on the server, or with no ids, everything. */
  markRead: (ids?: number[]) => void
  /** Take these out of the inbox, here at once and on the server. */
  clear: (ids: number[]) => void
}

let started = false
let stopWatch: (() => void) | null = null
let cardSentAt = 0
/** The place on the roads last sent, as JSON. */
let roadSent: string | null = null
let faceTimer: ReturnType<typeof setTimeout> | null = null

/** A change of face waits this long, so a run of them (a sync landing) is sent once. */
const FACE_AFTER_MS = 800

type Face = Pick<MyProfile, 'name' | 'avatar' | 'ring'>
const faceOf = (p: ReturnType<typeof useProfile.getState>): Face => ({
  name: p.name,
  avatar: p.avatar,
  ring: p.avatarRing,
})
const sameFace = (a: Face, b: Face) =>
  a.name === b.name &&
  (a.ring ?? null) === (b.ring ?? null) &&
  JSON.stringify(a.avatar) === JSON.stringify(b.avatar)

const EMPTY = { me: undefined, notices: null, unread: 0 }

export const useSocial = create<SocialState>()((set, get) => ({
  ...EMPTY,

  start: () => {
    if (started || !socialEnabled()) return
    started = true
    const apply = (status: string, ready: boolean) => {
      if (!ready) return
      stopWatch?.()
      stopWatch = null
      if (status !== 'signed-in') {
        set(EMPTY)
        return
      }
      void get().loadMe()
      void get().loadNotices()
      void watchNotices(() => void get().loadNotices()).then((stop) => {
        stopWatch = stop
      })
    }
    // The flair is chosen on this device and worn in public: send it when it
    // changes, for a player who has a profile to wear it on.
    useProfile.subscribe((state, previous) => {
      if (state.flair !== previous.flair && get().me) void setProfileFlair(state.flair)
    })
    // So is the face. It changes in places that publish nothing themselves:
    // a ring put on in the shop, another device's save landing after this one
    // opened. Left alone, the profile kept the old face until the next open
    // while the sidebar wore the new one.
    useProfile.subscribe((state, previous) => {
      if (sameFace(faceOf(state), faceOf(previous))) return
      if (faceTimer) clearTimeout(faceTimer)
      faceTimer = setTimeout(() => void get().sendFace(), FACE_AFTER_MS)
    })
    const initial = useSync.getState()
    apply(initial.status, initial.ready)
    useSync.subscribe((state, previous) => {
      if (state.status !== previous.status || state.ready !== previous.ready) {
        apply(state.status, state.ready)
      }
    })
  },

  loadMe: async () => {
    let me = await readMyProfile()
    if (me === undefined) return
    // Everyone with an account has a profile; a new account gets theirs here,
    // once they have a player to make it from.
    const p = useProfile.getState()
    if (me === null && p.created) {
      const made = await ensureMyProfile({ name: p.name, avatar: p.avatar, ring: p.avatarRing })
      if (made.ok) me = (await readMyProfile()) ?? null
    }
    set({ me })
    // Your shown numbers move as you play: send them again now and then, on
    // the next open, rather than after every hand.
    if (me && Date.now() - cardSentAt > CARD_EVERY_MS) {
      cardSentAt = Date.now()
      void refreshMyCard({
        name: p.name,
        avatar: p.avatar,
        ring: p.avatarRing,
        card: cardOf(p, me.shown),
      })
      // And the flair with them, in case it was chosen while signed out.
      void setProfileFlair(p.flair)
    }
  },

  sendFace: async () => {
    const p = useProfile.getState()
    const me = get().me
    if (!me || !p.created || sameFace(faceOf(p), me)) return
    cardSentAt = Date.now()
    const sent = await refreshMyCard({ ...faceOf(p), card: cardOf(p, me.shown) })
    if (!sent.ok) return
    // Read back rather than assumed: the server keeps the old name when the
    // new one fails its filter.
    const now = await readMyProfile()
    if (now) set({ me: now })
  },

  setMe: (me) => {
    cardSentAt = Date.now()
    set({ me })
  },

  sendRoad: async () => {
    const p = useProfile.getState()
    const me = get().me
    if (!me?.shown.includes('road') || !p.created) return
    const place = JSON.stringify(roadPlace(p))
    if (place === roadSent) return
    roadSent = place
    cardSentAt = Date.now()
    const sent = await refreshMyCard({ ...faceOf(p), card: cardOf(p, me.shown) })
    if (!sent.ok) roadSent = null
  },

  loadNotices: async () => {
    const r = await myNotices()
    if (!r.ok) return
    set({ notices: r.value, unread: r.value.filter((n) => !n.read).length })
  },

  markRead: (ids) => {
    const { notices } = get()
    if (!notices) return
    const marks = (n: Notice) => !n.read && (!ids || ids.includes(n.id))
    if (!notices.some(marks)) return
    const next = notices.map((n) => (marks(n) ? { ...n, read: true } : n))
    set({ notices: next, unread: next.filter((n) => !n.read).length })
    void readNotices(ids)
  },

  clear: (ids) => {
    const { notices } = get()
    if (!notices || ids.length === 0) return
    const next = notices.filter((n) => !ids.includes(n.id))
    set({ notices: next, unread: next.filter((n) => !n.read).length })
    // Not cleared after all: show what the server still has.
    void clearNotices(ids).then((r) => {
      if (!r.ok) void get().loadNotices()
    })
  },
}))
