// A face from the cast, drawn when the page is built.
//
// `PlayerAvatar` draws a face in the browser, which is right for a face that
// can change (the player's own, a seat at a table) and means the avatar
// generator ships to whoever looks at it. On a page of prose the face is
// always the same one, Webb's, and the generator was 370 KB of script sent to
// every reader of a guide to draw a 48-pixel picture.
//
// So this has no `'use client'`: rendered by a server page, the picture is
// worked out once at build time and arrives as an image, and the generator
// stays out of that page's script. Pass it to a client component as a prop
// (`DoItWithWebb`'s `face`); importing it from one would make it client code
// again and undo the point.

import { type AvatarSpec, avatarDataUri } from '@/lib/avatar'
import { cn } from '@/lib/utils'

export function CastFace({
  spec,
  size = 48,
  className,
}: {
  spec: AvatarSpec
  size?: number
  className?: string
}) {
  return (
    // A data-URI SVG, as PlayerAvatar's is: next/image adds nothing to one.
    <img
      src={avatarDataUri(spec, size)}
      width={size}
      height={size}
      alt=""
      draggable={false}
      className={cn('rounded-full bg-foreground/5', className)}
    />
  )
}
