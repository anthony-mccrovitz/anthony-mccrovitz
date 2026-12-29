import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { roles, createSearch, skillTerms } from './dist/search.js'
import { sequence, verifyResults } from './careers-regression.mjs'

const { runs } = JSON.parse(readFileSync('evidence/observations.json', 'utf8'))
const search = createSearch(roles)
const ids = (query) =>
  search(query)
    .map((r) => r.id)
    .sort()
const expected = roles.map((r) => r.id).sort()

for (const width of [390, 1440]) {
  test('reconcile proposed results with observed role IDs at ' + width + 'px', () => {
    const records = runs.filter((run) => run.width === width)
    assert.deepEqual(
      records.map((r) => r.query),
      ['Postgres', 'PostgreSQL', 'PostgreSQ', 'postgresql', 'NoSQL', 'Postgres']
    )
    for (const { query, results } of records) {
      assert.deepEqual(results, query === 'Postgres' ? expected : [])
      assert.deepEqual(ids(query), query === 'NoSQL' ? [] : expected)
    }
  })
}
test('case and surrounding whitespace do not change the set', () => {
  for (const q of ['Postgres', 'PostgreSQL', 'POSTGRESQL', ' postgreSql  '])
    assert.deepEqual(ids(q), expected)
})
test('the two roles stay visible after every keystroke', () => {
  for (let i = 0; i <= 10; i++) assert.deepEqual(ids('PostgreSQL'.slice(0, i)), expected)
})
test('a more specific query can narrow the result', () => {
  assert.deepEqual(ids('PostgreSQL React'), [roles[0].id])
  assert.deepEqual(ids('AI PostgreSQL'), [roles[1].id])
})
test('unrelated database names do not match', () => {
  for (const q of ['MySQL', 'NoSQL', 'PostgresX', 'postgreSQLx']) assert.deepEqual(ids(q), [])
})
test('the alias applies only to the exact skill', () => {
  assert.deepEqual(skillTerms(' POSTGRES '), ['postgres', 'postgresql'])
  assert.deepEqual(skillTerms('PostgresX'), ['postgresx'])
  assert.deepEqual(skillTerms('React'), ['react'])
  assert.deepEqual(
    createSearch([{ title: 'Postgres specialist', skills: ['NoSQL'], id: '1' }])('PostgreSQL'),
    []
  )
})
test('a role with both spellings appears once and retains its labels', () => {
  const both = Object.freeze({
    ...roles[0],
    skills: Object.freeze(['Postgres', 'PostgreSQL']),
  })
  const indexed = createSearch([both])
  assert.deepEqual(indexed('Postgres'), [both])
  assert.deepEqual(indexed('PostgreSQL'), [both])
  assert.equal(search('PostgreSQL')[0].skills.at(-1), 'Postgres')
})

test('preserves role order through typing, deleting and the negative control', () => {
  const observed = JSON.parse(readFileSync('evidence/public-typing.json', 'utf8'))
  const local = sequence.map((query) => ({
    query,
    paths: search(query).map((role) => role.id),
  }))
  for (const { samples } of observed.views) {
    assert.deepEqual(samples[0].paths, local[0].paths)
    assert.throws(() => verifyResults(samples), /PostgreSQ should show 2/)
  }
  verifyResults(local)
})
test('the regression check rejects empty controls, duplicate jobs and reordered results', () => {
  const results = () =>
    sequence.map((query) => ({ query, paths: search(query).map((role) => role.id) }))
  const empty = results()
  empty[0].paths = []
  assert.throws(() => verifyResults(empty), /Both US fixtures/)
  const duplicate = results()
  duplicate[0].paths.push(roles[0].id)
  assert.throws(() => verifyResults(duplicate), /Duplicate/)
  const swapped = results()
  swapped[3].paths.reverse()
  assert.throws(() => verifyResults(swapped), /PostgreSQL should show 2/)
})
