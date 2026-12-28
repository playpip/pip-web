import type { Metadata } from 'next'
import { MistakesScreen } from '@/components/mistakes/MistakesScreen'
import { MISTAKES_DRILL } from '@/config/drills'

// Beside `[kind]` rather than in it: it is not in the drill registry, for the
// reason on MISTAKES_DRILL.
export const metadata: Metadata = {
  title: `${MISTAKES_DRILL.title} · Pip`,
  description: MISTAKES_DRILL.blurb,
}

export default function Page() {
  return <MistakesScreen />
}
