import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'
import { buildVectorArtifacts } from './scripts/vector-artifacts.js'

// public/embeddings.json is the canonical source that the upstream sync
// workflow commits, but it is ~6.4 MiB of decimal text and the browser
// never needs it — the page loads a compact int8 binary instead.
//
// Vite copies everything in public/ verbatim into dist/, so this plugin
// swaps the JSON for the binary after the copy: it derives
// embeddings.bin + embeddings.meta.json from the JSON and deletes the
// JSON from the output.
//
// The JSON stays in the repository as the source of truth, so the sync
// workflow is unaffected.
function vectorArtifactsPlugin(): Plugin {
  let outDir = 'dist'
  let root = process.cwd()

  return {
    name: 'koh-tools-vector-artifacts',

    configResolved(config) {
      outDir = config.build.outDir
      root = config.root
    },

    closeBundle() {
      const outPublic = path.resolve(root, outDir)
      const rawJson = path.join(outPublic, 'embeddings.json')

      if (!fs.existsSync(rawJson)) {
        console.log('embeddings.json not present — skipping vector artifacts')
        return
      }

      const { bin, meta } = buildVectorArtifacts(rawJson)
      fs.writeFileSync(path.join(outPublic, 'embeddings.bin'), bin)
      fs.writeFileSync(
        path.join(outPublic, 'embeddings.meta.json'),
        JSON.stringify(meta),
        'utf-8'
      )
      fs.unlinkSync(rawJson)

      console.log(
        `vector artifacts: ${meta.count} vectors x ${meta.dim} dims, ` +
          `${(bin.length / 1024).toFixed(0)} KiB (embeddings.json excluded from the build)`
      )
    }
  }
}

export default defineConfig({
  plugins: [react(), vectorArtifactsPlugin()],
  build: {
    outDir: 'dist'
  }
})
