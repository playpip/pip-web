'use client'

import { useRouter } from 'next/navigation'
import { PageShell } from '@/components/PageShell'
import { Tutorial } from '@/components/learn/Tutorial'

// The three-minute tour as step one of the app's shelf: the same pager as
// `/tutorial`, inside the app's shell, and its way out is back to the shelf.
// `/tutorial` stays as it is for the welcome flow and the website.

export default function Page() {
  const router = useRouter()
  return (
    <PageShell
      tabs={false}
      leading="back"
      backLabel="Learn"
      onBack={() => router.push('/game/learn')}
    >
      <Tutorial inApp />
    </PageShell>
  )
}
