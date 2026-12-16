#!/usr/bin/env node
// Build the site's data files from the guide catalogue.
//
// Two artifacts are produced:
//
//   public/data.json        the catalogue: what the list view renders.
//                           Lean, so it can be fetched eagerly.
//   public/searchIndex.json the search corpus: the catalogue plus the
//                           application scenarios, which are only needed
//                           once a visitor searches or opens a tool.
//                           Fetched lazily.
//
// Both are derived from the same catalogue in one pass, so they cannot
// drift apart. The previous implementation fetched every guide page from
// GitHub on each rebuild, which needed 248 network requests, produced an
// index that drifted out of sync with the catalogue, and left entries
// behind that had been deleted from it.

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const PUBLIC_DIR = path.join(ROOT_DIR, 'public')
// The catalogue may be given as an argument, so the build can run
// against a file other than the one in the repo root.
const CATALOGUE_FILE = path.resolve(process.argv[2] ?? path.join(ROOT_DIR, 'catalogue.json'))
const DATA_FILE = path.join(PUBLIC_DIR, 'data.json')
const INDEX_FILE = path.join(PUBLIC_DIR, 'searchIndex.json')

function log(message) {
  console.log(`[build-site-data] ${message}`)
}

function readCatalogue() {
  if (!fs.existsSync(CATALOGUE_FILE)) {
    throw new Error(`catalogue not found: ${CATALOGUE_FILE}`)
  }
  const entries = JSON.parse(fs.readFileSync(CATALOGUE_FILE, 'utf-8'))
  if (!Array.isArray(entries)) {
    throw new Error('catalogue is not an array')
  }
  return entries
}

function asArray(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function writeIfChanged(file, content) {
  if (fs.existsSync(file)) {
    const existing = fs.readFileSync(file, 'utf-8')
    if (existing === content) {
      log(`${path.relative(ROOT_DIR, file)} unchanged`)
      return false
    }
  }
  fs.writeFileSync(file, content, 'utf-8')
  log(`wrote ${path.relative(ROOT_DIR, file)}: ${Buffer.byteLength(content)} bytes`)
  return true
}

// The generation timestamp must not make the file differ on every run,
// otherwise every deploy produces a commit even when nothing changed.
// It is only refreshed when the content actually changes.
function writeIndex(file, tools) {
  const existing = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, 'utf-8'))
    : null

  const unchanged =
    existing !== null &&
    JSON.stringify(existing.tools) === JSON.stringify(tools) &&
    existing.version === 2

  if (unchanged) {
    log(`${path.relative(ROOT_DIR, file)} unchanged`)
    return false
  }

  const content =
    JSON.stringify(
      { version: 2, generatedAt: new Date().toISOString(), tools },
      null,
      2
    ) + '\n'
  fs.writeFileSync(file, content, 'utf-8')
  log(
    `wrote ${path.relative(ROOT_DIR, file)}: ${Buffer.byteLength(content)} bytes`
  )
  return true
}

function main() {
  const entries = readCatalogue()

  // The catalogue the site renders. The application scenarios are left
  // out: they only matter for search and for the expanded detail row,
  // and they are the bulk of the payload.
  const catalogue = entries.map((entry) => {
    const { scenarios, ...rest } = entry
    return rest
  })

  // The search corpus: everything the search matches on.
  const tools = entries.map((entry) => ({
    name: asString(entry.name),
    url: asString(entry.url),
    tldr: asString(entry.tldr),
    scenarios: asArray(entry.scenarios),
    tags: asArray(entry.tags),
    categories: asArray(entry.categories),
    platform: asArray(entry.Platform ?? entry.platform),
    timestamp: typeof entry.timestamp === 'number' ? entry.timestamp : 0
  }))

  const changed = []

  const dataContent = JSON.stringify(catalogue, null, 2) + '\n'
  if (writeIfChanged(DATA_FILE, dataContent)) changed.push('data.json')

  if (writeIndex(INDEX_FILE, tools)) changed.push('searchIndex.json')

  if (changed.length === 0) {
    log(`nothing changed (${entries.length} tools)`)
  } else {
    log(`updated ${changed.join(', ')} from ${entries.length} tools`)
  }
}

try {
  main()
} catch (error) {
  console.error(`[build-site-data] ERROR: ${error.message}`)
  process.exit(1)
}
