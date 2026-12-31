import type { Metadata } from 'next'
import { InPersonSetup } from '@/components/inPerson/InPersonSetup'

// A game with real cards: who is playing, and for what (docs/in-person.md).
export const metadata: Metadata = {
  title: 'Play in person · Pip',
  description:
    'Playing with real cards? Put a phone in the middle. It says whose turn it is, what it costs and what is in the pot.',
}

export default function Page() {
  return <InPersonSetup />
}
