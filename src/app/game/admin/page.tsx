import type { Metadata } from 'next'
import { AdminScreen } from '@/components/admin/AdminScreen'

// Team Pip's numbers (docs/admin.md). The page is in every build, because the
// site is a static export; the numbers are not, because the server only gives
// them to a caller with the `team` badge.
// noindex comes from the /game layout, as it does for every route under it.
export const metadata: Metadata = { title: 'Admin · Pip' }

export default function Page() {
  return <AdminScreen />
}
