export type Tool = {
  month?: string
  timestamp?: number
  name: string
  url: string
  description?: string
  tldr?: string
  guide_markdown?: string
  scenarios?: string[]
  tags?: string[]
  categories?: string[]
  Platform?: string[]
  platform?: string[]
}

// The catalogue entry as it is rendered in the list.
export type ToolRow = {
  name: string
  url: string
  tldr: string
  scenarios: string[]
  categories: string[]
  platforms: string[]
  tags: string[]
  date: string
  month: string
  guide: string
  timestamp?: number
}
