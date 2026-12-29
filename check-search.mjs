import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { launch } from './browser.mjs'
import { captureTyping, verifyResults } from './careers-regression.mjs'

const live = process.argv.includes('--public')
const browser = await launch()
const report = {
  source: live ? 'https://rezifi.com/careers' : 'local demo',
  checkedAt: new Date().toISOString(),
  chromium: browser.version(),
  views: [],
}
try {
  for (const [width, height] of [
    [390, 810],
    [1440, 940],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: 'reduce',
      locale: 'en-US',
      offline: !live,
    })
    let controls
    if (live) {
      await page.goto(report.source, { waitUntil: 'load' })
      await page
        .locator('li a[href$="software-engineer-us"]:visible')
        .first()
        .waitFor({ timeout: 7000 })
    } else {
      await page.setContent(await readFile('dist/Rezifi-demo.html', 'utf8'))
      controls = {
        input: page.locator('#q'),
        rows: page.locator('#jobs a:visible'),
        status: page.locator('#newCount'),
        settleMs: 0,
      }
    }
    const samples = await captureTyping(page, controls)
    console.log(width + 'px', samples.map((s) => s.query + ' ' + s.paths.length).join(' → '))
    report.views.push({ width, height, samples })
    await page.close()
  }
  await mkdir('recordings', { recursive: true })
  await writeFile(
    'recordings/' + (live ? 'public' : 'local') + '-typing.json',
    JSON.stringify(report, null, 2) + '\n'
  )
  for (const view of report.views) {
    try {
      verifyResults(view.samples)
      console.log('PASS', view.width + 'px')
    } catch (error) {
      console.error('FAIL', view.width + 'px', error.message)
      process.exitCode = 1
    }
  }
} finally {
  await browser.close()
}
