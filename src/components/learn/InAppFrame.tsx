'use client'

// The app's frame around a page of prose: the sidebar, and Back to the shelf.
//
// In a file of its own so that `place.tsx` can load it only when a page is
// being read inside the app (`next/dynamic`). `PageShell` brings the whole app
// shell with it: the sidebar, the shop, the profile editor and the avatar
// generator. Imported directly, all of that shipped to every guide a search
// lands on, where none of it is ever drawn: 1.6 MB of script on a page of
// text (measured 2026-12-20).

import { useRouter } from 'next/navigation'
import { PageShell } from '@/components/PageShell'

export function InAppFrame({ title, children }: { title: string; children: React.ReactNode }) {
  const router = useRouter()
  return (
    <PageShell leading="back" backLabel="Learn" onBack={() => router.push('/game/learn')}>
      {/* Left-aligned with the nav bar, capped at a readable measure. */}
      <article className="w-full max-w-2xl pb-10">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
        <div className="mt-8 break-words">{children}</div>
      </article>
    </PageShell>
  )
}
