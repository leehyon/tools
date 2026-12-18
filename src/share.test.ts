import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readPng } from './png'

/**
 * A shared link is turned into a card by the platform, not by the page:
 * the crawler reads the markup and fetches the image on its own. So the
 * metadata has to be in the HTML of the shell, and the image has to be a
 * bitmap at an absolute URL.
 *
 * These assertions guard that contract, since a missing tag or a
 * relative image URL silently drops the preview.
 */
const root = fileURLToPath(new URL('..', import.meta.url))
const html = readFileSync(`${root}/index.html`, 'utf-8')

function meta(property: string): string | undefined {
  const match = new RegExp(
    `<meta[^>]*property=["']${property}["'][^>]*content=["']([^"']*)["']`,
    'i'
  ).exec(html)
  return match?.[1]
}

function metaByName(name: string): string | undefined {
  const match = new RegExp(
    `<meta[^>]*name=["']${name}["'][^>]*content=["']([^"']*)["']`,
    'i'
  ).exec(html)
  return match?.[1]
}

/** The pixel size of a PNG, read from the header of the file. */
function pngSize(path: string): { width: number; height: number } {
  const header = readFileSync(path).subarray(16, 24)
  return { width: header.readUInt32BE(0), height: header.readUInt32BE(4) }
}

describe('share metadata', () => {
  it('declares the Open Graph card', () => {
    expect(meta('og:type')).toBe('website')
    expect(meta('og:site_name')).toBe('What I Use')
    expect(meta('og:title')).toBeTruthy()
    expect(meta('og:description')).toBeTruthy()
  })

  it('points at the preview image with an absolute URL', () => {
    const image = meta('og:image')
    expect(image).toBe('https://tools.kohsruhe.com/og.png')
    expect(image).toMatch(/^https:\/\//)
  })

  it('declares the size of the preview image', () => {
    expect(meta('og:image:type')).toBe('image/png')
    // The declared size has to be the size of the file: a platform that
    // reserves a landscape slot for a square image leaves a gap.
    const { width, height } = pngSize(`${root}/public/og.png`)
    expect(meta('og:image:width')).toBe(String(width))
    expect(meta('og:image:height')).toBe(String(height))
  })

  it('declares the Twitter card', () => {
    expect(metaByName('twitter:card')).toBe('summary_large_image')
    expect(metaByName('twitter:title')).toBeTruthy()
    expect(metaByName('twitter:image')).toBe('https://tools.kohsruhe.com/og.png')
  })

  it('has a title and a description of their own', () => {
    expect(html).toMatch(/<title>[^<]+<\/title>/)
    expect(metaByName('description')).toBeTruthy()
  })
})

describe('share images', () => {
  it('ships the preview image as a bitmap, since SVG is ignored', () => {
    const image = `${root}/public/og.png`
    expect(existsSync(image)).toBe(true)
    // The PNG signature, so a renamed SVG cannot pass for one.
    const header = readFileSync(image).subarray(0, 8)
    expect([...header]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  })

  it('ships a preview image of the standard Open Graph size', () => {
    const { width, height } = pngSize(`${root}/public/og.png`)
    expect(width).toBe(1200)
    expect(height).toBe(630)
  })

  it('keeps the message inside the square that a chat app cuts out', () => {
    // WeChat cuts a wide image down to a square and keeps the middle of
    // it. Anything that carries the message has to be in that middle
    // square, or the shared link shows a clipped card.
    const { width, height, pixels } = readPng(`${root}/public/og.png`)
    const safe = Math.min(width, height)
    const safeLeft = Math.floor((width - safe) / 2)
    const safeRight = safeLeft + safe

    // The texture outside the square is drawn in a dark grey. The text
    // is drawn in ink, which is far brighter, so a pixel this bright
    // out there would be a line that leaves the safe square.
    const ink = 120

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (x >= safeLeft && x < safeRight) continue
        const pixel = pixels[y * width + x]!
        if (Math.max(pixel.r, pixel.g, pixel.b) >= ink) {
          throw new Error(
            `the card has ink at ${x},${y}, outside the safe square ` +
              `${safeLeft}..${safeRight}`
          )
        }
      }
    }
  })

  it('ships the touch icon for the share sheet of a phone', () => {
    expect(existsSync(`${root}/public/apple-touch-icon.png`)).toBe(true)
    expect(html).toMatch(/rel=["']apple-touch-icon["']/)
  })
})
