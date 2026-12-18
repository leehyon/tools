import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

/**
 * A minimal PNG reader, enough to look at the pixels of the share card.
 *
 * The card has to survive being cut down to a square by a chat app, so
 * a test has to be able to see where the text is. Reading the pixels
 * here keeps the test free of ImageMagick, which the build machine is
 * not required to have.
 */

/** The channels of a pixel. */
export type Pixel = { r: number; g: number; b: number; a: number }

/**
 * Decode an 8 bit truecolour PNG into its pixels.
 *
 * Only what the card uses is supported: eight bits per channel, colour
 * type 6 (RGBA) or 2 (RGB), no interlacing. Anything else is an error
 * rather than a guess.
 */
export function readPng(path: string): { width: number; height: number; pixels: Pixel[] } {
  const file = readFileSync(path)
  const signature = file.subarray(0, 8)
  if (
    signature[0] !== 0x89 ||
    signature[1] !== 0x50 ||
    signature[2] !== 0x4e ||
    signature[3] !== 0x47
  ) {
    throw new Error(`${path} is not a PNG`)
  }

  let width = 0
  let height = 0
  let channels = 0
  const data: Buffer[] = []

  let offset = 8
  while (offset < file.length) {
    const length = file.readUInt32BE(offset)
    const type = file.toString('ascii', offset + 4, offset + 8)
    const body = file.subarray(offset + 8, offset + 8 + length)

    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      const depth = body[8]
      const colour = body[9]
      const interlace = body[12]
      if (depth !== 8) throw new Error(`unsupported bit depth ${depth}`)
      if (colour !== 6 && colour !== 2) throw new Error(`unsupported colour type ${colour}`)
      if (interlace !== 0) throw new Error('interlaced PNG is not supported')
      channels = colour === 6 ? 4 : 3
    } else if (type === 'IDAT') {
      data.push(body)
    } else if (type === 'IEND') {
      break
    }

    offset += 12 + length
  }

  const raw = inflateSync(Buffer.concat(data))
  const stride = width * channels
  // The unfiltered bytes of every scanline, kept row by row.
  const rows: Buffer[] = []

  let source = 0
  for (let y = 0; y < height; y += 1) {
    const filter = raw[source]
    source += 1
    const row = Buffer.alloc(stride)
    for (let x = 0; x < stride; x += 1) {
      const value = raw[source + x]!
      const left = x >= channels ? row[x - channels]! : 0
      const up = y > 0 ? rows[y - 1]![x]! : 0
      const upLeft = y > 0 && x >= channels ? rows[y - 1]![x - channels]! : 0
      row[x] = unfilter(filter, value, left, up, upLeft) & 0xff
    }
    source += stride
    rows.push(row)
  }

  const pixels: Pixel[] = new Array(width * height)
  for (let y = 0; y < height; y += 1) {
    const row = rows[y]!
    for (let x = 0; x < width; x += 1) {
      const base = x * channels
      pixels[y * width + x] = {
        r: row[base]!,
        g: row[base + 1]!,
        b: row[base + 2]!,
        a: channels === 4 ? row[base + 3]! : 255
      }
    }
  }

  return { width, height, pixels }
}

/** The PNG filter of a scanline, undone. */
function unfilter(filter: number, value: number, left: number, up: number, upLeft: number): number {
  switch (filter) {
    case 0:
      return value
    case 1:
      return value + left
    case 2:
      return value + up
    case 3:
      return value + ((left + up) >> 1)
    case 4:
      return value + paeth(left, up, upLeft)
    default:
      throw new Error(`unknown filter ${filter}`)
  }
}

function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft
  const dLeft = Math.abs(estimate - left)
  const dUp = Math.abs(estimate - up)
  const dUpLeft = Math.abs(estimate - upLeft)
  if (dLeft <= dUp && dLeft <= dUpLeft) return left
  return dUp <= dUpLeft ? up : upLeft
}
