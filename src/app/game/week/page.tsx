import type { Metadata } from 'next'
import { WeekScreen } from '@/components/training/WeekScreen'

export const metadata: Metadata = {
  title: 'Webb’s week · Pip',
  description: 'One thing to work on, off your own games.',
}

export default function Page() {
  return <WeekScreen />
}
