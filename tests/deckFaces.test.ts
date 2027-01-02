import test from 'ava'
import { DECK_LOOKS } from '@/config/deckFaces'
import { DECK_FACES } from '@/config/shop'

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** `ink` laid over `paper` at `alpha`: the Poster deck's big suit, which a 10 runs across. */
function over(ink: string, paper: string, alpha: number): string {
  const [a, b] = [rgb(ink), rgb(paper)]
  const mix = a.map((c, i) => Math.round((c * alpha + b[i]! * (1 - alpha)) * 255))
  return `#${mix.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

const SUITS = ['h', 'd', 's', 'c'] as const

test('every printed deck is for sale', (t) => {
  const ids = new Set(DECK_FACES.map((f) => f.id))
  for (const id of Object.keys(DECK_LOOKS)) t.true(ids.has(id), `${id} is drawn and not sold`)
})

// Docs/shop.md rule 1: a cosmetic never touches what you can know.
test('every ink reads on its own paper', (t) => {
  for (const [id, look] of Object.entries(DECK_LOOKS)) {
    for (const suit of SUITS) {
      for (const stock of look.stock[suit]) {
        const ground = over(look.ink[suit], stock, look.poster ?? 0)
        const ratio = contrast(look.ink[suit], ground)
        t.true(ratio >= 4.5, `${id} ${suit} on ${stock} is ${ratio.toFixed(2)}:1`)
      }
    }
  }
})

test('a red suit never passes for a black one', (t) => {
  for (const [id, look] of Object.entries(DECK_LOOKS)) {
    for (const red of ['h', 'd'] as const) {
      for (const black of ['s', 'c'] as const) {
        const [a, b] = [rgb(look.ink[red]), rgb(look.ink[black])]
        const apart = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
        t.true(apart >= 0.35, `${id}: ${red} and ${black} are ${apart.toFixed(2)} apart`)
      }
    }
  }
})
