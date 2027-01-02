'use client'

import { Splash } from '@/components/Splash'
import { useRequireProfile } from '@/components/menu/useRequireProfile'
import { LadderRoad } from '@/components/road/LadderRoad'

// After hours: the ladder's ten rooms again, late (config/venues `LATE_TABLES`).
export default function Page() {
  return useRequireProfile() ? <LadderRoad late /> : <Splash />
}
