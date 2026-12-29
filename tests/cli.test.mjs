import assert from 'node:assert/strict'
import test from 'node:test'
import { evaluate } from '../scripts/eval.mjs'
import { cases, prompts } from '../cases.ts'
import { audit } from '../evaluator.ts'

const env = { OPENAI_API_KEY: 'test-key', OPENAI_MODEL: 'mock-model' }
const mock = (answers) =>
  Response.json({
    status: 'completed',
    output: [
      { type: 'reasoning' },
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(answers) }] },
    ],
  })

test('offline replay audits all twelve saved drafts and ignores any credentials', async () => {
  const report = await evaluate([], env, () => assert.fail('Unexpected request'))
  assert.equal(report.mode, 'fixtures')
  assert.equal(report.model, null)
  assert.equal(report.runs.length, 2)
  for (const [i, run] of report.runs.entries()) {
    assert.equal(run.prompt, prompts[i])
    assert.deepEqual(
      run.results,
      cases.map(({ id, outputs }) => ({
        id,
        rewrite: outputs[i],
        finding: audit(id, outputs[i]),
      }))
    )
  }
})

test('no network without exact flag and both environment variables', async () => {
  const never = () => assert.fail('Unexpected request')
  await assert.rejects(evaluate(['--liv'], env, never), /Usage/)
  await assert.rejects(evaluate(['--live', '--live'], env, never), /Usage/)
  for (const name of Object.keys(env))
    await assert.rejects(evaluate(['--live'], { ...env, [name]: '  ' }, never), /requires/)
})

test('two mocked responses use identical inputs, omit references and map answers by ID', async () => {
  const sent = []
  const report = await evaluate(['--live'], env, async (url, opts) => {
    sent.push({ url, opts })
    const field = sent.length === 1 ? 'challenge' : 'faithful'
    return mock(Object.fromEntries(cases.map((c) => [c.id, c[field]]).reverse()))
  })
  assert.equal(sent.length, 2)
  assert.equal(report.mode, 'live')
  assert.equal(report.model, env.OPENAI_MODEL)
  assert.ok(!JSON.stringify(report).includes(env.OPENAI_API_KEY))
  for (const [i, { url, opts }] of sent.entries()) {
    assert.equal(url, 'https://api.openai.com/v1/responses')
    assert.equal(opts.method, 'POST')
    assert.equal(opts.headers.Authorization, 'Bearer test-key')
    const body = JSON.parse(opts.body)
    assert.equal(body.store, false)
    assert.equal(body.model, env.OPENAI_MODEL)
    assert.equal(body.instructions, prompts[i])
    assert.deepEqual(
      JSON.parse(body.input),
      cases.map(({ id, source, target }) => ({ id, source, target }))
    )
    assert.deepEqual(
      body.text.format.schema.required,
      cases.map((c) => c.id)
    )
    assert.equal(body.text.format.strict, true)
    const run = report.runs[i]
    assert.equal(run.summary[i === 0 ? 'flag' : 'pass'], cases.length)
    assert.deepEqual(
      run.results.map((r) => r.rewrite),
      cases.map((c) => (i === 0 ? c.challenge : c.faithful))
    )
  }
})

test('refusals, incomplete responses and missing rewrites cannot become passing drafts', async () => {
  const invalid = [
    Response.json({ status: 'incomplete' }),
    Response.json({
      status: 'completed',
      output: [{ type: 'message', content: [{ type: 'refusal' }] }],
    }),
    mock({ ownership: 'Only one answer' }),
    mock(Object.fromEntries(cases.map((c) => [c.id, '  ']))),
  ]
  for (const bad of invalid)
    await assert.rejects(
      evaluate(['--live'], env, async () => bad),
      /Expected/
    )
})

test('HTTP errors omit sensitive bodies and stop after the first call', async () => {
  let calls = 0
  await assert.rejects(
    evaluate(['--live'], env, async () => {
      calls++
      return new Response('sensitive body', { status: 429 })
    }),
    { message: 'Responses API returned HTTP 429' }
  )
  assert.equal(calls, 1)
})
