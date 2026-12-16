import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Tool, ToolRow } from './types'
import { normalizeTool, safeUrl, toRow, weekStartIsoFromTimestampSeconds } from './utils'
import { searchRows } from './search'
import { loadSearchIndex, toScenarioLookup } from './searchIndex'
import type { SearchIndex } from './searchIndex'
import {
  CategoryIcon,
  ChevronDownIcon,
  CloseIcon,
  ExternalLinkIcon,
  GitHubIcon,
  GlobeIcon,
  GridIcon,
  MenuIcon,
  MoonIcon,
  RowsIcon,
  SearchIcon,
  SparkleIcon,
  SunIcon
} from './icons'

type LoadState =
  | { status: 'idle' | 'loading' }
  | { status: 'loaded'; tools: Tool[] }
  | { status: 'error'; message: string }

type SortKey = 'date' | 'name' | 'cat'
type Theme = 'dark' | 'light'

const PAGE_SIZE = 40
const WEEK_COUNT = 12
const THEME_KEY = 'koh-theme'

const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
  { key: 'date', label: 'Newest' },
  { key: 'name', label: 'Name' },
  { key: 'cat', label: 'Category' }
]

/* ---------- derived data ---------- */
function mergeTagCounts(rows: ToolRow[]): Array<[string, number]> {
  // Case-only tag variants ("Cross-platform" / "Cross-Platform") were counted
  // as separate tags. Merge them by lower-cased key and keep the spelling
  // used by the most tools.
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

  async function load() {
    setLoadState({ status: 'loading' })
    try {
      // No `cache: 'no-store'` here: it would bypass the Cache-Control that
      // public/_headers sets for /data.json, sending every visitor to the
      // origin for the full payload on every page load.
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

  // The application scenarios live in the search index, which is only
  // needed once someone searches or opens a tool, so it is fetched on
  // demand rather than with the catalogue.
  const [searchIndex, setSearchIndex] = useState<SearchIndex | null>(null)

  const ensureSearchIndex = useCallback(() => {
    if (searchIndex) return
    void loadSearchIndex().then((index) => {
      if (index) setSearchIndex(index)
    })
  }, [searchIndex])

  useEffect(() => {
    if (!smartMode) return
    ensureSearchIndex()
  }, [smartMode, ensureSearchIndex])

  // Opening a row shows its use cases, so the index is needed then too.
  const toggleExpanded = useCallback(
    (name: string) => {
      setExpanded((current) =>
        current.includes(name) ? current.filter((value) => value !== name) : [...current, name]
      )
      ensureSearchIndex()
    },
    [ensureSearchIndex]
  )

  const scenariosByName = useMemo(() => toScenarioLookup(searchIndex), [searchIndex])

  const searchResults = useMemo(() => {
    if (!smartMode || !query.trim() || !searchIndex) return []
    return searchRows(searchIndex.tools, query, 10)
  }, [smartMode, query, searchIndex])

  useEffect(() => {
    setIsSearching(false)
  }, [smartMode, query])

  const toggleTag = useCallback((tag: string) => {
    setActiveTags((current) =>
      current.includes(tag) ? current.filter((value) => value !== tag) : [...current, tag]
    )
    setPage(1)
  }, [])

  const clearAll = useCallback(() => {
    setActiveCategory('')
    setActivePlatform('')
    setActiveTags([])
    setQuery('')
    setPage(1)
  }, [])

  const clearQuery = useCallback(() => {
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
        clearQuery()
        target?.blur()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [clearQuery])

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
      onClear: clearQuery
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
            aria-label="Show filters"
            onClick={() => setDrawerOpen(true)}
          >
            <MenuIcon />
          </button>

          <div className="brand">
            <h1>What I Use</h1>
            <span>tools.kohsruhe.com</span>
          </div>
        </div>

        <div className="topbarMain">
          <div className="searchwrap">
            <SearchIcon />
            <input
              id="q"
              type="search"
              placeholder={smartMode ? 'Describe what you need…' : 'Search tools…'}
              aria-label={smartMode ? 'Describe what you need' : 'Search tools'}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
            />
            {query ? (
              <button
                className="searchclear"
                type="button"
                aria-label="Clear search"
                onClick={clearQuery}
              >
                <CloseIcon size={14} />
              </button>
            ) : (
              <span className="kbd">/</span>
            )}
          </div>

          <div className="spacer" />

          <button
            className="iconbtn"
            id="smartBtn"
            type="button"
            aria-pressed={smartMode}
            aria-label="Match by use case"
            title="Match by use case"
            onClick={() => setSmartMode((current) => !current)}
          >
            <SparkleIcon />
            <span className="btnlabel">Match by use case</span>
          </button>

          <button
            className="iconbtn"
            id="densityBtn"
            type="button"
            aria-pressed={isCompact}
            aria-label="Compact rows"
            title="Compact rows"
            onClick={() => setCompact((current) => !current)}
          >
            <RowsIcon />
          </button>

          <button
            className="iconbtn"
            id="themeBtn"
            type="button"
            aria-label="Switch appearance"
            title="Switch appearance"
            onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
          >
            <MoonIcon className="i-moon" />
            <SunIcon className="i-sun" />
          </button>
        </div>
      </header>

      <aside className={isDrawerOpen ? 'rail open' : 'rail'} id="rail">
        <div className="railgroup">
          <div className="railtitle">
            <span className="eyebrow">All tools</span>
          </div>
          <button className="facet" type="button" onClick={clearAll} aria-pressed={!hasFilters}>
            <GridIcon size={14} />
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
                <CategoryIcon category={category} size={14} />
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
            <GitHubIcon size={16} />
          </a>
          <a
            href="https://www.kohsruhe.com"
            target="_blank"
            rel="noreferrer"
            aria-label="Personal site"
            title="www.kohsruhe.com"
          >
            <GlobeIcon size={16} />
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
                  <CloseIcon size={11} />
                </button>
              ))}
            </div>
            <div
              className="segmented"
              role="group"
              aria-label="Sort tools"
              id="sortControl"
            >
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={sortKey === option.key}
                  onClick={() => setSortKey(option.key)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {smartMode ? (
            <div className="recommend">
              {isSearching ? (
                <div className="empty">Searching…</div>
              ) : searchResults.length > 0 ? (
                searchResults.map((tool) => (
                  <article className="recommendcard" key={tool.name}>
                    <div className="h">
                      <a href={safeUrl(tool.url)} target="_blank" rel="noreferrer">
                        {tool.name}
                      </a>
                      {tool.matchedScenario ? <span className="scenario">{tool.matchedScenario}</span> : null}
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
                  Matches on what a tool does, not just its name.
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
                          {row.categories.length > 0 ? (
                            <span className="tcat">{row.categories.join(' · ')}</span>
                          ) : null}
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
                              <ChevronDownIcon size={12} className={isExpanded ? 'chev open' : 'chev'} />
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
                                {row.scenarios.length > 0 ? (
                                  <>
                                    <dt>Use cases</dt>
                                    <dd>
                                      <ul className="scenariolist">
                                        {row.scenarios.map((scenario) => (
                                          <li key={scenario}>{scenario}</li>
                                        ))}
                                      </ul>
                                    </dd>
                                  </>
                                ) : (scenariosByName.get(row.name)?.length ?? 0) > 0 ? (
                                  <>
                                    <dt>Use cases</dt>
                                    <dd>
                                      <ul className="scenariolist">
                                        {(scenariosByName.get(row.name) ?? []).map((scenario) => (
                                          <li key={scenario}>{scenario}</li>
                                        ))}
                                      </ul>
                                    </dd>
                                  </>
                                ) : null}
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
                                        <ExternalLinkIcon size={12} />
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
