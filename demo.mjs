// Offline comparison. Node 24 loads this project's TypeScript directly.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { roles, createSearch } from './search.ts'
import { sequence, verifyResults } from './careers-regression.mjs'

const { views } = JSON.parse(
  readFileSync(new URL('./evidence/public-typing.json', import.meta.url), 'utf8')
)
for (const { samples } of views)
  assert.deepEqual(
    samples.map((s) => s.query),
    sequence
  )
const search = createSearch(roles)
const local = sequence.map((query) => ({ query, paths: search(query).map((job) => job.id) }))
console.log('US roles · recorded Dec 29, 2026 vs. current local TypeScript')
console.table(
  local.map(({ query, paths }, i) => ({
    Query: query,
    'Site 390px': views[0].samples[i].paths.length,
    'Site 1440px': views[1].samples[i].paths.length,
    Local: paths.length,
  }))
)
try {
  verifyResults(local)
  console.log(
    'PASS  The same two roles stay in order through Q, L and backspace. NoSQL stays empty.'
  )
} catch (e) {
  console.error('FAIL  ' + e.message)
  process.exitCode = 1
}
