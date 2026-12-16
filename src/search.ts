// Keyword search over the catalogue.
//
// The search matches on the application scenarios of every tool, which
// the catalogue carries. Those scenarios are the one part of the
// catalogue that is only needed once someone types a query, so the site
// loads them from the search index on demand and searches that instead.
//
// The index is a projection of the catalogue and is rebuilt from it on
// every deploy, so the two can never drift apart.

import type { SearchTool } from './searchIndex'

export type SearchHit = {
  name: string
  url: string
  tldr: string
  matchedScenario: string
  score: number
}

// A scenario that contains the whole query is a strong signal; a single
// shared character is a weak one.
const EXACT_SCENARIO_SCORE = 10
const CHAR_MATCH_SCORE = 0.5
const TAG_MATCH_SCORE = 3
const CATEGORY_MATCH_SCORE = 2
const NAME_MATCH_SCORE = 2
const TLDR_MATCH_SCORE = 1

export function scoreRow(row: SearchTool, query: string): number {
  const needle = query.trim().toLowerCase()
  if (!needle) return 0

  let score = 0
  const queryChars = needle.split('').filter((char) => char.trim())

  for (const scenario of row.scenarios) {
    const scenarioLower = scenario.toLowerCase()
    if (scenarioLower.includes(needle)) {
      score += EXACT_SCENARIO_SCORE
    } else {
      for (const char of queryChars) {
        if (scenarioLower.includes(char)) score += CHAR_MATCH_SCORE
      }
    }
  }

  for (const tag of row.tags) {
    if (tag.toLowerCase().includes(needle)) score += TAG_MATCH_SCORE
  }

  for (const category of row.categories) {
    if (category.toLowerCase().includes(needle)) score += CATEGORY_MATCH_SCORE
  }

  if (row.name.toLowerCase().includes(needle)) score += NAME_MATCH_SCORE
  if (row.tldr.toLowerCase().includes(needle)) score += TLDR_MATCH_SCORE

  return score
}

function pickMatchedScenario(row: SearchTool, query: string): string {
  const needle = query.trim().toLowerCase()
  if (needle) {
    for (const scenario of row.scenarios) {
      if (scenario.toLowerCase().includes(needle)) return scenario
    }
  }
  return row.scenarios[0] ?? ''
}

// Returns the tools that match the query, best match first.
export function searchRows(rows: SearchTool[], query: string, limit = 10): SearchHit[] {
  const hits: SearchHit[] = []

  for (const row of rows) {
    const score = scoreRow(row, query)
    if (score <= 0) continue
    hits.push({
      name: row.name,
      url: row.url,
      tldr: row.tldr,
      matchedScenario: pickMatchedScenario(row, query),
      score
    })
  }

  hits.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
  return hits.slice(0, limit)
}
