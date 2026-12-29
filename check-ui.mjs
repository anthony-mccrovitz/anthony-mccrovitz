import assert from 'node:assert/strict'
import { launch } from './browser.mjs'
import { mkdir, readFile } from 'node:fs/promises'

const browser = await launch()
try {
  await mkdir('recordings', { recursive: true })
  const page = await browser.newPage({ offline: true })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const html = await readFile('dist/Rezifi-demo.html', 'utf8')
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 930 })
    await page.setContent(html)
    for (const [q, old, next] of [
      ['PostgreSQL', 0, 2],
      ['Postgres', 2, 2],
      ['NoSQL', 0, 0],
    ]) {
      await page.getByRole('button', { name: q, exact: true }).click()
      assert.equal(await page.locator('#oldCount').innerText(), old + ' roles')
      assert.equal(await page.locator('#newCount').innerText(), next + ' roles')
      assert.equal(await page.locator('#jobs a').count(), next)
      assert.equal(await page.locator('#q').inputValue(), q)
      await page.locator('#shot').evaluate((el) => el.decode())
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (q === 'PostgreSQL')
        await page.screenshot({ path: 'recordings/demo-' + width + '.png', fullPage: true })
      for (const [id, pixels] of [
        ['phone', 390],
        ['desktop', 1440],
      ]) {
        await page.locator('#' + id).click()
        assert.ok(await page.locator('dialog').isVisible())
        assert.equal(
          await page.locator('#full').evaluate(async (el) => {
            await el.decode()
            return el.naturalWidth
          }),
          pixels
        )
        await page.getByRole('button', { name: 'Close' }).click()
      }
    }
    const toggle = page.getByRole('switch', { name: 'Use Postgres alias' })
    await page.locator('#q').fill('PostgreSQL')
    await toggle.uncheck()
    assert.equal(await page.locator('#jobs a').count(), 0)
    assert.equal(await page.locator('#q').inputValue(), 'PostgreSQL')
    await page.locator('#q').fill('Postgres')
    assert.equal(await page.locator('#jobs a').count(), 2)
    await page.locator('#q').fill('PostgreSQL')
    await toggle.focus()
    await toggle.press('Space')
    assert.equal(await page.locator('#jobs a').count(), 2)
    assert.equal(await page.locator('#q').inputValue(), 'PostgreSQL')
    await page.locator('#q').fill('React PostgreSQL')
    assert.equal(await page.locator('#jobs a').innerText(), 'New Grad Software Engineer')
    await page.locator('#q').fill('PostgreSQL')
    assert.equal(await page.locator('#jobs a').count(), 2)
    await page.locator('summary').click()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    console.log(width + 'px OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
