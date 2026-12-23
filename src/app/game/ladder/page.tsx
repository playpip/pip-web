import { VENUES } from '@/config/venues'
import { InvitationalTile } from '@/components/menu/InvitationalTile'
import { VenueBrowser } from '@/components/menu/VenueBrowser'

// The venue ladder: the first tab of the Tables screen (menu/TablesTabs).
export default function Page() {
  return (
    <VenueBrowser
      title="Tables"
      tab="ladder"
      subtitle="Ten rooms on one ladder. The Garage forgives; the Main Event won't."
      venues={VENUES}
      tiered
      extraTile={<InvitationalTile />}
    />
  )
}
