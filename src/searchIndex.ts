// Loads the search index on demand.
//
// searchIndex.json carries the guide scenarios that the keyword fallback
// scores against, and it is only needed once Smart search is used. It is
// about 210 KiB, so fetching it on every page load made visitors who never
// search pay for it.
//
// The promise is cached, so repeated searches reuse one download.

import type { SearchIndex } from './types'

const SEARCH_INDEX_URL = '/searchIndex.json'

let cached: Promise<SearchIndex | null> | null = null

export async function loadSearchIndex(): Promise<SearchIndex | null> {
  if (!cached) {
    cached = fetchSearchIndex().catch((error) => {
      console.error('Failed to load search index:', error)
      return null
    })
  }
  return cached
}

async function fetchSearchIndex(): Promise<SearchIndex | null> {
  const res = await fetch(SEARCH_INDEX_URL)
  if (!res.ok) {
    throw new Error(`search index unavailable (${res.status})`)
  }
  return (await res.json()) as SearchIndex
}
