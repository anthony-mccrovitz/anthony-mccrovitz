import assert from 'node:assert/strict'

// Two postings from Dec 29, 2026. Use stable fixture IDs in a team's own suite.
const targets = [
  '/careers/remote-new-grad-software-engineer-us',
  '/careers/remote-new-grad-ai-engineer-us',
]

export const sequence = [
  'Postgres',
  'PostgreS',
  'PostgreSQ',
  'PostgreSQL',
  'PostgreSQ',
  'PostgreS',
  'NoSQL',
]

export function verifyResults(samples) {
  assert.deepEqual(
    samples.map((s) => s.query),
    sequence
  )
  const baseline = samples[0].paths
  assert.ok(
    targets.every((path) => baseline.includes(path)),
    'Both US fixtures must be present for Postgres. Check the region and current listings.'
  )
  const onlyTargets = (paths) => paths.filter((path) => targets.includes(path))
  const expected = onlyTargets(baseline)
  assert.equal(expected.length, targets.length, 'Duplicate role in the starting list')
  for (const { query, paths } of samples) {
    const wanted = query === 'NoSQL' ? [] : expected
    assert.deepEqual(
      onlyTargets(paths),
      wanted,
      query + ' should show ' + wanted.length + ' of the original US roles in the same order'
    )
  }
}

// Playwright adapter. Pass a page already on the US careers view.
// Optional locators let the standalone prototype run the same interaction.
export async function captureTyping(
  page,
  {
    input = page.getByPlaceholder('Search roles', { exact: true }),
    rows = page.locator('li > a[href^="/careers/"]:visible'),
    status = page.locator('[data-market="US"] [aria-live="polite"]:visible'),
    settleMs = 600,
  } = {}
) {
  const samples = []
  const paths = () => rows.evaluateAll((links) => links.map((a) => a.pathname))
  let previous = ''
  for (const query of sequence) {
    if (previous && query === previous.slice(0, -1)) await input.press('Backspace')
    else if (previous && query.slice(0, -1) === previous)
      await input.pressSequentially(query.at(-1))
    else await input.fill(query)
    // Wait through a filter update so a previous positive result cannot pass immediately.
    // A first-party suite can use its own search-complete signal here.
    if (settleMs) await page.waitForTimeout(settleMs)
    const result = await paths()
    const count = await status.innerText({ timeout: 3500 })
    assert.equal(
      Number.parseInt(count, 10),
      result.length,
      'Count disagrees with rendered jobs'
    )
    if (settleMs) await page.waitForTimeout(200)
    assert.deepEqual(await paths(), result, 'Results changed during observation')
    assert.equal(await input.inputValue(), query)
    assert.ok(await input.evaluate((el) => el === document.activeElement), 'Search lost focus')
    samples.push({ query, paths: result })
    previous = query
  }
  return samples
}
