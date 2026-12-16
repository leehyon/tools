import { describe, expect, it } from 'vitest'
import { normalizeTool, safeUrl, toRow, uniq, weekStartIsoFromTimestampSeconds } from './utils'

describe('normalizeTool', () => {
  it('rejects entries without a name or a url', () => {
    expect(normalizeTool({ name: 'No url' })).toBeNull()
    expect(normalizeTool({ url: 'https://example.test' })).toBeNull()
    expect(normalizeTool(null)).toBeNull()
    expect(normalizeTool('a string')).toBeNull()
  })

  it('accepts a minimal entry', () => {
    const tool = normalizeTool({ name: 'Example', url: 'https://example.test' })
    expect(tool?.name).toBe('Example')
    expect(tool?.tags).toEqual([])
    expect(tool?.scenarios).toEqual([])
  })

  it('reads the platform list from either spelling of the key', () => {
    const lower = normalizeTool({ name: 'A', url: 'https://a.test', platform: ['Mac'] })
    const upper = normalizeTool({ name: 'A', url: 'https://a.test', Platform: ['Mac'] })
    expect(lower?.Platform).toEqual(['Mac'])
    expect(upper?.Platform).toEqual(['Mac'])
  })

  it('folds platform aliases onto their canonical spelling', () => {
    const tool = normalizeTool({ name: 'A', url: 'https://a.test', platform: ['macOS', 'win32'] })
    expect(tool?.Platform).toEqual(['Mac', 'Windows'])
  })

  it('drops platform duplicates that differ only in case', () => {
    const tool = normalizeTool({ name: 'A', url: 'https://a.test', platform: ['Mac', 'MAC'] })
    expect(tool?.Platform).toEqual(['Mac'])
  })

  it('drops platforms that are not in the known vocabulary', () => {
    const tool = normalizeTool({
      name: 'A',
      url: 'https://a.test',
      platform: ['Mac', 'FreeBSD', 'NetBSD', 'BSD', 'OpenBSD', 'Plan9']
    })
    expect(tool?.Platform).toEqual(['Mac'])
  })

  it('keeps every platform the catalogue knows about', () => {
    const known = ['Mac', 'Windows', 'Linux', 'Web', 'Browser Extension', 'Android', 'iOS', 'Docker', 'CLI', 'Node.js']
    const tool = normalizeTool({ name: 'A', url: 'https://a.test', platform: known })
    expect(tool?.Platform).toEqual(known)
  })
})

describe('safeUrl', () => {
  it('accepts http and https', () => {
    expect(safeUrl('https://example.test')).toBe('https://example.test/')
    expect(safeUrl('http://example.test')).toBe('http://example.test/')
  })

  it('rejects other protocols and malformed urls', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('')
    expect(safeUrl('data:text/html,<script>')).toBe('')
    expect(safeUrl('not a url')).toBe('')
  })
})

describe('toRow', () => {
  it('derives the date from the timestamp', () => {
    const row = toRow({
      name: 'A',
      url: 'https://a.test',
      timestamp: 1778465498
    })
    expect(row.date).toBe('2026-05-11')
  })

  it('falls back to the month when there is no timestamp', () => {
    const row = toRow({ name: 'A', url: 'https://a.test', month: '202605' })
    expect(row.date).toBe('202605')
  })

  it('deduplicates the tag and category lists', () => {
    const row = toRow({
      name: 'A',
      url: 'https://a.test',
      tags: ['One', 'One'],
      categories: ['Developer Tools', 'Developer Tools']
    })
    expect(row.tags).toEqual(['One'])
    expect(row.categories).toEqual(['Developer Tools'])
  })
})

describe('uniq', () => {
  it('removes duplicates while keeping the order', () => {
    expect(uniq(['b', 'a', 'b'])).toEqual(['b', 'a'])
  })
})

describe('weekStartIsoFromTimestampSeconds', () => {
  it('returns the Monday of the week', () => {
    // 2026-05-13 is a Wednesday.
    const wednesday = Date.UTC(2026, 4, 13, 12) / 1000
    expect(weekStartIsoFromTimestampSeconds(wednesday)).toBe('2026-05-11')
  })

  it('returns unknown for an invalid timestamp', () => {
    expect(weekStartIsoFromTimestampSeconds(Number.NaN)).toBe('unknown')
  })
})
