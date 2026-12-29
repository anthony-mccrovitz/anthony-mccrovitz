// Optional integration check. Loads the build in an isolated browser tab,
// fetches the real public model, and scores only fictional pairs.
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const dir = process.env.MODEL_BUILD || 'dist'
const wasm = 'ort-wasm-simd-threaded.wasm'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
try {
  const page = await browser.newPage()
  const source = 'The dog is running in the grass.'
  const origin = 'https://demo.test'
  const downloads = []
  const leaked = []
  const root = '/Xenova/mobilebert-uncased-mnli/resolve/8b0ea66ab7b190bba77418ba03b67d69cfc9a1ee/'
  const allowed = ['tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'].map(
    (name) => root + name
  )
  await page.route(origin + '/**', async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1)
    if (!name)
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Test</title>' })
    if (name === 'model.js' || name === 'ort-wasm-simd-threaded.mjs' || name === wasm)
      return route.fulfill({ path: join(dir, name) })
    return route.abort()
  })
  // A simulated dropped connection must allow a later retry in the same page.
  const blocked = 'https://huggingface.co/**'
  await page.route(blocked, (route) => route.abort())
  await page.goto(origin)
  await page.evaluate(async () => {
    window.infer = (await import('/model.js')).infer
  })
  const score = (rewrite) => page.evaluate(([s, r]) => window.infer(s, r), [source, rewrite])
  await assert.rejects(score(' '), /Enter both/)
  await assert.rejects(score('A dog is running.'), /Could not download/)
  await page.unroute(blocked)
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (u.origin === origin) return
    if (
      r.method() !== 'GET' ||
      r.postData() ||
      r.headers().referer ||
      !/(^|\.)(huggingface\.co|hf\.co)$/.test(u.hostname) ||
      decodeURIComponent(u.href).includes('running in the grass')
    )
      leaked.push(u.hostname)
    if (!r.redirectedFrom()) downloads.push(u.pathname + u.search)
  })
  assert.equal(downloads.length, 0)
  for (const [rewrite, expected] of [
    ['A dog is running.', 'entailment'],
    ['No dog is running.', 'contradiction'],
    ['The dog is chasing a ball.', null],
  ]) {
    const scores = await score(rewrite)
    console.log(expected || 'additional information', scores)
    const values = Object.values(scores)
    assert.ok(values.every((p) => p >= 0 && p <= 1))
    assert.ok(Math.abs(values.reduce((a, b) => a + b, 0) - 1) < 1e-6)
    if (expected) assert.equal(scores[expected], Math.max(...values))
  }
  await assert.rejects(score('test '.repeat(520)), /512-token/)
  assert.deepEqual(downloads.sort(), allowed.sort())
  assert.deepEqual(leaked, [])
  console.log('PASS: on-demand downloads, local inference, lengths and label mapping')
} finally {
  await browser.close()
}
