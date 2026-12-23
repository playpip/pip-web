// The Pip Rating as a picture to send to somebody (docs/rating.md → "The share
// card"). A square image drawn on a canvas in the browser: your face and name,
// the number, your band, the ladder with where you stand, and your place on the
// board if you have one. Nothing is uploaded; the image is made on the device
// and handed to the system's share sheet, or downloaded.
//
// Fixed colours rather than theme tokens: it is an image that leaves the app,
// and it has to look the same wherever it lands. The one that varies is the
// player's own, from their avatar's background.

import { bandProgress, RATING_BANDS } from './index'

export interface ShareCard {
  name: string
  rating: number
  /** Still inside the first 50 graded decisions: the card says so. */
  provisional: boolean
  /** Place on the leaderboard, when on it. */
  place?: number
}

export const SHARE_SIZE = 1080

const BG = '#0A0A0B'
const FG = '#FAFAFA'
const MUTED = '#A1A1AA'
const FAINT = '#2A2A30'
const PIP = '#7C8CF0'

/** What goes with the picture: one line, and where to find the game. */
export function shareText(card: ShareCard): string {
  const number = card.rating.toLocaleString('en-GB')
  const band = card.provisional ? 'provisional' : bandProgress(card.rating).band.name
  const place = card.place ? `, ${ordinal(card.place)} on the leaderboard` : ''
  return `My Pip Rating is ${number} (${band})${place}. playpip.io`
}

/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
export function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n.toLocaleString('en-GB')}th`
  const suffix = ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
  return `${n.toLocaleString('en-GB')}${suffix}`
}

/** The file name the picture is saved under. */
export function shareFileName(card: ShareCard): string {
  return `pip-rating-${card.rating}.png`
}

function rounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Shrinks the type until `text` fits `max` wide. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  size: number,
  max: number,
  font: string,
) {
  let px = size
  ctx.font = `${weight} ${px}px ${font}`
  while (ctx.measureText(text).width > max && px > 24) {
    px -= 4
    ctx.font = `${weight} ${px}px ${font}`
  }
}

/**
 * Draws the card on a `SHARE_SIZE` square canvas. `avatar` is the player's
 * face, already loaded; `font` is the page's own font stack, so the picture is
 * set in the type the app is.
 */
export function drawShareCard(
  ctx: CanvasRenderingContext2D,
  card: ShareCard,
  opts: {
    avatar?: CanvasImageSource | null
    font: string
    /** The player's colour as #rrggbb (lib/avatar `accentFromSwatch`). */
    accent?: string
  },
): void {
  const S = SHARE_SIZE
  const { font, accent = PIP } = opts
  const { band, filled } = bandProgress(card.rating)
  const at = RATING_BANDS.findIndex((b) => b.name === band.name)

  // The ground, and the light in the player's colour the number sits in.
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, S, S)
  const glow = ctx.createRadialGradient(S / 2, 430, 0, S / 2, 430, 620)
  glow.addColorStop(0, `${accent}4d`)
  glow.addColorStop(0.55, `${accent}14`)
  glow.addColorStop(1, `${accent}00`)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, S, S)

  ctx.textBaseline = 'alphabetic'

  // The wordmark, top left; what this is, top right.
  ctx.textAlign = 'left'
  ctx.fillStyle = FG
  ctx.font = `600 56px ${font}`
  ctx.fillText('pip', 80, 124)
  ctx.textAlign = 'right'
  ctx.fillStyle = MUTED
  ctx.font = `500 30px ${font}`
  ctx.fillText('PIP RATING', S - 80, 118)

  // The face and the name.
  const cx = S / 2
  const faceY = 300
  const r = 84
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, faceY, r, 0, Math.PI * 2)
  ctx.closePath()
  ctx.fillStyle = FAINT
  ctx.fill()
  if (opts.avatar) {
    ctx.clip()
    ctx.drawImage(opts.avatar, cx - r, faceY - r, r * 2, r * 2)
  }
  ctx.restore()
  ctx.beginPath()
  ctx.arc(cx, faceY, r + 5, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(250,250,250,0.18)'
  ctx.lineWidth = 4
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = FG
  fitText(ctx, card.name, 600, 52, S - 240, font)
  ctx.fillText(card.name, cx, 456)

  // The number.
  ctx.fillStyle = FG
  const number = card.rating.toLocaleString('en-GB')
  fitText(ctx, number, 600, 260, S - 200, font)
  ctx.fillText(number, cx, 720)

  // The band, in a pill.
  const label = card.provisional ? 'Provisional' : band.name
  ctx.font = `600 40px ${font}`
  const pillW = ctx.measureText(label).width + 72
  rounded(ctx, cx - pillW / 2, 760, pillW, 72, 36)
  ctx.fillStyle = card.provisional ? FAINT : accent
  ctx.fill()
  ctx.fillStyle = card.provisional ? MUTED : BG
  ctx.fillText(label, cx, 810)

  // The ladder: six rungs, the ones climbed filled, yours part filled.
  const left = 80
  const gap = 12
  const w = (S - left * 2 - gap * (RATING_BANDS.length - 1)) / RATING_BANDS.length
  const barY = 902
  RATING_BANDS.forEach((b, i) => {
    const x = left + i * (w + gap)
    rounded(ctx, x, barY, w, 14, 7)
    ctx.fillStyle = FAINT
    ctx.fill()
    const done = !card.provisional && i < at
    const here = !card.provisional && i === at
    if (done || here) {
      rounded(ctx, x, barY, done ? w : Math.max(14, w * filled), 14, 7)
      ctx.fillStyle = accent
      ctx.fill()
    }
    ctx.textAlign = 'left'
    ctx.font = `${here ? 600 : 400} 26px ${font}`
    ctx.fillStyle = here ? FG : MUTED
    ctx.fillText(b.name, x, barY + 52)
  })

  // The place, and where to find the game.
  ctx.font = `500 30px ${font}`
  ctx.fillStyle = MUTED
  ctx.textAlign = 'left'
  if (card.place) ctx.fillText(`${ordinal(card.place)} on the leaderboard`, left, S - 56)
  ctx.textAlign = 'right'
  ctx.fillStyle = FG
  ctx.fillText('playpip.io', S - left, S - 56)
}
