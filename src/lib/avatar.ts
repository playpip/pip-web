// notionists avatars via DiceBear, rendered locally to SVG (no network, works
// offline). We persist a small spec (seed + a couple of options), never an image.

import { createAvatar } from '@dicebear/core'
import { notionists } from '@dicebear/collection'
import {
  AVATAR_PARTS,
  type AvatarFeatures,
  type AvatarPart,
  isOptionalPart,
  NO_PART,
} from '@/lib/avatarParts'

export interface AvatarSpec {
  seed: string
  /** Background swatch behind the character. */
  backgroundColor: string
  /**
   * Parts a member picked by hand (lib/avatarParts). Absent, or a part left
   * out, and the seed draws it, so every older avatar is unchanged.
   */
  features?: AvatarFeatures
}

export const AVATAR_BG_SWATCHES = [
  'b6e3f4',
  'c0aede',
  'd1f4d0',
  'ffd5dc',
  'ffdfbf',
  'f4e7b6',
] as const

/**
 * What each swatch is called. The picker announces these, so a screen reader
 * says "lilac" rather than a hex or a position in the row. Typed off the tuple
 * above so a new swatch can't ship without a name.
 */
export const AVATAR_BG_SWATCH_NAMES: Record<(typeof AVATAR_BG_SWATCHES)[number], string> = {
  b6e3f4: 'sky',
  c0aede: 'lilac',
  d1f4d0: 'mint',
  ffd5dc: 'blush',
  ffdfbf: 'peach',
  f4e7b6: 'sand',
}

/**
 * The DiceBear options for the parts that were picked.
 *
 * A picked part is a one-item list, and an optional one is forced on (or off,
 * for `NO_PART`) with its probability. **The seed's other parts do not move**:
 * DiceBear draws one random number per part whether the list has one item or
 * sixty, so fixing the hair leaves the seed's eyes where they were.
 */
function featureOptions(features: AvatarFeatures | undefined): Record<string, unknown> {
  const options: Record<string, unknown> = {}
  for (const [part, value] of Object.entries(features ?? {})) {
    if (!value) continue
    if (value === NO_PART) {
      options[`${part}Probability`] = 0
      continue
    }
    options[part] = [value]
    if (isOptionalPart(part as AvatarPart)) options[`${part}Probability`] = 100
  }
  return options
}

function create(spec: AvatarSpec, size: number, radius = 50) {
  return createAvatar(notionists, {
    seed: spec.seed,
    size,
    backgroundColor: [spec.backgroundColor],
    radius,
    ...featureOptions(spec.features),
  })
}

/** Render an AvatarSpec to an SVG string (for dangerouslySetInnerHTML or data URI). */
export function renderAvatar(spec: AvatarSpec, size = 96): string {
  return create(spec, size).toString()
}

/**
 * A square close-up of an avatar, for showing one part big enough to choose.
 * `x`, `y` and `w` are in the avatar's own 1744-unit frame: the centre of the
 * crop and its width.
 */
export function avatarCloseUpUri(
  spec: AvatarSpec,
  size: number,
  crop: { x: number; y: number; w: number },
): string {
  const view = `${crop.x - crop.w / 2} ${crop.y - crop.w / 2} ${crop.w} ${crop.w}`
  const svg = renderAvatar(spec, size).replace('viewBox="0 0 1744 1744"', `viewBox="${view}"`)
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/**
 * Every part as it is drawn right now, picked or from the seed. What the
 * editor marks as chosen, so a member starts from the face they have.
 */
export function resolvedFeatures(spec: AvatarSpec): Record<AvatarPart, string> {
  const extra = create(spec, 16).toJson().extra as Record<string, unknown>
  const out = {} as Record<AvatarPart, string>
  for (const { part } of AVATAR_PARTS) {
    const value = extra[part]
    out[part] = typeof value === 'string' ? value : NO_PART
  }
  return out
}

/** Render to a data URI usable as an <img src>. */
export function avatarDataUri(spec: AvatarSpec, size = 96): string {
  const svg = renderAvatar(spec, size)
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/**
 * A vivid, darker accent derived from the player's avatar swatch — the same
 * hue, pushed to a mid lightness and lifted saturation so it reads on both the
 * light and dark themes. Used to tint the stats charts in the player's own
 * colour instead of the brand periwinkle. Falls back to the pip accent for a
 * malformed swatch.
 */
export function accentFromSwatch(swatch: string): string {
  const hex = swatch.replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return '#7c8cf0' // --color-pip
  const r = parseInt(hex.slice(0, 2), 16) / 255
  const g = parseInt(hex.slice(2, 4), 16) / 255
  const b = parseInt(hex.slice(4, 6), 16) / 255

  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  const l0 = (max + min) / 2
  let h = 0
  let s = 0
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l0 - 1))
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h = (h * 60 + 360) % 360
  }

  // Darker, hue preserved. Saturation is floored so pale swatches don't read
  // drab, and capped so near-white ones (blush, peach) don't snap to neon.
  const L = 0.55
  const S = Math.min(0.72, Math.max(s, 0.45))
  const c = (1 - Math.abs(2 * L - 1)) * S
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = L - c / 2
  const [rr, gg, bb] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x]
  const to = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${to(rr)}${to(gg)}${to(bb)}`
}

/**
 * The face as a cut-out with nothing behind it and square corners, for standing
 * on a panel of its own. The round one's mask would slice the shoulders off.
 */
export function avatarCutoutUri(spec: AvatarSpec, size = 96): string {
  const svg = create({ ...spec, backgroundColor: 'transparent' }, size, 0).toString()
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/** A random face and swatch, for a player who has not made one yet. */
export function randomAvatar(): AvatarSpec {
  return {
    seed: freshSeed(),
    backgroundColor: AVATAR_BG_SWATCHES[Math.floor(Math.random() * AVATAR_BG_SWATCHES.length)],
  }
}

/** A fresh random seed string for the avatar creator's shuffle. */
export function freshSeed(): string {
  return `pip-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`
}
