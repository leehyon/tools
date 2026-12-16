#!/usr/bin/env node
// Checks every text color in the stylesheet against the background it
// actually sits on, in both appearances.
//
// The rule is the one from accessibility.md › Vision: 4.5:1 for text up
// to 17 pt, 3:1 for 18 pt and larger or bold text. This script uses the
// stricter 4.5:1 floor for every pair.
//
// Usage: node scripts/check-contrast.mjs

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CSS_FILE = path.resolve(__dirname, '..', 'src', 'styles.css')

const MIN_RATIO = 4.5

// The palettes are read from the stylesheet itself, so the checker can
// never drift away from the values the page actually uses.
function readScheme(css, selector) {
  const start = css.indexOf(selector)
  if (start === -1) throw new Error(`selector not found: ${selector}`)
  const open = css.indexOf('{', start)
  const close = css.indexOf('}', open)
  const body = css.slice(open + 1, close)
  const scheme = {}
  for (const line of body.split('\n')) {
    const match = line.match(/^\s*(--[\w-]+)\s*:\s*([^;]+);/)
    if (match) scheme[match[1]] = match[2].trim()
  }
  return scheme
}

const CSS = fs.readFileSync(CSS_FILE, 'utf-8')
const LIGHT = readScheme(CSS, ':root')
const DARK = readScheme(CSS, "[data-theme='dark']")

function parseColor(value) {
  const text = value.trim()
  if (text.startsWith('#')) {
    const hex = text.slice(1)
    if (hex.length === 3) {
      return { rgb: [0, 1, 2].map((i) => parseInt(hex[i] + hex[i], 16) / 255), alpha: 1 }
    }
    return { rgb: [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), alpha: 1 }
  }
  const match = text.match(/rgba?\(([^)]+)\)/)
  if (!match) return null
  const parts = match[1].split(',').map((p) => parseFloat(p))
  return {
    rgb: [parts[0] / 255, parts[1] / 255, parts[2] / 255],
    alpha: parts.length > 3 ? parts[3] : 1
  }
}

// Blend a translucent color over an opaque one.
function blend(fg, bg) {
  const alpha = fg.alpha ?? 1
  if (alpha >= 1) return fg.rgb
  return fg.rgb.map((c, i) => alpha * c + (1 - alpha) * bg[i])
}

function luminance(rgb) {
  const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)))
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}

function ratio(fg, bg) {
  const l1 = luminance(fg)
  const l2 = luminance(bg)
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]
  return (hi + 0.05) / (lo + 0.05)
}

function resolve(value, scheme, stack = []) {
  const raw = value.trim()
  if (raw.startsWith('var(')) {
    const name = raw.slice(4, raw.indexOf(')')).trim()
    return resolve(scheme[name] ?? '#000000', scheme, stack)
  }
  // A bare token name, e.g. "--label".
  if (raw.startsWith('--')) {
    return resolve(scheme[raw] ?? '#000000', scheme, stack)
  }
  const parsed = parseColor(raw)
  if (!parsed) return null
  if (parsed.alpha < 1) {
    // Blend over the nearest opaque background in the stack.
    const base = stack.find((c) => c.alpha >= 1) ?? { rgb: [1, 1, 1] }
    return blend(parsed, base.rgb)
  }
  return parsed.rgb
}

function stackColor(scheme, names) {
  // Resolve a background stack from the bottom up.
  let current = { rgb: [1, 1, 1], alpha: 1 }
  for (const name of names) {
    const parsed = parseColor(scheme[name] ?? '#ffffff')
    if (!parsed) continue
    if (parsed.alpha !== undefined && parsed.alpha < 1) {
      current = { rgb: blend(parsed, current.rgb), alpha: 1 }
    } else {
      current = { rgb: parsed.rgb, alpha: 1 }
    }
  }
  return current
}

// The text/background pairs that appear in the stylesheet, with the
// background stack each one actually sits on.
const PAIRS = [
  { fg: '--label', bg: ['--bg-cell'], where: '.panel, .stat, .tooltbl thead th' },
  { fg: '--label', bg: ['--bg-grouped'], where: '.main, .rail' },
  { fg: '--label', bg: ['--bg-cell', '--fill-2'], where: '.tooltbl tbody tr:hover td' },
  { fg: '--label', bg: ['--bg-cell', '--fill-2'], where: '.tag:hover' },
  { fg: '--label-2', bg: ['--bg-cell'], where: '.panelhead .sub, .count, .tsum' },
  { fg: '--label-2', bg: ['--bg-grouped'], where: '.railnote, .tagscale, .chartlegend' },
  { fg: '--label-2', bg: ['--bg-cell', '--fill-2'], where: '.tooltbl tbody tr:hover td' },
  { fg: '--label-2', bg: ['--bg-grouped', '--fill-2'], where: '.note, .tagscale on grouped' },
  { fg: '--label-2', bg: ['--bg-cell', '--fill-2'], where: '.searchwrap input placeholder over field fill' },
  { fg: '--placeholder', bg: ['--bg-cell', '--fill-2'], where: '.tagsearch::placeholder' },
  { fg: '--accent-text', bg: ['--bg-cell'], where: '.chip, .rowbtn.primary, .loadmore:hover' },
  { fg: '--accent-text', bg: ['--bg-grouped'], where: '.recommendcard .h a:hover' },
  { fg: '--on-accent', bg: ['--accent-fill'], where: '.facet[aria-pressed], .tag[aria-pressed]' },
  { fg: '--on-accent', bg: ['--accent-fill'], where: '.facet[aria-pressed] .count, .tag[aria-pressed] .n' },
  { fg: '--on-accent', bg: ['--accent-fill'], where: '.rowbtn.primary:hover' }
]

let failures = 0
let checks = 0

for (const [schemeName, scheme] of [['light', LIGHT], ['dark', DARK]]) {
  console.log(`\n=== ${schemeName} appearance ===`)
  for (const pair of PAIRS) {
    const bg = stackColor(scheme, pair.bg)
    const fg = resolve(pair.fg, scheme, [bg])
    const r = ratio(fg, bg.rgb)
    checks++
    const ok = r >= MIN_RATIO
    if (!ok) failures++
    console.log(
      `${ok ? 'OK   ' : 'FAIL '} ${r.toFixed(2)}:1  ${pair.fg} on ${pair.bg.join(' + ')}  (${pair.where})`
    )
  }
}

console.log(`\n${checks - failures}/${checks} pairs pass the ${MIN_RATIO}:1 floor.`)
if (failures > 0) {
  console.error(`${failures} pair(s) below the floor.`)
  process.exit(1)
}
