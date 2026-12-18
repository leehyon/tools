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

const FONT_MONO = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf'
const FONT_MONO_REGULAR = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf'
const FONT_CJK = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'

const CARD_WIDTH = 1200
const CARD_HEIGHT = 630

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
    '-size', `${CARD_WIDTH}x${CARD_HEIGHT}`,
    `xc:${CANVAS}`,
    '-gravity', 'NorthWest',
  ]

  // The brand grid of the favicon, in the accent colour.
  drawBrandGrid(args, 88, 92, 26, 12, ACCENT)

  // The wordmark, in the same mono face as the top bar.
  args.push(
    '-font', FONT_MONO,
    '-pointsize', 78,
    '-fill', INK,
    '-annotate', '+86+246', 'What I Use'
  )

  // The Chinese subtitle.
  args.push(
    '-font', FONT_CJK,
    '-pointsize', 38,
    '-fill', INK,
    '-annotate', '+90+350', '个人工具收藏与使用指南'
  )

  // The one line that says what the catalogue is.
  args.push(
    '-font', FONT_CJK,
    '-pointsize', 27,
    '-fill', INK_MUTED,
    '-annotate', '+92+412', '按分类、平台与标签筛选，每个工具附中文简介与实践指南'
  )

  // The address, so the card carries the site it points at.
  args.push(
    '-font', FONT_MONO_REGULAR,
    '-pointsize', 24,
    '-fill', ACCENT,
    '-annotate', '+90+530', 'tools.kohsruhe.com'
  )

  // A faint grid of the brand mark on the right, as a quiet texture.
  drawBrandGrid(args, 940, 150, 20, 10, '#2f2f2c')
  drawBrandGrid(args, 940, 320, 20, 10, '#2f2f2c')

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
