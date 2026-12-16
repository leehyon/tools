import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * The app shell is a fixed-height grid. Its rows must be declared
 * explicitly: with implicit rows the leftover space was handed to the
 * title bar, so filtering down to a handful of tools stretched the bar
 * into a tall band of empty space above and below the controls.
 *
 * These assertions guard the stylesheet, since the layout itself can
 * only be measured in a browser.
 */
const css = readFileSync(fileURLToPath(new URL('./styles.css', import.meta.url)), 'utf8')

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm').exec(css)
  expect(match, `no rule found for ${selector}`).not.toBeNull()
  return match?.[1] ?? ''
}

describe('app shell', () => {
  it('declares the rows so the title bar keeps its own height', () => {
    const body = ruleBody('.app')
    expect(body).toMatch(/grid-template-rows:\s*auto\s+minmax\(0,\s*1fr\)/)
  })

  it('keeps the title bar spanning both columns', () => {
    expect(ruleBody('.topbar')).toMatch(/grid-column:\s*1\s*\/\s*-1/)
  })
})

describe('brand', () => {
  it('keeps the ASCII mark from shrinking beside the wordmark', () => {
    const mark = ruleBody('.brandmark')
    expect(mark).toMatch(/flex:\s*none/)
    expect(mark).toMatch(/white-space:\s*pre/)
    expect(ruleBody('.brand')).toMatch(/align-items:\s*center/)
  })
})

describe('sidebar footer', () => {
  it('scrolls the filter groups so the footer links stay pinned to the bottom', () => {
    const rail = ruleBody('.rail')
    expect(rail).toMatch(/display:\s*flex/)
    expect(rail).toMatch(/flex-direction:\s*column/)
    expect(rail).toMatch(/overflow:\s*hidden/)
    const scroll = ruleBody('.railscroll')
    expect(scroll).toMatch(/min-height:\s*0/)
    expect(scroll).toMatch(/overflow-y:\s*auto/)
    expect(ruleBody('.raillink')).toMatch(/flex:\s*none/)
  })
})

describe('tool list header', () => {
  it('keeps the header on a single row so the sort control never wraps away', () => {
    expect(ruleBody('.listhead')).toMatch(/flex-wrap:\s*nowrap/)
  })

  it('never lets the chips wrap onto a second line', () => {
    expect(ruleBody('.activechips')).toMatch(/flex-wrap:\s*nowrap/)
  })

  it('keeps the title and the sort control at their natural width', () => {
    expect(ruleBody('.listhead h2')).toMatch(/flex:\s*0 0 auto/)
    expect(ruleBody('.segmented')).toMatch(/flex:\s*0 0 auto/)
  })

  it('keeps the title and the count on a single line', () => {
    expect(ruleBody('.listhead h2')).toMatch(/white-space:\s*nowrap/)
    expect(ruleBody('.listhead .count')).toMatch(/white-space:\s*nowrap/)
  })

  it('keeps the remove button reachable when the chip label is long', () => {
    expect(ruleBody('.chip')).toMatch(/flex:\s*0 0 auto/)
    expect(ruleBody('.chip svg')).toMatch(/flex:\s*none/)
  })
})
