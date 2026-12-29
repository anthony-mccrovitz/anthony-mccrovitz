// Optional read-only observation of the public careers search. No application or login.
import { launch } from './browser.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const out = 'recordings'
await mkdir(out, { recursive: true })
const runs = []
const browser = await launch()
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', locale: 'en-US' })
  await page.goto('https://rezifi.com/careers', { waitUntil: 'load' })
  const input = page.getByPlaceholder('Search roles', { exact: true })
  const rows = page.locator('li > a[href^="/careers/"]:visible')
  await input.waitFor()
  await page.evaluate(() => document.fonts.ready)
  // Never mix regional listings or treat a loading failure as an empty result.
  await page
    .locator('li a[href$="software-engineer-us"]:visible')
    .first()
    .waitFor({ timeout: 6500 })
  for (const [width, height] of [
    [390, 810],
    [1440, 940],
  ]) {
    await page.setViewportSize({ width, height })
    for (const query of [
      'Postgres',
      'PostgreSQL',
      'PostgreSQ',
      'postgresql',
      'NoSQL',
      'Postgres',
    ]) {
      await input.fill(query)
      await input.blur()
      // Allow a debounced filter to finish and check that the result has settled.
      await page.waitForTimeout(600)
      const read = () => rows.evaluateAll((links) => links.map((a) => a.pathname).sort())
      const results = await read()
      await page.waitForTimeout(250)
      assert.deepEqual(await read(), results)
      if (!results.length) {
        assert.ok(
          (await page.locator('body').innerText()).includes('No Rezifi role for ' + query),
          'Neither the expected roles nor an empty state appeared'
        )
      }
      if (query === 'Postgres')
        assert.ok(results.some((url) => url.endsWith('software-engineer-us')))
      console.log(width, query, results)
      runs.push({ width, height, query, results })
      if (['Postgres', 'PostgreSQL', 'NoSQL'].includes(query)) {
        await page.screenshot({ path: out + '/' + width + '-' + query + '.png' })
      }
    }
  }
  await writeFile(
    out + '/observations.json',
    JSON.stringify(
      {
        page: page.url(),
        observedAt: new Date().toISOString(),
        chromium: browser.version(),
        runs,
      },
      null,
      2
    ) + '\n'
  )
} finally {
  await browser.close()
}
