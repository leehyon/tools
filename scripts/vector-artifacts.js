// Derives a compact binary vector index from the canonical embeddings.json.
//
// public/embeddings.json stays the source of truth (the upstream sync
// workflow commits it), and this produces the artifact the browser
// actually downloads.
//
// Why int8: the JSON stores float32 values as full-precision decimal
// text, which costs ~26 bytes per number. The same numbers in a binary
// int8 array cost 1 byte each.
//
// Quantization: each vector is scaled by its own maximum absolute
// component, so every dimension keeps the same relative precision
// (a global scale wastes range on vectors whose components are small).
// The scale cancels in a cosine similarity — cos(q, s*v) == cos(q, v) —
// so ranking never has to undo it.
//
// Layout: row-major, vector i occupies bytes [i*dim, (i+1)*dim), in the
// order given by the sidecar's names array.

import fs from 'fs'
import path from 'path'

const QUANT_MAX = 127

export function quantizeVector(vector) {
  let maxAbs = 0
  for (let i = 0; i < vector.length; i++) {
    const abs = Math.abs(vector[i])
    if (abs > maxAbs) maxAbs = abs
  }
  if (maxAbs === 0) {
    return { quantized: new Int8Array(vector.length), scale: 0 }
  }

  const scale = maxAbs / QUANT_MAX
  const quantized = new Int8Array(vector.length)
  for (let i = 0; i < vector.length; i++) {
    const value = Math.round(vector[i] / scale)
    quantized[i] = Math.max(-QUANT_MAX - 1, Math.min(QUANT_MAX, value))
  }
  return { quantized, scale }
}

// embeddings.json is written by the sync workflow as
// { version, model, updatedAt, embeddings: { [name]: number[] } }.
// Older runs nested it; walk to the leaves so a stale file still loads.
export function flattenEmbeddings(parsed) {
  const flat = {}
  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    for (const key of Object.keys(node)) {
      const value = node[key]
      if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'number') {
        if (!(key in flat)) flat[key] = value
      } else if (value && typeof value === 'object' && !Array.isArray(value)) {
        walk(value)
      }
    }
  }
  walk(parsed)
  return flat
}

export function buildVectorArtifacts(embeddingsJsonPath) {
  const parsed = JSON.parse(fs.readFileSync(embeddingsJsonPath, 'utf-8'))
  const flat = flattenEmbeddings(parsed)

  const names = Object.keys(flat)
  if (names.length === 0) {
    throw new Error('no embeddings found in ' + embeddingsJsonPath)
  }

  const dim = flat[names[0]].length
  for (const name of names) {
    if (flat[name].length !== dim) {
      throw new Error(`dimension mismatch for "${name}": ${flat[name].length} != ${dim}`)
    }
  }

  const bin = Buffer.allocUnsafe(names.length * dim)
  const scales = new Array(names.length)

  names.forEach((name, index) => {
    const { quantized, scale } = quantizeVector(flat[name])
    scales[index] = scale
    for (let d = 0; d < dim; d++) {
      bin[index * dim + d] = quantized[d]
    }
  })

  const meta = {
    version: 1,
    model: parsed && typeof parsed.model === 'string' ? parsed.model : 'unknown',
    updatedAt: parsed && typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    dim,
    count: names.length,
    names,
    scales
  }

  return { bin, meta }
}
