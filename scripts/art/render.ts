// Paints Pip's art. Every venue and menu painting is a scene in scenes/*.ts,
// drawn with the one house style in kit.ts, and written to public/ as a JPEG.
//
//   pnpm art                 paint everything into public/
//   pnpm art garage pub      paint only these
//   pnpm art --out /tmp/x    paint somewhere else (to look before replacing)
//   pnpm art --sheet         also write a contact sheet (sheet.jpg) beside them
//
// Deterministic: the same code paints the same pixels, so a diff in a painting
// is always a diff in a scene or in the kit.

import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

import { Kit } from './kit'
import { ART, type Art } from './scenes'

/** Output edge in pixels. Tiles show these at up to ~600 CSS px, so 2x holds. */
const EDGE = 1280
const ROOT = path.resolve(import.meta.dirname, '../..')

/** Film grain: keeps the long dark gradients from banding once they're a JPEG. */
function grain(edge: number): Buffer {
  const buf = Buffer.alloc(edge * edge * 3)
  let s = 0x9e3779b9
  const next = () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 0xffffffff
  }
  for (let i = 0; i < edge * edge; i++) {
    // Two uniforms summed: a soft triangular spread around mid-grey.
    const v = Math.round(128 + (next() + next() - 1) * 30)
    buf[i * 3] = v
    buf[i * 3 + 1] = v
    buf[i * 3 + 2] = v
  }
  return buf
}

function svgFor(art: Art): string {
  const k = new Kit(art.accent, art.id)
  return k.svg(art.scene(k))
}

async function paint(art: Art, noise: Buffer): Promise<Buffer> {
  return sharp(Buffer.from(svgFor(art)), { density: (72 * EDGE) / 1000 })
    .resize(EDGE, EDGE)
    .composite([
      { input: noise, raw: { width: EDGE, height: EDGE, channels: 3 }, blend: 'soft-light' },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer()
}

async function sheet(files: string[], out: string) {
  const cols = Math.min(6, Math.ceil(Math.sqrt(files.length)))
  // Big enough to judge a painting, small enough to see the set as one family.
  const cell = 480
  const gap = 8
  const rows = Math.ceil(files.length / cols)
  const tiles = await Promise.all(
    files.map(async (file, i) => ({
      input: await sharp(file).resize(cell, cell).toBuffer(),
      left: gap + (i % cols) * (cell + gap),
      top: gap + Math.floor(i / cols) * (cell + gap),
    })),
  )
  await sharp({
    create: {
      width: gap + cols * (cell + gap),
      height: gap + rows * (cell + gap),
      channels: 3,
      background: '#000000',
    },
  })
    .composite(tiles)
    .jpeg({ quality: 88 })
    .toFile(out)
}

async function main() {
  const args = process.argv.slice(2)
  const outAt = args.indexOf('--out')
  const outDir = outAt >= 0 ? path.resolve(args[outAt + 1]) : undefined
  const wantSheet = args.includes('--sheet')
  const wantSvg = args.includes('--svg')
  // Without --out, `outAt + 1` is 0, which used to drop the first id named.
  const ids = args.filter((a, i) => !a.startsWith('--') && (outAt < 0 || i !== outAt + 1))

  const unknown = ids.filter((id) => !ART.some((a) => a.id === id))
  if (unknown.length) throw new Error(`No such painting: ${unknown.join(', ')}`)
  const todo = ids.length ? ART.filter((a) => ids.includes(a.id)) : ART

  const noise = grain(EDGE)
  const written: string[] = []
  for (const art of todo) {
    const dir = outDir ?? path.join(ROOT, 'public', art.dir)
    await mkdir(dir, { recursive: true })
    const file = path.join(dir, `${art.id}.jpg`)
    const jpg = await paint(art, noise)
    await writeFile(file, jpg)
    if (wantSvg) await writeFile(path.join(dir, `${art.id}.svg`), svgFor(art))
    written.push(file)
    console.log(`${art.dir}/${art.id}.jpg  ${Math.round(jpg.length / 1024)} KB`)
  }
  if (wantSheet) {
    const out = path.join(outDir ?? path.join(ROOT, 'public'), 'sheet.jpg')
    await sheet(written, out)
    console.log(out)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
