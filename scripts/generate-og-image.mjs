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
 * The card is square. A chat app that shows the picture beside the
 * link cuts it to a square, so a landscape card would lose its sides
 * there, while a square card only gets cropped by the platforms that
 * insist on a landscape strip — and the wording sits in the middle
 * band, which is the part that survives that crop.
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

const CARD_SIZE = 1200
const MARGIN = 96

function convert(args) {
  execFileSync('convert', args, { stdio: ['ignore', 'ignore', 'inherit'] })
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
    '-size', `${CARD_SIZE}x${CARD_SIZE}`,
    `xc:${CANVAS}`,
    '-gravity', 'NorthWest',
  ]

  // The brand mark of the favicon, in the accent colour.
  drawBrandGrid(args, MARGIN, MARGIN, 30, 14, ACCENT)

  // The wordmark, in the same mono face as the top bar. The wording
  // sits in the middle band of the card, the part that a landscape
  // crop by a platform keeps.
  args.push(
    '-font', FONT_MONO,
    '-pointsize', 92,
    '-fill', INK,
    '-annotate', `+${MARGIN - 4}+300`, 'What I Use'
  )

  // The Chinese subtitle.
  args.push(
    '-font', FONT_CJK,
    '-pointsize', 44,
    '-fill', INK,
    '-annotate', `+${MARGIN}+424`, '个人工具收藏与使用指南'
  )

  // The one line that says what the catalogue is.
  args.push(
    '-font', FONT_CJK,
    '-pointsize', 29,
    '-fill', INK_MUTED,
    '-annotate', `+${MARGIN}+498`, '按分类、平台与标签筛选，每个工具附中文简介与实践指南'
  )

  // A short accent rule under the wording.
  args.push(
    '-fill', ACCENT,
    '-stroke', 'none',
    '-draw', `rectangle ${MARGIN},562 ${MARGIN + 96},566`
  )

  // The brand grid again, large and quiet, to fill the lower half and
  // to echo the mark above. It sits below the wording, so a landscape
  // crop by a platform keeps the text and loses only the texture.
  // Two groups of the same size, spaced so the outer margins match.
  // The grid is 440 wide and tall, so it ends above the address.
  drawBrandGrid(args, MARGIN, 592, 124, 34, GRID_FAINT)
  drawBrandGrid(args, 664, 592, 124, 34, GRID_FAINT)

  // The address, so the card carries the site it points at. It gets a
  // row of its own below the grids, so it does not sit on top of them.
  args.push(
    '-font', FONT_MONO_REGULAR,
    '-pointsize', 26,
    '-fill', ACCENT,
    '-annotate', `+${MARGIN}+1084`, 'tools.kohsruhe.com'
  )

  args.push('-strip', output)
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
