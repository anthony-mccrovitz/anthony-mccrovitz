import { launch } from './browser.mjs'
import { readFile, mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'

await mkdir('recordings', { recursive: true })
const browser = await launch()
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 904 } })
  await page.setContent(await readFile('dist/Rezifi-demo.html', 'utf8'))
  await page.evaluate(() => {
    // Record pointer position because Chromium omits the mouse cursor in screenshots.
    const pointer = document.createElement('div')
    pointer.style.cssText =
      'position:fixed;z-index:9;pointer-events:none;filter:drop-shadow(0 1px 1px #0005)'
    pointer.innerHTML =
      '<svg width="24" height="29" viewBox="0 0 24 29"><path d="M2 2L21 16L13 17L18 26L13 28L8 19L2 24Z" stroke="white" stroke-width="1.6" fill="#102f2c"/></svg>'
    document.body.append(pointer)
    addEventListener('mousemove', (e) => {
      pointer.style.left = e.clientX - 2 + 'px'
      pointer.style.top = e.clientY - 2 + 'px'
    })
  })
  const movie = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      '24',
      '-vcodec',
      'png',
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      'recordings/Rezifi-walkthrough.mp4',
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  )
  const done = once(movie, 'exit')
  async function capture(frames) {
    const png = await page.screenshot()
    for (let i = 0; i < frames; i++)
      if (!movie.stdin.write(png)) await once(movie.stdin, 'drain')
  }
  let last
  for (const [word, hold] of [
    ['Postgres', 72],
    ['PostgreSQL', 105],
    ['NoSQL', 66],
    ['PostgreSQL', 81],
  ]) {
    const btn = page.getByRole('button', { name: word, exact: true })
    const { x, y, width, height } = await btn.boundingBox()
    const next = { x: x + width * 0.66, y: y + height * 0.81 }
    if (last)
      for (let step = 1; step <= 12; step++) {
        const t = (1 - Math.cos((Math.PI * step) / 12)) / 2
        await page.mouse.move(
          last.x + (next.x - last.x) * t,
          last.y + (next.y - last.y) * t - 8 * Math.sin(t * Math.PI)
        )
        await capture(1)
      }
    await page.mouse.click(next.x, next.y)
    await page.locator('#shot').evaluate((el) => el.decode())
    assert.equal(await page.locator('#q').inputValue(), word)
    await capture(hold)
    last = next
  }
  movie.stdin.end()
  assert.equal((await done)[0], 0)
} finally {
  await browser.close()
}
