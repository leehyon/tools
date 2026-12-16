import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const SCRIPT = path.resolve(__dirname, '..', 'scripts', 'build-site-data.mjs')

let workdir: string

function writeCatalogue(entries: unknown) {
  const file = path.join(workdir, 'catalogue.json')
  fs.writeFileSync(file, JSON.stringify(entries, null, 2), 'utf-8')
  return file
}

function runBuild(catalogueFile: string) {
  // The script writes into <repo>/public, so the test runs it against a
  // copy of the repository layout in a temporary directory.
  const repo = path.join(workdir, 'repo')
  fs.mkdirSync(path.join(repo, 'public'), { recursive: true })
  fs.mkdirSync(path.join(repo, 'scripts'), { recursive: true })
  fs.copyFileSync(SCRIPT, path.join(repo, 'scripts', 'build-site-data.mjs'))

  execFileSync(process.execPath, [path.join(repo, 'scripts', 'build-site-data.mjs'), catalogueFile], {
    cwd: repo,
    encoding: 'utf-8'
  })

  return {
    catalogue: JSON.parse(fs.readFileSync(path.join(repo, 'public', 'data.json'), 'utf-8')),
    index: JSON.parse(fs.readFileSync(path.join(repo, 'public', 'searchIndex.json'), 'utf-8'))
  }
}

const CATALOGUE = [
  {
    name: 'Alpha',
    url: 'https://alpha.test',
    tldr: 'Does alpha things',
    scenarios: ['整理照片', '批量重命名'],
    tags: ['Editor'],
    categories: ['Developer Tools'],
    Platform: ['Mac', 'Linux'],
    timestamp: 1773000000
  },
  {
    name: 'Beta',
    url: 'https://beta.test',
    tldr: 'Does beta things',
    scenarios: ['终端提示符定制'],
    tags: ['Shell'],
    categories: ['Developer Tools'],
    Platform: ['Windows'],
    timestamp: 1773100000
  }
]

beforeEach(() => {
  workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'tools-site-data-'))
})

afterEach(() => {
  fs.rmSync(workdir, { recursive: true, force: true })
})

describe('build-site-data', () => {
  it('writes a catalogue and a search index from the same source', () => {
    const { catalogue, index } = runBuild(writeCatalogue(CATALOGUE))
    expect(catalogue).toHaveLength(2)
    expect(index.tools).toHaveLength(2)
  })

  it('keeps the scenarios out of the catalogue and in the index', () => {
    const { catalogue, index } = runBuild(writeCatalogue(CATALOGUE))
    expect(catalogue.some((entry: Record<string, unknown>) => 'scenarios' in entry)).toBe(false)
    expect(index.tools[0].scenarios).toEqual(['整理照片', '批量重命名'])
  })

  it('drops entries that were removed from the catalogue', () => {
    // The old index was a merge, so a tool deleted from the catalogue
    // stayed in the index forever.
    const { index } = runBuild(writeCatalogue(CATALOGUE))
    expect(index.tools.map((tool: { name: string }) => tool.name)).toContain('Beta')

    const reduced = CATALOGUE.filter((entry) => entry.name !== 'Beta')
    const after = runBuild(writeCatalogue(reduced))
    expect(after.index.tools.map((tool: { name: string }) => tool.name)).not.toContain('Beta')
  })

  it('leaves the index untouched when the catalogue did not change', () => {
    // A generation timestamp that changes on every run would make each
    // deploy produce a commit even when there is nothing new to publish.
    const repo = path.join(workdir, 'repo')
    fs.mkdirSync(path.join(repo, 'public'), { recursive: true })
    fs.mkdirSync(path.join(repo, 'scripts'), { recursive: true })
    fs.copyFileSync(SCRIPT, path.join(repo, 'scripts', 'build-site-data.mjs'))

    const catalogueFile = writeCatalogue(CATALOGUE)
    const run = () =>
      execFileSync(
        process.execPath,
        [path.join(repo, 'scripts', 'build-site-data.mjs'), catalogueFile],
        { cwd: repo, encoding: 'utf-8' }
      )

    run()
    const first = fs.readFileSync(path.join(repo, 'public', 'searchIndex.json'), 'utf-8')

    // A second run with the same catalogue must not rewrite the file.
    const output = run()
    const second = fs.readFileSync(path.join(repo, 'public', 'searchIndex.json'), 'utf-8')

    expect(second).toBe(first)
    expect(output).toContain('unchanged')
  })
})
