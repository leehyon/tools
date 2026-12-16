import type { Tool, ToolRow } from './types'

export function normalizeArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean)
}

// The platforms the catalogue knows about. A value outside this set is
// dropped, so the sidebar facet only ever lists known platforms. The list
// mirrors the vocabulary in the guide pipeline, so a cached copy of the
// catalogue cannot show a platform the catalogue no longer carries.
const KNOWN_PLATFORMS = new Set([
  'Mac',
  'Windows',
  'Linux',
  'Web',
  'Browser Extension',
  'Android',
  'iOS',
  'Docker',
  'CLI',
  'Node.js'
])

function normalizePlatformName(value: string): string {
  const v = value.trim()
  const lower = v.toLowerCase()

  if (lower === 'mac' || lower === 'macos' || lower === 'os x' || lower === 'osx') return 'Mac'
  if (lower === 'windows' || lower === 'win' || lower === 'win32') return 'Windows'
  if (lower === 'linux') return 'Linux'
  if (lower === 'web' || lower === 'browser') return 'Web'
  if (lower === 'ios') return 'iOS'
  if (lower === 'android') return 'Android'
  if (lower === 'browser extension' || lower === 'chrome extension') return 'Browser Extension'
  if (lower === 'docker') return 'Docker'
  if (lower === 'cli' || lower === 'command line') return 'CLI'
  if (lower === 'node.js' || lower === 'nodejs' || lower === 'node') return 'Node.js'

  // An unknown spelling is kept only if it is one of the known platforms.
  return KNOWN_PLATFORMS.has(v) ? v : ''
}

function normalizePlatforms(values: string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of values) {
    const normalized = normalizePlatformName(raw)
    if (!normalized) continue
    const key = normalized.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(normalized)
  }
  return out
}

export function normalizeTool(raw: unknown): Tool | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.name !== 'string' || typeof obj.url !== 'string') return null

  return {
    month: typeof obj.month === 'string' ? obj.month : undefined,
    timestamp: typeof obj.timestamp === 'number' ? obj.timestamp : undefined,
    name: obj.name,
    url: obj.url,
    description: typeof obj.description === 'string' ? obj.description : undefined,
    tldr: typeof obj.tldr === 'string' ? obj.tldr : undefined,
    guide_markdown: typeof obj.guide_markdown === 'string' ? obj.guide_markdown : undefined,
    scenarios: normalizeArray(obj.scenarios),
    tags: normalizeArray(obj.tags),
    categories: normalizeArray(obj.categories),
    Platform: normalizePlatforms(normalizeArray(obj.Platform ?? obj.platform))
  }
}

export function uniq(items: string[]): string[] {
  const set = new Set<string>()
  for (const item of items) set.add(item)
  return [...set]
}

export function safeUrl(url: string): string {
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString()
    return ''
  } catch {
    return ''
  }
}

export function toRow(tool: Tool): ToolRow {
  const timestamp = tool.timestamp
  const date =
    typeof timestamp === 'number' && !Number.isNaN(new Date(timestamp * 1000).getTime())
      ? new Date(timestamp * 1000).toISOString().slice(0, 10)
      : (tool.month ?? '')

  return {
    name: tool.name,
    url: tool.url,
    tldr: tool.tldr ?? '',
    scenarios: uniq(tool.scenarios ?? []),
    categories: uniq(tool.categories ?? []),
    platforms: uniq(tool.Platform ?? []),
    tags: uniq(tool.tags ?? []),
    date,
    month: tool.month ?? '',
    guide: tool.guide_markdown ?? '',
    timestamp
  }
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function weekStartIsoFromTimestampSeconds(timestampSeconds: number): string {
  const date = new Date(timestampSeconds * 1000)
  if (Number.isNaN(date.getTime())) return 'unknown'
  // Make it the Monday of the same week.
  const day = date.getDay() // 0(Sun)..6(Sat)
  const diffToMonday = (day + 6) % 7
  const monday = new Date(date)
  monday.setDate(date.getDate() - diffToMonday)
  monday.setHours(0, 0, 0, 0)
  return `${monday.getFullYear()}-${pad2(monday.getMonth() + 1)}-${pad2(monday.getDate())}`
}
