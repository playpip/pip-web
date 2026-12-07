import type { Metadata } from 'next'
import { AdminScreen } from '@/components/admin/AdminScreen'

// Team Pip's numbers (docs/admin.md). The page is in every build, because the
// site is a static export; the numbers are not, because the server only gives
// them to a caller with the `team` badge.
export const metadata: Metadata = {
  title: 'Admin · Pip',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <AdminScreen />
}
