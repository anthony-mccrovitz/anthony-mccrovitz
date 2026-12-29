import assert from 'node:assert/strict'
import test from 'node:test'
import { cases } from '../cases.ts'
import recorded from '../recorded.json' with { type: 'json' }
test('every snapshot maps to exactly one source and rewrite and contains a distribution', () => {
  assert.equal(recorded.length, 24)
  for (const c of cases)
    for (const rewrite of [c.challenge, c.faithful, ...c.outputs]) {
      const rows = recorded.filter((row) => row.source === c.source && row.rewrite === rewrite)
      assert.equal(rows.length, 1)
      const values = Object.values(rows[0].scores)
      assert.ok(values.length === 3 && values.every((n) => n >= 0 && n <= 1))
      assert.ok(Math.abs(values.reduce((a, b) => a + b) - 1) < 1e-6)
    }
})
