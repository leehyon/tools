// Emits the compact binary vector index the browser downloads.
//
// public/embeddings.json stays canonical — the upstream sync workflow
// commits it and the build script reads it to preserve vectors for tools
// that were already embedded. This script derives the served artifact:
//
//   public/embeddings.bin       int8 vectors, row-major, one per tool
//   public/embeddings.meta.json  names, order, dimension and per-vector scales
//
// Running it twice on the same input produces the same bytes.
//
// Usage: node scripts/build-vector-artifacts.js

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { buildVectorArtifacts } from './vector-artifacts.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = path.join(__dirname, '..', 'public')
const EMBEDDINGS_FILE = path.join(PUBLIC_DIR, 'embeddings.json')
const BIN_FILE = path.join(PUBLIC_DIR, 'embeddings.bin')
const META_FILE = path.join(PUBLIC_DIR, 'embeddings.meta.json')

function log(msg) {
  console.log(`[build-vectors] ${msg}`)
}

function error(msg) {
  console.error(`[build-vectors] ERROR: ${msg}`)
}

function main() {
  if (!fs.existsSync(EMBEDDINGS_FILE)) {
    error('public/embeddings.json not found — run npm run build-search first')
    process.exit(1)
  }

  const { bin, meta } = buildVectorArtifacts(EMBEDDINGS_FILE)
  const metaJson = JSON.stringify(meta)

  fs.writeFileSync(BIN_FILE, bin)
  fs.writeFileSync(META_FILE, metaJson, 'utf-8')

  const jsonSize = fs.statSync(EMBEDDINGS_FILE).size
  log(`${meta.count} vectors x ${meta.dim} dims`)
  log(`embeddings.json      ${(jsonSize / 1024 / 1024).toFixed(2)} MiB (source, not served)`)
  log(`embeddings.bin       ${(bin.length / 1024).toFixed(0)} KiB`)
  log(`embeddings.meta.json ${(metaJson.length / 1024).toFixed(0)} KiB`)
}

main()
