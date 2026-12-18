#!/usr/bin/env node
/**
 * Generate the share images of the site: the Open Graph card and the
 * Apple touch icon.
 *
 * Social platforms only render a bitmap preview, an SVG is ignored, so
 * the card has to be a real PNG. It is drawn with ImageMagick from the
 * same palette and the same typefaces as the site itself, so the card
 * and the page look like one thing.
 *
 * The card keeps the standard 1200x630 of the Open Graph spec, but its
 * composition is built for the platforms that cut a landscape image
 * down to a square: a chat app shows the picture beside the link in a
 * square, and WeChat cuts the middle out of a wide image to get one.
 * Both take the centre, so everything that carries the message lives in
 * the middle square of the card, and only the texture sits outside it.
 * The generator refuses to draw a line that would leave that square,
 * so the safe zone cannot break by accident.
 *
 * Run it after a change of the brand:
 *
 *   npm run generate:og
 *
 * The output is committed, so a deploy never depends on ImageMagick
 * being installed on the build machine.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PUBLIC_DIR = resolve(ROOT, 'public')

/* The claude.dev palette, see src/styles.css */
const CANVAS = '#141413'
const INK = '#faf9f5'
const INK_MUTED = '#b0aea5'
const ACCENT = '#d97757'
const GRID_FAINT = '#2f2f2c'

const FONT_MONO = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf'
const FONT_MONO_REGULAR = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf'
const FONT_CJK = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'

const CARD_WIDTH = 1200
const CARD_HEIGHT = 630

/**
 * The middle square of the card. A platform that cuts a wide image down
 * to a square keeps this part of it, so nothing that carries the
 * message may stick out of it.
 */
const SAFE_WIDTH = 630
const SAFE_LEFT = (CARD_WIDTH - SAFE_WIDTH) / 2
const SAFE_RIGHT = SAFE_LEFT + SAFE_WIDTH

function convert(args) {
  execFileSync('convert', args, { stdio: ['ignore', 'ignore', 'inherit'] })
}

/** The width of a rendered text, in pixels. */
function measure(text, font, pointsize) {
  const output = execFileSync(
    'convert',
    ['-font', font, '-pointsize', String(pointsize), `label:${text}`, '-format', '%w', 'info:'],
    { encoding: 'utf-8' }
  )
  return Number(output.trim())
}

/**
 * A line of text centred on the card, with a check that it stays inside
 * the safe square. A line that would leave it is a mistake in the
 * layout, not something to draw and discover later.
 */
function centeredText(args, text, font, pointsize, y, fill) {
  const width = measure(text, font, pointsize)
  const left = (CARD_WIDTH - width) / 2
  if (left < SAFE_LEFT || left + width > SAFE_RIGHT) {
    throw new Error(
      `"${text}" is ${width}px wide and leaves the ${SAFE_WIDTH}px safe square. ` +
        'Shorten the line or move it out of the message.'
    )
  }
  args.push(
    '-font', font,
    '-pointsize', String(pointsize),
    '-fill', fill,
    '-annotate', `+${Math.round(left)}+${y}`,
    text
  )
}

/** A rounded square of the brand grid, the shape of the favicon. */
function gridSquare(x, y, size) {
  return `roundrectangle ${x},${y} ${x + size},${y + size} ${size * 0.22},${size * 0.22}`
}

/**
 * The brand grid of the favicon: a 3x3 set of rounded squares with the
 * bottom right one left out, so the mark reads as a growing collection.
 */
function drawBrandGrid(args, originX, originY, cell, gap, color) {
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      if (row === 2 && column === 2) continue
      args.push('-fill', color, '-stroke', 'none', '-draw', gridSquare(
        originX + column * (cell + gap),
        originY + row * (cell + gap),
        cell
      ))
    }
  }
}

function buildCard() {
  const output = resolve(PUBLIC_DIR, 'og.png')
  const args = [
    '-size', `${CARD_WIDTH}x${CARD_HEIGHT}`,
    `xc:${CANVAS}`,
    '-gravity', 'NorthWest',
  ]

  // The brand mark, centred above the wordmark. It is the one thing
  // that has to survive every crop.
  const markCell = 30
  const markGap = 14
  const markSize = 3 * markCell + 2 * markGap
  drawBrandGrid(args, (CARD_WIDTH - markSize) / 2, 92, markCell, markGap, ACCENT)

  // The wordmark, in the same mono face as the top bar.
  centeredText(args, 'What I Use', FONT_MONO, 76, 246, INK)

  // The Chinese subtitle.
  centeredText(args, '个人工具收藏与使用指南', FONT_CJK, 38, 330, INK)

  // The one line that says what the catalogue is, split in two so it
  // stays inside the safe square.
  centeredText(args, '按分类、平台与标签筛选', FONT_CJK, 27, 396, INK_MUTED)
  centeredText(args, '每个工具附中文简介与实践指南', FONT_CJK, 27, 434, INK_MUTED)

  // A short accent rule under the wording.
  args.push(
    '-fill', ACCENT,
    '-stroke', 'none',
    '-draw', `rectangle ${(CARD_WIDTH - 96) / 2},478 ${(CARD_WIDTH + 96) / 2},482`
  )

  // The address, so the card carries the site it points at.
  centeredText(args, 'tools.kohsruhe.com', FONT_MONO_REGULAR, 24, 524, ACCENT)

  // The texture outside the safe square. A square crop loses it, which
  // is the point: it is there for the platforms that show the card as
  // it is, and it carries nothing.
  drawBrandGrid(args, 158, 244, 26, 12, GRID_FAINT)
  drawBrandGrid(args, 940, 244, 26, 12, GRID_FAINT)

  // Eight bits per channel is plenty for a preview and keeps the file
  // small, so the card is fetched fast by a crawler.
  args.push('-strip', '-depth', '8', '-type', 'TrueColorAlpha', output)
  convert(args)
  return output
}

/** The icon iOS puts on the home screen and in the share sheet. */
function buildTouchIcon() {
  const output = resolve(PUBLIC_DIR, 'apple-touch-icon.png')
  const size = 180
  const args = [
    '-size', `${size}x${size}`,
    `xc:${CANVAS}`,
    '-gravity', 'NorthWest',
  ]
  drawBrandGrid(args, 24, 24, 38, 14, ACCENT)
  args.push('-strip', output)
  convert(args)
  return output
}

mkdirSync(PUBLIC_DIR, { recursive: true })
console.log(`wrote ${buildCard()}`)
console.log(`wrote ${buildTouchIcon()}`)
