import { describe, expect, it } from 'vitest'
import { scoreRow, searchRows } from './search'
import type { SearchTool } from './searchIndex'

function tool(overrides: Partial<SearchTool> = {}): SearchTool {
  return {
    name: 'Example',
    url: 'https://example.test',
    tldr: 'A tool that does something',
    scenarios: [],
    categories: [],
    platform: [],
    tags: [],
    timestamp: 0,
    ...overrides
  }
}

describe('scoreRow', () => {
  it('scores nothing for an empty query', () => {
    expect(scoreRow(tool({ scenarios: ['终端提示符'] }), '  ')).toBe(0)
  })

  it('scores a scenario that contains the whole query higher than a partial match', () => {
    const exact = scoreRow(tool({ scenarios: ['管理终端提示符'] }), '终端提示符')
    const partial = scoreRow(tool({ scenarios: ['完全不同的用途'] }), '终端')
    expect(exact).toBeGreaterThan(partial)
  })

  it('scores tags higher than the summary', () => {
    const tagged = scoreRow(tool({ tags: ['Terminal'] }), 'terminal')
    const summarised = scoreRow(tool({ tldr: 'A terminal thing' }), 'terminal')
    expect(tagged).toBeGreaterThan(summarised)
  })

  it('returns zero when nothing matches', () => {
    expect(scoreRow(tool({ scenarios: ['写作工具'] }), 'kubernetes')).toBe(0)
  })
})

describe('searchRows', () => {
  it('returns the best match first', () => {
    const rows = [
      tool({ name: 'Weak', scenarios: ['偶尔提到终端'] }),
      tool({ name: 'Strong', scenarios: ['终端提示符定制'] })
    ]
    const hits = searchRows(rows, '终端提示符')
    expect(hits[0].name).toBe('Strong')
  })

  it('returns nothing for an empty query', () => {
    expect(searchRows([tool({ scenarios: ['写作'] })], '')).toEqual([])
  })

  it('reports the scenario that matched the query', () => {
    const rows = [tool({ scenarios: ['批量重命名文件', '整理照片'] })]
    const hits = searchRows(rows, '照片')
    expect(hits[0].matchedScenario).toBe('整理照片')
  })

  it('falls back to the first scenario when the match came from a tag', () => {
    // The row matches on its tag, so no scenario contains the query.
    const rows = [tool({ scenarios: ['批量重命名文件', '整理照片'], tags: ['Renamer'] })]
    const hits = searchRows(rows, 'renamer')
    expect(hits[0].matchedScenario).toBe('批量重命名文件')
  })

  it('honours the limit', () => {
    const rows = Array.from({ length: 30 }, (_, i) =>
      tool({ name: `Tool${i}`, scenarios: ['终端工具'] })
    )
    expect(searchRows(rows, '终端', 10)).toHaveLength(10)
  })
})
