import type { Metadata } from 'next'
import { InPersonTable } from '@/components/inPerson/InPersonTable'

// The phone in the middle of the table (docs/in-person.md). A route of its own
// so the text size cap for felts (lib/textScale) covers it and not the set-up.
export const metadata: Metadata = { title: 'In person · Pip' }

export default function Page() {
  return <InPersonTable />
}
