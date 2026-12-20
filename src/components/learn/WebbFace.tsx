// Webb, as he appears beside the guides: drawn at build time (CastFace).

import { CastFace } from '@/components/CastFace'
import { characterById } from '@/config/cast'

export function WebbFace({ size = 48 }: { size?: number }) {
  const webb = characterById('webb')
  return webb ? <CastFace spec={webb.avatar} size={size} className="shrink-0" /> : null
}
