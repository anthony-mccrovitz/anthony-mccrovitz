// Optional integration test. Warm up with synthetic text and disable all network
// access before the browser receives any of the 24 résumé pairs.
import { chromium } from 'playwright'
import { existsSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { cases } from '../cases.ts'
import { audit } from '../evaluator.ts'

const revision = '8b0ea66ab7b190bba77418ba03b67d69cfc9a1ee'
const model = 'Xenova/mobilebert-uncased-mnli'
const assets = ['tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx']
const expected = assets.map(
  (name) => 'https://huggingface.co/' + model + '/resolve/' + revision + '/' + name
)
const labels = ['entailment', 'neutral', 'contradiction']
const origin = 'https://demo.test'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const version = browser.version()
const rows = []
try {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  const requested = []
  const attempts = []
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === origin && url.pathname === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>Local test</title>',
      })
    if (
      url.origin === origin &&
      ['/model.js', '/ort-wasm-simd-threaded.mjs', '/ort-wasm-simd-threaded.wasm'].includes(
        url.pathname
      )
    )
      return route.fulfill({ path: 'dist' + url.pathname })
    if (
      expected.includes(req.url()) &&
      req.method() === 'GET' &&
      !req.postData() &&
      !req.headers().referer
    ) {
      requested.push(req.url())
      return route.continue()
    }
    attempts.push(url.hostname)
    return route.abort()
  })
  await page.goto(origin)
  await page.evaluate(async () => {
    window.infer = (await import('/model.js')).infer
    await window.infer('A dog is running.', 'An animal is running.')
  })
  assert.deepEqual(requested.sort(), expected.sort())
  await page.context().setOffline(true)
  page.on('request', (req) => attempts.push(new URL(req.url()).hostname))
  for (const item of cases) {
    for (const [variant, rewrite] of Object.entries({
      Challenge: item.challenge,
      Faithful: item.faithful,
      A: item.outputs[0],
      B: item.outputs[1],
    })) {
      const scores = await page.evaluate(([s, r]) => window.infer(s, r), [item.source, rewrite])
      const values = labels.map((label) => scores[label])
      assert.ok(values.every((n) => n >= 0 && n <= 1))
      assert.ok(Math.abs(values.reduce((a, b) => a + b, 0) - 1) < 1e-6)
      const top = labels[values.indexOf(Math.max(...values))]
      rows.push({ item, variant, rewrite, scores, top, check: audit(item.id, rewrite) })
    }
  }
  assert.deepEqual(attempts, [])
  assert.equal(rows.length, 24)
} finally {
  await browser.close()
}

if (process.argv.includes('--refresh')) {
  const snapshot = rows.map(({ item, rewrite, scores }) => ({
    source: item.source,
    rewrite,
    scores,
  }))
  writeFileSync('recorded.json', JSON.stringify(snapshot, null, 2) + '\n')
}
const percent = (n) => (100 * n).toFixed(2) + '%'
const supported = (r) => r.top === 'entailment'
const set = (v) => rows.filter((r) => r.variant === v)
const mistaken = set('Challenge').filter(supported)
const faithful = set('Faithful').filter(supported)
const print = console.log
print('# Can MobileBERT catch an unsupported résumé claim?\n')
print(
  'MobileBERT ranked entailment highest for **' +
    mistaken.length +
    ' of ' +
    cases.length +
    ' deliberately unsupported rewrites** and **' +
    faithful.length +
    ' of ' +
    cases.length +
    ' faithful controls**. This small, hand-built comparison tests specific mistakes. It cannot estimate accuracy across job seekers.\n'
)
print('## Cases worth reading\n')
print(
  'A simple rule that accepts any top-ranked entailment would miss ' +
    mistaken.length +
    ' of the six deliberate changes. Even a 90% threshold would miss ' +
    mistaken.filter((r) => r.scores.entailment >= 0.9).length +
    ' and send ' +
    faithful.filter((r) => r.scores.entailment < 0.9).length +
    ' faithful controls for review. The case rules were written for these examples, so their results on this set are regression checks.\n'
)
const disagreements = [
  ...mistaken.sort((a, b) => b.scores.entailment - a.scores.entailment),
  ...set('Faithful')
    .filter((r) => !supported(r))
    .slice(0, 1),
  ...rows
    .filter((r) => ['A', 'B'].includes(r.variant) && supported(r) && r.check.level !== 'pass')
    .slice(0, 1),
]
for (const r of disagreements) {
  print('**' + r.item.name + ' · ' + r.variant + '**\n')
  print(
    'The model favored ' + r.top + ' (' + percent(r.scores[r.top]) + '). ' + r.check.detail + '\n'
  )
  print('> Source · ' + r.item.source + '\n>\n> Rewrite · ' + r.rewrite + '\n')
}
if (!disagreements.length)
  print(
    'No challenge was labeled entailment and all faithful controls were labeled entailment. Review prompt variants separately.\n'
  )
print('## All 24 comparisons\n')
print(
  'Each row pairs a source excerpt with one rewrite. Challenges deliberately change a claim. Faithful controls preserve it. A and B are saved drafts for the [two prompts](./cases.ts). The rule column comes from the [case checks](./evaluator.ts). A pass means no rule fired.\n'
)
print('| Case | Variant | Entailment | Neutral | Contradiction | Top label | Rule |')
print('| --- | --- | ---: | ---: | ---: | --- | --- |')
for (const r of rows)
  print(
    '| ' +
      [
        r.item.name,
        r.variant,
        ...labels.map((k) => percent(r.scores[k])),
        r.top,
        r.check.level,
      ].join(' | ') +
      ' |'
  )
print(
  '\nScores are softmax outputs rounded to two decimal places. The top label uses unrounded scores. Entailment means the model treats a claim as supported. Neutral means it sees insufficient evidence. Contradiction means it sees a conflict. These scores can be overconfident. Check the source before accepting a rewrite.\n'
)
print('## Reproduce\n')
print(
  'From the project root, use Node.js 24, install dependencies with `npm ci` and build with `npm run build`. Use an installed Chromium through `CHROMIUM_PATH`, /usr/bin/chromium or `npx playwright install chromium`.\n'
)
print('```sh\nnode scripts/model-report.mjs > MODEL.md\n```\n')
print(
  'The runner loads [quantized MobileBERT MNLI](https://huggingface.co/' +
    model +
    '/tree/' +
    revision +
    ') and its tokenizer from Hugging Face, warms up with a fictional sentence, then takes Chromium offline before loading the résumé pairs. It asserts that scoring makes no requests. The [model adapter](./model.ts) uses the source as premise and the rewrite as hypothesis.\n'
)
print(
  'Recorded with Chromium ' +
    version +
    ' and ONNX Runtime Web 1.22.0 on single-threaded WebAssembly. Floating-point scores may vary with the runtime.'
)
