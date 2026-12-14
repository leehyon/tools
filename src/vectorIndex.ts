// Loads the compact binary vector index and searches it.
//
// The served format is int8: one byte per dimension, with a per-vector
// scale recorded alongside. Cosine similarity is scale-invariant —
// cos(q, s*v) == cos(q, v) — so the scale cancels between the numerator
// and the denominator and ranking never has to undo the quantization.
// That means the int8 bytes can be searched directly, with no decode to
// float32 and no per-vector allocation.

export type VectorIndex = {
  meta: {
    version: number
    model: string
    updatedAt: string
    dim: number
    count: number
    names: string[]
    scales: number[]
  }
  bytes: Int8Array
}

export type VectorHit = {
  name: string
  score: number
}

const BIN_URL = '/embeddings.bin'
const META_URL = '/embeddings.meta.json'

let cached: Promise<VectorIndex | null> | null = null

export async function loadVectorIndex(): Promise<VectorIndex | null> {
  if (!cached) {
    cached = fetchVectorIndex().catch((error) => {
      console.error('Failed to load vector index:', error)
      return null
    })
  }
  return cached
}

async function fetchVectorIndex(): Promise<VectorIndex | null> {
  const [metaRes, binRes] = await Promise.all([fetch(META_URL), fetch(BIN_URL)])
  if (!metaRes.ok || !binRes.ok) {
    throw new Error(`vector index unavailable (meta ${metaRes.status}, bin ${binRes.status})`)
  }

  const meta = (await metaRes.json()) as VectorIndex['meta']
  const buffer = await binRes.arrayBuffer()
  const bytes = new Int8Array(buffer)

  const expected = meta.dim * meta.count
  if (bytes.length !== expected) {
    throw new Error(`vector index size mismatch: ${bytes.length} != ${expected}`)
  }

  return { meta, bytes }
}

// Cosine similarity between a float query and an int8 vector.
//
// The stored bytes are proportional to the original vector (up to the
// per-vector scale), and that scale cancels in the ratio, so the score
// computed here matches the score the original float vectors would give
// — up to the quantization error, which is ~1/127 of a component.
export function searchVectors(
  index: VectorIndex,
  query: number[],
  limit: number,
  minSimilarity: number
): VectorHit[] {
  const { meta, bytes } = index
  const dim = meta.dim
  if (query.length !== dim) {
    throw new Error(`query dimension ${query.length} != index dimension ${dim}`)
  }

  let queryNorm = 0
  for (let d = 0; d < dim; d++) {
    queryNorm += query[d] * query[d]
  }
  queryNorm = Math.sqrt(queryNorm)
  if (queryNorm === 0) return []

  const hits: VectorHit[] = []

  for (let i = 0; i < meta.count; i++) {
    const offset = i * dim
    let dot = 0
    let vectorNorm = 0

    for (let d = 0; d < dim; d++) {
      const component = bytes[offset + d]
      dot += query[d] * component
      vectorNorm += component * component
    }

    vectorNorm = Math.sqrt(vectorNorm)
    if (vectorNorm === 0) continue

    const score = dot / (queryNorm * vectorNorm)
    if (score >= minSimilarity) {
      hits.push({ name: meta.names[i], score })
    }
  }

  hits.sort((a, b) => b.score - a.score)
  return hits.slice(0, limit)
}
