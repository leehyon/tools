// Loads the search index.
//
// The index is a projection of the catalogue: the same tools, plus the
// application scenarios the keyword search matches on. It is fetched
// lazily, so a visitor who never searches does not download it.
//
// The index is rebuilt from the catalogue on every deploy, so it can
// never contain an entry that the catalogue does not have.

export type SearchTool = {
  name: string
  url: string
  tldr: string
  scenarios: string[]
  tags: string[]
  categories: string[]
  platform: string[]
  timestamp: number
}

export type SearchIndex = {
  version: number
  generatedAt: string
  tools: SearchTool[]
}

// The scenarios of a tool, keyed by tool name.
export type ScenarioLookup = Map<string, string[]>

let pending: Promise<SearchIndex | null> | null = null

function parse(payload: unknown): SearchIndex | null {
  if (!payload || typeof payload !== 'object') return null
  const index = payload as Partial<SearchIndex>
  if (!Array.isArray(index.tools)) return null
  return {
    version: typeof index.version === 'number' ? index.version : 0,
    generatedAt: typeof index.generatedAt === 'string' ? index.generatedAt : '',
    tools: index.tools as SearchTool[]
  }
}

export function loadSearchIndex(): Promise<SearchIndex | null> {
  if (pending) return pending

  pending = fetch('/searchIndex.json')
    .then((res) => {
      if (!res.ok) throw new Error(`Failed to load searchIndex.json: ${res.status}`)
      return res.json() as Promise<unknown>
    })
    .then(parse)
    .catch((error) => {
      console.error('[search] index unavailable:', error)
      return null
    })

  return pending
}

export function toScenarioLookup(index: SearchIndex | null): ScenarioLookup {
  const lookup: ScenarioLookup = new Map()
  if (!index) return lookup
  for (const tool of index.tools) {
    if (tool.scenarios.length > 0) lookup.set(tool.name, tool.scenarios)
  }
  return lookup
}
