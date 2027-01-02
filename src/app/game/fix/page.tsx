import type { Metadata } from 'next'
import { FixScreen } from '@/components/mistakes/FixScreen'

export const metadata: Metadata = {
  title: 'Fix it now · Pip',
  description: 'The mistake that cost you most, asked again with other cards.',
}

export default function Page() {
  return <FixScreen />
}
