import type { Metadata } from 'next'
import { MonthScreen } from '@/components/training/MonthScreen'

export const metadata: Metadata = {
  title: 'The month’s skill · Pip',
  description: 'One thing for everybody to get right, and your friends beside you.',
}

export default function Page() {
  return <MonthScreen />
}
