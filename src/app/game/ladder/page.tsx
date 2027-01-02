'use client'

import { Splash } from '@/components/Splash'
import { InvitationalTile } from '@/components/menu/InvitationalTile'
import { VenueBrowser } from '@/components/menu/VenueBrowser'
import { useRequireProfile } from '@/components/menu/useRequireProfile'
import { LadderRoad } from '@/components/road/LadderRoad'
import { useRoadView, ViewButton } from '@/components/road/view'
import { VENUES } from '@/config/venues'

// The ladder: the first tab of the Tables screen (menu/TablesTabs). A road
// since 2027-01-02, with the grid of rooms it replaced a tap away.
export default function Page() {
  const ready = useRequireProfile()
  const view = useRoadView()
  if (!ready) return <Splash />
  if (view === 'road') return <LadderRoad />
  return (
    <VenueBrowser
      title="Tables"
      tab="ladder"
      subtitle="Ten rooms on one ladder. The Garage forgives; the Main Event won't."
      venues={VENUES}
      tiered
      extraTile={<InvitationalTile />}
      aside={<ViewButton view="list" />}
    />
  )
}
