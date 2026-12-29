// Validate the actual static build using isolated in-memory responses. No server or credentials.
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { cases as originals } from '../cases.ts'
const cases = [...originals].sort((a, b) => Number(b.id === 'scale') - Number(a.id === 'scale'))
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const origin = 'https://workbench.test'
try {
  await mkdir('recordings', { recursive: true })
  for (const width of [1320, 900, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 930 }, offline: true })
    page.setDefaultTimeout(4000)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) return route.abort()
      const file = url.pathname.slice(1) || 'index.html'
      if (!['index.html', 'app.js', 'style.css', 'model.js', 'results.json'].includes(file))
        return route.abort()
      return route.fulfill({ path: 'dist/' + file })
    })
    await page.goto(origin)
    const $ = (css) => page.locator(css)
    const fits = async () =>
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow at ' + width
      )
    await $('#source mark').waitFor()
    await fits()
    assert.equal(await $('#source mark').innerText(), '460 public-sector PDFs')
    assert.ok((await $('.saved').innerText()).includes('96.53%'))
    await page.screenshot({ path: 'recordings/start-' + width + '.png', fullPage: true })
    await $('#compare').click()
    await $('#prompts summary').click()
    assert.equal(await $('#matrix tbody tr').count(), 6)
    await fits()
    await page.screenshot({ path: 'recordings/prompts-' + width + '.png', fullPage: true })
    await $('#matrix button').nth(4).click()
    assert.equal(await $('#source mark').innerText(), 'on my own')
    await $('#cards button').last().click()
    assert.equal(
      await $('#verdict')
        .innerText()
        .then((s) => s.toLowerCase()),
      'review'
    )
    await $('#draft').fill('')
    assert.equal(await $('#run').isDisabled(), true)
    await $('#draft').fill('<img src=x onerror=alert(1)>')
    assert.equal(await page.locator('img').count(), 0)
    await $('#trap').click()
    for (const [i, c] of cases.entries()) {
      if (width > 880) await $('#list button').nth(i).click()
      else await $('#jump').selectOption(String(i))
      assert.equal(await $('#source mark').innerText(), c.focus)
      assert.equal(await $('#draft').inputValue(), c.challenge)
      assert.equal(await $('#verdict').textContent(), 'Flagged')
      await $('#safe').press('Enter')
      assert.equal(await $('#draft').inputValue(), c.faithful)
      assert.equal(await $('#verdict').textContent(), 'Passed')
      await fits()
      await $('#compare').click()
      const outputs = await $('#cards article p').allTextContents()
      assert.deepEqual(outputs, c.outputs)
      await fits()
      await $('#lab').click()
    }
    await $('#run').click()
    await $('.failure').waitFor()
    assert.equal(await $('#run').isEnabled(), true)
    await $('#trap').click()
    assert.equal(await $('.failure').count(), 0)
    await $('#method summary').click()
    await fits()
    const json = await $('a[href$=".json"]').evaluate(async (el) => (await fetch(el.href)).json())
    assert.equal(json.runs.flatMap((r) => r.results).length, 12)
    assert.deepEqual(errors, [])
    console.log(
      'Verified ' + width + 'px, all six cases, both prompts, edits, error recovery and export'
    )
    await page.close()
  }
} finally {
  await browser.close()
}
