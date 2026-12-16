import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SearchTool, Tool } from './types'
import { normalizeTool, safeUrl, uniq, weekStartIsoFromTimestampSeconds } from './utils'
import { loadSearchIndex } from './searchIndex'
import { loadVectorIndex, searchVectors, type VectorIndex } from './vectorIndex'

type LoadState =
  | { status: 'idle' | 'loading' }
  | { status: 'loaded'; tools: Tool[] }
  | { status: 'error'; message: string }

type SortKey = 'date' | 'name' | 'cat'
type Theme = 'dark' | 'light'

const PAGE_SIZE = 40
const WEEK_COUNT = 12
const THEME_KEY = 'koh-theme'

/* ---------- icons ---------- */
const Icon = {
  search:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
  sparkle:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3.2"/></svg>',
  rows: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  moon:
    '<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
  sun: '<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>',
  close:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  external:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  globe:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>',
  github:
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03A9.5 9.5 0 0 1 12 6.8c.85 0 1.71.12 2.51.34 1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.95.36.31.68.92.68 1.86v-2.75c0-.27.18-.58.69-.48A10 10 0 0 0 12 2Z"/></svg>'
}

const CATEGORY_ICONS: Array<[string[], string]> = [
  [
    ['developer'],
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m8 8-4 4 4 4M16 8l4 4-4 4"/></svg>'
  ],
  [
    ['system', 'automation'],
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>'
  ],
  [
    ['data', 'analytics'],
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/></svg>'
  ],
  [
    ['knowledge', 'reading', 'information'],
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2Z"/></svg>'
  ],
  [
    ['text', 'writing'],
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 4 5 5L8 21H3v-5Z"/></svg>'
  ],
  [
    ['media', 'creativity'],
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/></svg>'
  ],
  [
    ['security', 'privacy'],
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 3v6c0 5-3.4 8.2-8 9-4.6-.8-8-4-8-9V6Z"/></svg>'
  ],
  [
    ['communication'],
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 11a3 3 0 1 0-2-5.2M18 20a5.6 5.6 0 0 0-3-4.9"/></svg>'
  ],
  [
    ['file'],
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>'
  ]
]

const DEFAULT_CATEGORY_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/></svg>'

function categoryIcon(category: string): string {
  const lower = category.toLowerCase()
  for (const [keywords, svg] of CATEGORY_ICONS) {
    if (keywords.some((keyword) => lower.includes(keyword))) return svg
  }
  return DEFAULT_CATEGORY_ICON
}

/* ---------- derived data ---------- */
type ToolRow = {
  name: string
  url: string
  tldr: string
  categories: string[]
  platforms: string[]
  tags: string[]
  date: string
  month: string
  guide: string
  timestamp?: number
}

function toRow(tool: Tool): ToolRow {
  const timestamp = tool.timestamp
  const date =
    typeof timestamp === 'number' && !Number.isNaN(new Date(timestamp * 1000).getTime())
      ? new Date(timestamp * 1000).toISOString().slice(0, 10)
      : (tool.month ?? '')

  return {
    name: tool.name,
    url: tool.url,
    tldr: tool.tldr ?? '',
    categories: uniq(tool.categories ?? []),
    platforms: uniq(tool.Platform ?? []),
    tags: uniq(tool.tags ?? []),
    date,
    month: tool.month ?? '',
    guide: tool.guide_markdown ?? '',
    timestamp
  }
}

/* Case-only tag variants ("Cross-platform" / "Cross-Platform") were counted
   as separate tags. Merge them by lower-cased key and keep the spelling
   used by the most tools. */
function mergeTagCounts(rows: ToolRow[]): Array<[string, number]> {
  const counts = new Map<string, Map<string, number>>()

  for (const row of rows) {
    const seen = new Set<string>()
    for (const tag of row.tags) {
      const key = tag.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      const variants = counts.get(key) ?? new Map<string, number>()
      variants.set(tag, (variants.get(tag) ?? 0) + 1)
      counts.set(key, variants)
    }
  }

  const merged: Array<[string, number]> = []
  for (const variants of counts.values()) {
    let label = ''
    let best = -1
    for (const [variant, count] of variants) {
      if (count > best) {
        best = count
        label = variant
      }
    }
    merged.push([label, best])
  }
  merged.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  return merged
}

function rawTagCount(rows: ToolRow[]): number {
  const distinct = new Set<string>()
  for (const row of rows) {
    for (const tag of row.tags) distinct.add(tag)
  }
  return distinct.size
}

function weeklyAdditions(rows: ToolRow[]): Array<[string, number]> {
  const counts = new Map<string, number>()
  let latest = ''

  for (const row of rows) {
    if (typeof row.timestamp !== 'number') continue
    const week = weekStartIsoFromTimestampSeconds(row.timestamp)
    if (!week || week === 'unknown') continue
    counts.set(week, (counts.get(week) ?? 0) + 1)
    if (week > latest) latest = week
  }
  if (!latest) return []

  const end = new Date(`${latest}T00:00:00Z`)
  const series: Array<[string, number]> = []
  for (let i = WEEK_COUNT - 1; i >= 0; i--) {
    const day = new Date(end.getTime() - i * 7 * 24 * 60 * 60 * 1000)
    const iso = day.toISOString().slice(0, 10)
    series.push([iso, counts.get(iso) ?? 0])
  }
  return series
}

function tagTier(count: number, max: number): string {
  const ratio = count / max
  if (ratio >= 0.45) return 't1'
  if (ratio >= 0.15) return 't2'
  return 't3'
}

function groupCounts(rows: ToolRow[], pick: (row: ToolRow) => string[]): Array<[string, number]> {
  const counts = new Map<string, number>()
  for (const row of rows) {
    for (const value of pick(row)) {
      counts.set(value, (counts.get(value) ?? 0) + 1)
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

/* ---------- url state ---------- */
type UrlState = {
  q: string
  cat: string
  plat: string
  tags: string[]
  sort: SortKey
  theme: Theme
}

function readUrl(): UrlState {
  const params = new URLSearchParams(window.location.search)
  const sort = params.get('sort')
  const savedTheme = window.localStorage.getItem(THEME_KEY)
  const urlTheme = params.get('theme')
  const theme: Theme =
    savedTheme === 'light' || savedTheme === 'dark'
      ? savedTheme
      : urlTheme === 'light'
        ? 'light'
        : 'dark'

  return {
    q: params.get('q') ?? '',
    cat: params.get('cat') ?? '',
    plat: params.get('plat') ?? '',
    tags: (params.get('tags') ?? '').split(',').filter(Boolean),
    sort: sort === 'name' || sort === 'cat' ? sort : 'date',
    theme
  }
}

export default function App() {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'idle' })
  const [recommendResults, setRecommendResults] = useState<SearchTool[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [smartMode, setSmartMode] = useState(false)

  const initial = useMemo(() => readUrl(), [])
  const [query, setQuery] = useState(initial.q)
  const [activeCategory, setActiveCategory] = useState(initial.cat)
  const [activePlatform, setActivePlatform] = useState(initial.plat)
  const [activeTags, setActiveTags] = useState<string[]>(initial.tags)
  const [sortKey, setSortKey] = useState<SortKey>(initial.sort)
  const [theme, setTheme] = useState<Theme>(initial.theme)
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState<string[]>([])
  const [isDrawerOpen, setDrawerOpen] = useState(false)
  const [isCompact, setCompact] = useState(false)
  const [tagFilter, setTagFilter] = useState('')

  // The top bar mirrors the content column, so it has to know how wide
  // the scrollbar gutter of .main is — that space is reserved even when
  // the content is short enough not to scroll.
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = mainRef.current
    if (!el) return

    const update = () => {
      const gutter = el.offsetWidth - el.clientWidth
      document.documentElement.style.setProperty('--sbw', `${gutter}px`)
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Smart search used to fire on every keystroke, which meant one
  // embedding request per character. Debounce it and drop stale
  // responses so a slow earlier request cannot overwrite a newer one.
  const searchTimerRef = useRef<number | null>(null)
  const searchSeqRef = useRef(0)
  const warnedMissingKey = useRef(false)

  useEffect(() => {
    return () => {
      if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current)
    }
  }, [])

  async function load() {
    setLoadState({ status: 'loading' })
    try {
      // No `cache: 'no-store'` here: it would bypass the Cache-Control that
      // public/_headers sets for /data.json, sending every visitor to the
      // origin for the full 163 KB on every page load.
      const res = await fetch('/data.json')
      if (!res.ok) throw new Error(`Failed to load data.json: ${res.status}`)
      const raw = (await res.json()) as unknown
      if (!Array.isArray(raw)) throw new Error('data.json should be an array')

      const tools: Tool[] = []
      for (const item of raw) {
        const tool = normalizeTool(item)
        if (tool) tools.push(tool)
      }
      setLoadState({ status: 'loaded', tools })
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Unknown error'
      setLoadState({ status: 'error', message })
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const tools = loadState.status === 'loaded' ? loadState.tools : []
  const rows = useMemo(() => tools.map(toRow), [tools])

  const categoryGroups = useMemo(() => groupCounts(rows, (row) => row.categories), [rows])
  const platformGroups = useMemo(() => groupCounts(rows, (row) => row.platforms), [rows])
  const tagCounts = useMemo(() => mergeTagCounts(rows), [rows])
  const tagTotal = tagCounts.length
  const tagRawTotal = useMemo(() => rawTagCount(rows), [rows])
  const series = useMemo(() => weeklyAdditions(rows), [rows])
  const weekTotal = useMemo(() => series.reduce((sum, [, count]) => sum + count, 0), [series])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.style.setProperty('--row-pad', isCompact ? '8px' : '13px')
  }, [isCompact])

  useEffect(() => {
    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query.trim())
    if (activeCategory) params.set('cat', activeCategory)
    if (activePlatform) params.set('plat', activePlatform)
    if (activeTags.length) params.set('tags', activeTags.join(','))
    if (sortKey !== 'date') params.set('sort', sortKey)
    if (theme !== 'dark') params.set('theme', theme)
    const search = params.toString()
    window.history.replaceState(null, '', `${window.location.pathname}${search ? `?${search}` : ''}`)
  }, [query, activeCategory, activePlatform, activeTags, sortKey, theme])

  const filteredRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const matched = rows.filter((row) => {
      if (activeCategory && !row.categories.includes(activeCategory)) return false
      if (activePlatform && !row.platforms.includes(activePlatform)) return false
      for (const tag of activeTags) {
        const hit = row.tags.some((value) => value.toLowerCase() === tag.toLowerCase())
        if (!hit) return false
      }
      if (needle) {
        const haystack = [row.name, row.tldr, row.url, ...row.categories, ...row.platforms, ...row.tags]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(needle)) return false
      }
      return true
    })

    matched.sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name)
      if (sortKey === 'cat') {
        return (
          (a.categories[0] ?? '').localeCompare(b.categories[0] ?? '') || a.name.localeCompare(b.name)
        )
      }
      return b.date.localeCompare(a.date) || a.name.localeCompare(b.name)
    })
    return matched
  }, [rows, query, activeCategory, activePlatform, activeTags, sortKey])

  const visibleRows = useMemo(() => filteredRows.slice(0, page * PAGE_SIZE), [filteredRows, page])

  // The vector index is only needed once the user turns on Smart search,
  // so it is fetched on demand rather than on every page load.
  const [vectorIndex, setVectorIndex] = useState<VectorIndex | null>(null)

  const ensureVectorIndex = useCallback(async (): Promise<VectorIndex | null> => {
    const index = await loadVectorIndex()
    if (index) setVectorIndex(index)
    return index
  }, [])

  const getQueryEmbedding = useCallback(async (text: string): Promise<number[] | null> => {
    const embeddingApiKey = import.meta.env.VITE_EMBEDDING_API_KEY
    if (!embeddingApiKey) {
      // Expected in the deployed build, where the key is not shipped to the
      // client. Warn once instead of on every keystroke.
      if (!warnedMissingKey.current) {
        warnedMissingKey.current = true
        console.warn('No embedding API key configured — falling back to keyword search')
      }
      return null
    }

    try {
      const res = await fetch('https://model-square.app.baizhi.cloud/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${embeddingApiKey}`
        },
        body: JSON.stringify({ model: 'bge-m3', input: text })
      })

      if (!res.ok) {
        console.error('Embedding API error:', res.status)
        return null
      }

      const data = (await res.json()) as { data: Array<{ embedding: number[] }> }
      return data.data[0].embedding
    } catch (e) {
      console.error('Failed to get query embedding:', e)
      return null
    }
  }, [])

  const handleSmartSearch = useCallback(
    async (text: string) => {
      const seq = ++searchSeqRef.current
      if (!text.trim()) {
        setRecommendResults([])
        setIsSearching(false)
        return
      }

      setIsSearching(true)
      try {
        // The search index carries the guide scenarios that the keyword
        // fallback scores against, and it is only needed here.
        const searchIndex = await loadSearchIndex()
        if (!searchIndex) {
          if (seq === searchSeqRef.current) setRecommendResults([])
          return
        }

        // Ask the embedding API first: without a query embedding there is
        // nothing to search against, so the vector index must not be
        // downloaded at all.
        const queryEmbedding = await getQueryEmbedding(text)
        if (queryEmbedding) {
          const index = vectorIndex ?? (await ensureVectorIndex())
          if (index) {
            const hits = searchVectors(index, queryEmbedding, 15, 0.3)

            const matchedTools: SearchTool[] = []
            const queryLower = text.toLowerCase()

            for (const hit of hits) {
              const tool = searchIndex.tools.find((item) => item.name === hit.name)
              if (!tool) continue
              let matchedScenario = ''
              for (const scenario of tool.scenarios) {
                if (scenario.toLowerCase().includes(queryLower)) {
                  matchedScenario = scenario
                  break
                }
              }
              if (!matchedScenario && tool.scenarios.length > 0) {
                matchedScenario = tool.scenarios[0]
              }
              matchedTools.push({ ...tool, matchedScenario })
            }

            if (seq !== searchSeqRef.current) return
            setRecommendResults(matchedTools)
            setIsSearching(false)
            return
          }
        }

        const queryLower = text.toLowerCase()
        const queryChars = queryLower.split('').filter((char) => char.trim())
        const scoredTools: Array<{ tool: SearchTool; score: number }> = []

        for (const tool of searchIndex.tools) {
          let score = 0

          for (const scenario of tool.scenarios) {
            const scenarioLower = scenario.toLowerCase()
            if (scenarioLower.includes(queryLower)) {
              score += 10
            } else {
              for (const char of queryChars) {
                if (scenarioLower.includes(char)) score += 0.5
              }
            }
          }

          for (const tag of tool.tags || []) {
            if (tag.toLowerCase().includes(queryLower)) score += 3
          }

          for (const category of tool.categories || []) {
            if (category.toLowerCase().includes(queryLower)) score += 2
          }

          if (tool.name.toLowerCase().includes(queryLower)) score += 2
          if (tool.tldr?.toLowerCase().includes(queryLower)) score += 1

          if (score > 0) {
            let matchedScenario = ''
            for (const scenario of tool.scenarios) {
              if (scenario.toLowerCase().includes(queryLower)) {
                matchedScenario = scenario
                break
              }
            }
            if (!matchedScenario && tool.scenarios.length > 0) {
              matchedScenario = tool.scenarios[0]
            }
            scoredTools.push({ tool: { ...tool, matchedScenario }, score })
          }
        }

        scoredTools.sort((a, b) => b.score - a.score)
        if (seq !== searchSeqRef.current) return
        setRecommendResults(scoredTools.slice(0, 10).map((item) => item.tool))
      } catch (e) {
        console.error('Search error:', e)
        if (seq === searchSeqRef.current) setRecommendResults([])
      } finally {
        if (seq === searchSeqRef.current) setIsSearching(false)
      }
    },
    [vectorIndex, ensureVectorIndex, getQueryEmbedding]
  )

  const toggleTag = useCallback((tag: string) => {
    setActiveTags((current) =>
      current.includes(tag) ? current.filter((value) => value !== tag) : [...current, tag]
    )
    setPage(1)
  }, [])

  const toggleExpanded = useCallback((name: string) => {
    setExpanded((current) =>
      current.includes(name) ? current.filter((value) => value !== name) : [...current, name]
    )
  }, [])

  const clearAll = useCallback(() => {
    setActiveCategory('')
    setActivePlatform('')
    setActiveTags([])
    setQuery('')
    setPage(1)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isTyping = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA'

      if (event.key === '/' && !isTyping) {
        event.preventDefault()
        document.getElementById('q')?.focus()
      }

      if (event.key === 'Escape' && isTyping) {
        setQuery('')
        setPage(1)
        target?.blur()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const hasFilters =
    activeCategory !== '' || activePlatform !== '' || activeTags.length > 0 || query.trim() !== ''

  const visibleTags = useMemo(() => {
    if (!tagFilter.trim()) return tagCounts.slice(0, 24)
    const needle = tagFilter.trim().toLowerCase()
    return tagCounts.filter(([tag]) => tag.toLowerCase().includes(needle))
  }, [tagCounts, tagFilter])

  const topTags = useMemo(() => tagCounts.slice(0, 20), [tagCounts])
  const maxTagCount = tagCounts[0]?.[1] ?? 1
  const maxWeekCount = Math.max(...series.map(([, count]) => count), 1)

  const activeChips: Array<{ key: string; label: string; onClear: () => void }> = []
  if (activeCategory) {
    activeChips.push({
      key: 'cat',
      label: `Category: ${activeCategory}`,
      onClear: () => {
        setActiveCategory('')
        setPage(1)
      }
    })
  }
  if (activePlatform) {
    activeChips.push({
      key: 'plat',
      label: `Platform: ${activePlatform}`,
      onClear: () => {
        setActivePlatform('')
        setPage(1)
      }
    })
  }
  for (const tag of activeTags) {
    activeChips.push({
      key: `tag:${tag}`,
      label: `Tag: ${tag}`,
      onClear: () => toggleTag(tag)
    })
  }
  if (query.trim()) {
    activeChips.push({
      key: 'q',
      label: `Search: ${query.trim()}`,
      onClear: () => {
        setQuery('')
        setPage(1)
      }
    })
  }

  const railTagNote = tagFilter.trim()
    ? `${visibleTags.length} matching tags (${tagTotal} after merging case-only duplicates).`
    : `${tagTotal} unique tags, down from ${tagRawTotal} raw — ${tagRawTotal - tagTotal} case-only duplicates merged. Chip size maps frequency.`

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbarLead">
          <button
            className="iconbtn drawerbtn"
            type="button"
            aria-label="Open filters"
            onClick={() => setDrawerOpen(true)}
          >
            <span dangerouslySetInnerHTML={{ __html: Icon.menu }} />
          </button>

          <div className="brand">
            <h1>What I Use</h1>
            <span>tools.kohsruhe.com</span>
          </div>
        </div>

        <div className="topbarMain">
          <div className="searchwrap">
            <span dangerouslySetInnerHTML={{ __html: Icon.search }} />
            <input
              id="q"
              type="search"
              placeholder={smartMode ? 'Describe what you need…' : 'Search tools…'}
              aria-label="Search tools"
              value={query}
              onChange={(event) => {
                const value = event.target.value
                setQuery(value)
                setPage(1)

                if (searchTimerRef.current !== null) {
                  window.clearTimeout(searchTimerRef.current)
                  searchTimerRef.current = null
                }
                searchSeqRef.current += 1
                setIsSearching(false)

                if (!smartMode) return

                if (!value.trim()) {
                  setRecommendResults([])
                  return
                }

                searchTimerRef.current = window.setTimeout(() => {
                  searchTimerRef.current = null
                  void handleSmartSearch(value)
                }, 300)
              }}
            />
            <span className="kbd">/</span>
          </div>

          <div className="spacer" />

          <button
            className="iconbtn"
            id="smartBtn"
            type="button"
            aria-pressed={smartMode}
            title="Semantic search"
            onClick={() => {
              const next = !smartMode
              if (searchTimerRef.current !== null) {
                window.clearTimeout(searchTimerRef.current)
                searchTimerRef.current = null
              }
              searchSeqRef.current += 1
              setIsSearching(false)
              setSmartMode(next)
              setRecommendResults([])
              // Turning Smart search on is a clear intent signal, so the
              // search index can start downloading before the first query.
              if (next) void loadSearchIndex()
            }}
          >
            <span dangerouslySetInnerHTML={{ __html: Icon.sparkle }} />
            <span className="btnlabel">Smart search</span>
          </button>

          <button
            className="iconbtn"
            id="densityBtn"
            type="button"
            aria-pressed={isCompact}
            title="Compact density"
            onClick={() => setCompact((current) => !current)}
          >
            <span dangerouslySetInnerHTML={{ __html: Icon.rows }} />
          </button>

          <button
            className="iconbtn"
            id="themeBtn"
            type="button"
            aria-label="Toggle light and dark"
            title="Toggle light and dark"
            onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
          >
            <span dangerouslySetInnerHTML={{ __html: Icon.moon }} />
            <span dangerouslySetInnerHTML={{ __html: Icon.sun }} />
          </button>
        </div>
      </header>

      <aside className={isDrawerOpen ? 'rail open' : 'rail'} id="rail">
        <div className="railgroup">
          <div className="railtitle">
            <span className="eyebrow">All tools</span>
          </div>
          <button className="facet" type="button" onClick={clearAll} aria-pressed={!hasFilters}>
            <span dangerouslySetInnerHTML={{ __html: Icon.grid }} />
            <span className="label">All tools</span>
            <span className="count">{rows.length}</span>
          </button>
        </div>

        <div className="railgroup">
          <div className="railtitle">
            <span className="eyebrow">Category</span>
          </div>
          <div>
            {categoryGroups.map(([category, count]) => (
              <button
                key={category}
                className="facet"
                type="button"
                aria-pressed={activeCategory === category}
                onClick={() => {
                  setActiveCategory((current) => (current === category ? '' : category))
                  setPage(1)
                }}
              >
                <span dangerouslySetInnerHTML={{ __html: categoryIcon(category) }} />
                <span className="label">{category}</span>
                <span className="count">{count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="railgroup">
          <div className="railtitle">
            <span className="eyebrow">Platform</span>
          </div>
          <div>
            {platformGroups.map(([platform, count]) => (
              <button
                key={platform}
                className="facet"
                type="button"
                aria-pressed={activePlatform === platform}
                onClick={() => {
                  setActivePlatform((current) => (current === platform ? '' : platform))
                  setPage(1)
                }}
              >
                <span dangerouslySetInnerHTML={{ __html: Icon.globe }} />
                <span className="label">{platform}</span>
                <span className="count">{count}</span>
              </button>
            ))}
          </div>
          <p className="railnote">Counts overlap — a tool can carry several categories and platforms.</p>
        </div>

        <div className="railgroup">
          <div className="railtitle">
            <span className="eyebrow">Tags</span>
          </div>
          <input
            className="tagsearch"
            type="search"
            placeholder="Filter tags"
            aria-label="Filter tags"
            value={tagFilter}
            onChange={(event) => setTagFilter(event.target.value)}
          />
          <div className="tagcloud">
            {visibleTags.length > 0 ? (
              visibleTags.map(([tag, count]) => (
                <button
                  key={tag}
                  className={tagFilter.trim() ? 'tag t3' : `tag ${tagTier(count, maxTagCount)}`}
                  type="button"
                  aria-pressed={activeTags.includes(tag)}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                  <span className="n">{count}</span>
                </button>
              ))
            ) : (
              <span className="eyebrow">No matching tags</span>
            )}
          </div>
          <p className="note">{railTagNote}</p>
        </div>

        <div className="raillink">
          <a
            href="https://github.com/leehyon/tools"
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub repository"
            title="leehyon/tools"
          >
            <span dangerouslySetInnerHTML={{ __html: Icon.github }} />
          </a>
          <a
            href="https://www.kohsruhe.com"
            target="_blank"
            rel="noreferrer"
            aria-label="Personal site"
            title="www.kohsruhe.com"
          >
            <span dangerouslySetInnerHTML={{ __html: Icon.globe }} />
          </a>
        </div>
      </aside>

      <main className="main" ref={mainRef}>
        <div
          className={isDrawerOpen ? 'scrim show' : 'scrim'}
          id="scrim"
          onClick={() => setDrawerOpen(false)}
        />

        {loadState.status === 'error' ? (
          <section className="panel">
            <div className="panelhead">
              <h2>Failed to load</h2>
            </div>
            <p className="note">{loadState.message}</p>
            <div className="panelActions">
              <button className="rowbtn" type="button" onClick={() => void load()}>
                Retry
              </button>
            </div>
          </section>
        ) : null}

        <section className="statstrip" aria-label="Overview">
          <div className="stat">
            <div className="k">Tools indexed</div>
            <div className="v">
              {rows.length}
              <small>tools</small>
            </div>
          </div>
          <div className="stat">
            <div className="k">Added in {WEEK_COUNT} weeks</div>
            <div className="v accent">
              {weekTotal}
              <small>tools</small>
            </div>
          </div>
          <div className="stat">
            <div className="k">Categories</div>
            <div className="v">
              {categoryGroups.length}
              <small>groups</small>
            </div>
          </div>
          <div className="stat">
            <div className="k">Tag associations</div>
            <div className="v">
              {tagTotal}
              <small>unique tags</small>
            </div>
          </div>
        </section>

        <div className="grid2">
          <section className="panel chartpanel">
            <div className="panelhead">
              <h2>Weekly additions</h2>
              <span className="sub">
                {series.length > 0
                  ? `${series.length} weeks, ${series[0][0]} → ${series[series.length - 1][0]}`
                  : ''}
              </span>
            </div>
            <div className="bars">
              {series.map(([week, count]) => (
                <div
                  className={count === 0 ? 'bar zero' : 'bar'}
                  key={week}
                  title={`${week}: ${count} added`}
                >
                  <span className="n">{count}</span>
                  <span
                    className="fill"
                    style={{ height: count === 0 ? 2 : Math.round((count / maxWeekCount) * 96) }}
                  />
                  <span className="d">{week.slice(5)}</span>
                </div>
              ))}
            </div>
            <p className="chartlegend">
              <span className="lg">
                <i className="sw fill" />
                tools added
              </span>
              <span className="lg">
                <i className="sw zero" />
                no additions
              </span>
            </p>
          </section>

          <section className="panel">
            <div className="panelhead">
              <h2>Tag distribution</h2>
              <span className="sub">
                top {Math.min(20, tagCounts.length)} of {tagTotal}
              </span>
            </div>
            <div className="tagcloud">
              {topTags.map(([tag, count]) => (
                <button
                  key={tag}
                  className={`tag ${tagTier(count, maxTagCount)}`}
                  type="button"
                  aria-pressed={activeTags.includes(tag)}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                  <span className="n">{count}</span>
                </button>
              ))}
            </div>
            <p className="tagscale">
              Chip size maps frequency — <b>{tagCounts[0]?.[0] ?? '—'}</b> is the largest at{' '}
              {maxTagCount} uses; the smallest here are used {topTags[topTags.length - 1]?.[1] ?? 0}{' '}
              times.
            </p>
          </section>
        </div>

        <section className="panel" id="listPanel">
          <div className="listhead">
            <h2>Tool list</h2>
            <span className="count">
              {filteredRows.length === rows.length
                ? `${rows.length} tools`
                : `${filteredRows.length} of ${rows.length} tools`}
            </span>
            <div className="activechips">
              {activeChips.map((chip) => (
                <button className="chip" key={chip.key} type="button" onClick={chip.onClear}>
                  {chip.label}
                  <span dangerouslySetInnerHTML={{ __html: Icon.close }} />
                </button>
              ))}
            </div>
            <select
              className="iconbtn sortselect"
              aria-label="Sort"
              value={sortKey}
              onChange={(event) => setSortKey(event.target.value as SortKey)}
            >
              <option value="date">Newest first</option>
              <option value="name">By name</option>
              <option value="cat">By category</option>
            </select>
          </div>

          {smartMode ? (
            <div className="recommend">
              {isSearching ? (
                <div className="empty">Searching…</div>
              ) : recommendResults.length > 0 ? (
                recommendResults.map((tool) => (
                  <article className="recommendcard" key={tool.name}>
                    <div className="h">
                      <a href={safeUrl(tool.url)} target="_blank" rel="noreferrer">
                        {tool.name}
                      </a>
                      {tool.matchedScenario ? <span className="mono">{tool.matchedScenario}</span> : null}
                    </div>
                    {tool.tldr ? <p className="tldr">{tool.tldr}</p> : null}
                  </article>
                ))
              ) : query.trim() ? (
                <div className="empty">
                  <strong>No matching tools</strong>
                  Try a different description.
                </div>
              ) : (
                <div className="empty">
                  <strong>Describe what you need</strong>
                  Semantic search matches on meaning, not keywords.
                </div>
              )}
            </div>
          ) : null}

          <div className="tablewrap" id="tablewrap">
            <table className="tooltbl" id="tooltbl">
              <thead>
                <tr>
                  <th scope="col" className="c-name">
                    Tool
                  </th>
                  <th scope="col" className="c-sum">
                    Summary
                  </th>
                  <th scope="col" className="c-act">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody id="rows">
                {visibleRows.map((row) => {
                  const isExpanded = expanded.includes(row.name)
                  const link = safeUrl(row.url)
                  const guideLink = safeUrl(row.guide)
                  return (
                    <Fragment key={row.name}>
                      <tr className="toolrow">
                        <td data-col="name">
                          {link ? (
                            <a className="tname" href={link} target="_blank" rel="noreferrer">
                              {row.name}
                            </a>
                          ) : (
                            <span className="tname">{row.name}</span>
                          )}
                          <span className="tdate">{row.date}</span>
                        </td>
                        <td data-col="sum">
                          <span className="tsum" title={row.tldr}>
                            {row.tldr}
                          </span>
                        </td>
                        <td data-col="act">
                          <span className="tact">
                            <button
                              className="rowbtn primary"
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() => toggleExpanded(row.name)}
                            >
                              Details
                            </button>
                          </span>
                        </td>
                      </tr>
                      {isExpanded ? (
                        <tr className="detailrow">
                          <td colSpan={3}>
                            <div className="detail">
                              <dl>
                                <dt>Summary</dt>
                                <dd>{row.tldr || '—'}</dd>
                                <dt>Categories</dt>
                                <dd>{row.categories.join(', ') || '—'}</dd>
                                <dt>Platforms</dt>
                                <dd>{row.platforms.join(', ') || '—'}</dd>
                                <dt>Tags</dt>
                                <dd>{row.tags.join(', ') || '—'}</dd>
                                <dt>Added</dt>
                                <dd>
                                  {row.date}
                                  {row.month ? ` (${row.month})` : ''}
                                </dd>
                                <dt>Website</dt>
                                <dd>
                                  <a href={row.url} target="_blank" rel="noreferrer">
                                    {row.url}
                                  </a>
                                </dd>
                                {guideLink ? (
                                  <>
                                    <dt>Guide</dt>
                                    <dd>
                                      <a
                                        className="guidelink"
                                        href={guideLink}
                                        target="_blank"
                                        rel="noreferrer"
                                      >
                                        Open the guide
                                        <span dangerouslySetInnerHTML={{ __html: Icon.external }} />
                                      </a>
                                    </dd>
                                  </>
                                ) : null}
                              </dl>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  )
                })}
                {visibleRows.length === 0 && loadState.status === 'loaded' ? (
                  <tr className="detailrow">
                    <td colSpan={3}>
                      <div className="empty">
                        <strong>No matching tools</strong>
                        Try removing a filter or clearing the search.
                      </div>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          {visibleRows.length < filteredRows.length ? (
            <button
              className="loadmore"
              type="button"
              onClick={() => setPage((current) => current + 1)}
            >
              Load more ({visibleRows.length} shown, {filteredRows.length - visibleRows.length}{' '}
              remaining)
            </button>
          ) : null}
        </section>
      </main>
    </div>
  )
}
