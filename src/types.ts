export type Tool = {
  month?: string
  timestamp?: number
  name: string
  url: string
  description?: string
  tldr?: string
  guide_markdown?: string
  tags?: string[]
  categories?: string[]
  Platform?: string[]
  platform?: string[]
}

// The shape the search index stores for each tool. It carries the guide
// scenarios that the keyword fallback scores against, which the catalogue
// record itself does not have.
export type SearchTool = {
  name: string
  url: string
  tldr: string | null
  scenarios: string[]
  tags: string[]
  categories: string[]
  timestamp?: number
  matchedScenario?: string
}

export type SearchIndex = {
  version: number
  updatedAt: string
  tools: SearchTool[]
}
