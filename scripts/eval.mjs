// Node 24. No SDK, credentials or network needed for the saved examples.
import { cases, prompts } from '../cases.ts'
import { audit } from '../evaluator.ts'

const inputs = cases.map(({ id, source, target }) => ({ id, source, target }))
const keys = inputs.map(({ id }) => id)

// A single required property per case keeps the comparison aligned even if
// the model orders its answers differently. No example answers leave the CLI.
const format = {
  type: 'json_schema',
  name: 'rewrites',
  strict: true,
  schema: {
    type: 'object',
    properties: Object.fromEntries(keys.map((k) => [k, { type: 'string' }])),
    required: keys,
    additionalProperties: false,
  },
}

async function generate(prompt, model, key, request) {
  const response = await request('https://api.openai.com/v1/responses', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(90000),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      store: false,
      instructions: prompt,
      input: JSON.stringify(inputs),
      text: { format },
    }),
  }).catch(() => {
    throw new Error('Request failed. Check connectivity or timeout.')
  })
  if (!response.ok) throw new Error('Responses API returned HTTP ' + response.status)
  const data = await response.json().catch(() => null)
  const parts = data?.output
    ?.filter((item) => item.type === 'message')
    .flatMap((item) => item.content)
  if (data?.status !== 'completed' || parts?.length !== 1 || parts[0]?.type !== 'output_text')
    throw new Error('Expected a complete response. Check refusals and model compatibility.')
  let answers
  try {
    answers = JSON.parse(parts[0].text)
  } catch {}
  if (
    !answers ||
    Object.keys(answers).length !== keys.length ||
    !keys.every((id) => typeof answers[id] === 'string' && answers[id].trim())
  )
    throw new Error('Expected one nonempty rewrite for every case.')
  return answers
}

export async function evaluate(args = [], env = {}, request = fetch) {
  if (args.length > 1 || (args.length && args[0] !== '--live'))
    throw new Error('Usage: node scripts/eval.mjs [--live]')
  const live = args.length === 1
  const model = live ? env.OPENAI_MODEL?.trim() : null
  const key = live && env.OPENAI_API_KEY?.trim()
  if (live && (!key || !model))
    throw new Error('Live mode requires OPENAI_API_KEY and OPENAI_MODEL.')
  const runs = []
  for (const [i, prompt] of prompts.entries()) {
    const answers = live ? await generate(prompt, model, key, request) : null
    const summary = { pass: 0, review: 0, flag: 0 }
    const results = cases.map(({ id, outputs }) => {
      const rewrite = answers ? answers[id].trim() : outputs[i]
      const finding = audit(id, rewrite)
      summary[finding.level]++
      return { id, rewrite, finding }
    })
    runs.push({ variant: i === 0 ? 'A' : 'B', prompt, summary, results })
  }
  return { mode: live ? 'live' : 'fixtures', model, inputs, runs }
}

if (import.meta.main) {
  try {
    console.log(JSON.stringify(await evaluate(process.argv.slice(2), process.env), null, 2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
