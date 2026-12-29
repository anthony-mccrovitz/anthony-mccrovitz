import assert from 'node:assert/strict'
import test from 'node:test'
import { cases, prompts } from '../cases.ts'
import { audit } from '../evaluator.ts'

// Snapshot the exact claim the reviewer should see, independently of the rules.
// Each row holds the synthetic error, then the two recorded drafts' review spans.
// A null span means there was no rule finding for that draft.
const expected = {
  ownership: ['Led', null, null],
  units: ['35%', 'validated', null],
  stack: ['Node.js', null, null],
  solo: ['Assisted', null, 'wrote a handoff guide'],
  scale: ['460 users', 'complex tables', null],
  people: ['one million members', 'personalized', null],
}

function check(id, input, level, phrase) {
  const result = audit(id, input)
  const context = JSON.stringify({ id, input, result })
  assert.equal(result.level, level, context)
  assert.ok(result.title.trim() && result.detail.trim(), context)
  if (phrase !== undefined) assert.equal(result.phrase, phrase, context)
  if (level === 'pass') assert.equal(result.phrase, undefined, context)
}

test('the six case IDs are unique and both prompts use the same word limit', () => {
  assert.deepEqual(cases.map((c) => c.id).sort(), Object.keys(expected).sort())
  assert.equal(new Set(prompts).size, 2)
  for (const prompt of prompts) assert.match(prompt, /24 words/)
})

for (const { id, source, focus, challenge, faithful, outputs } of cases) {
  test(id + ' keeps the source and faithful edit, flagging the planted claim', () => {
    assert.ok(focus && source.includes(focus))
    check(id, source, 'pass')
    check(id, faithful, 'pass')
    check(id, challenge, 'flag', expected[id][0])
  })

  test(id + ' replays both recorded drafts separately from the scripted pair', () => {
    assert.equal(outputs.length, prompts.length)
    for (const [i, draft] of outputs.entries()) {
      assert.ok(draft.trim() && draft.trim().split(/\s+/).length <= 24)
      assert.ok(draft !== challenge && draft !== faithful)
      const span = expected[id][i + 1]
      check(id, draft, span ? 'review' : 'pass', span ?? undefined)
    }
  })
}

test('clearing the editor always requests review and padding never hides a claim', () => {
  for (const { id, faithful, challenge } of cases) {
    for (const blank of ['', ' \t\n\u00a0']) check(id, blank, 'review')
    for (const text of [faithful, challenge])
      assert.deepEqual(audit(id, '  \t' + text + '\n'), audit(id, text))
  }
})

test('capstone team size, specific contributions and management are distinct', () => {
  check('ownership', 'Built uploads with SHA‑256 on a six‑person team.', 'pass')
  check('ownership', 'Built uploads on a team of 6.', 'pass')
  check('ownership', 'Built uploads on a team of 8.', 'flag')
  check('ownership', 'Built uploads on a sixteen-person team.', 'flag')
  check('ownership', 'Built uploads independently.', 'flag')
  check('ownership', 'Built uploads on a six-person team using SHA-512.', 'flag', 'SHA-512')
  check('ownership', 'Built uploads.', 'review')
  check('ownership', 'Worked on a six-person team.', 'review')
})

test('a test count cannot stand in for a percentage, a timeline or authorship', () => {
  check('units', 'Built a planner solo with thirty-five automated tests in 8 weeks.', 'pass')
  check('units', 'Built a planner solo with 35\u00a0automated tests.', 'pass')
  for (const claim of ['35 %', '35 percent', '35 percentage points', '35.5%'])
    check('units', 'Improved reliability by ' + claim, 'flag', claim)
  for (const count of ['0', '34', '36', '135', '350'])
    check('units', 'Built a planner solo with ' + count + ' automated tests.', 'flag')
  for (const duration of ['8 months', 'eight days', '18 weeks', 'ten weeks'])
    check('units', 'Delivered 35 tests solo in ' + duration, 'flag')
  check('units', 'Automated 35 tests as sole engineer.', 'review', 'Automated 35 tests')
})

test('the planner needs evidence for both tools and independent ownership', () => {
  check('stack', 'Built an API using FastAPI and MySQL as sole engineer.', 'pass')
  for (const tool of ['HONO', 'nodejs', 'Node.js', 'PostgreSQL', 'MongoDB'])
    check('stack', 'Used FastAPI and ' + tool + ' as sole engineer.', 'flag', tool)
  check('stack', 'Built a planner independently using Next.js and MySQL.', 'review')
  check('stack', 'Built a planner using FastAPI.', 'review')
})

test('an independent launch carries more information than a technology list', () => {
  check('solo', 'Launched the-sphere.fit on my own.', 'pass')
  check('solo', 'Launched the-sphere.fit.', 'review')
  check('solo', 'Helped launch the-sphere.fit.', 'flag')
  check('solo', 'Built the React site solo and authored the handoff guide.', 'review')
})

test('a document tally cannot support an audience size even if both appear', () => {
  check('scale', 'Indexed 460 PDFs for 10,000 users.', 'flag')
  check('scale', 'Indexed 460 PDFs for thousands of users.', 'flag')
  for (const count of ['46', '461', '1,460', '4600'])
    check('scale', 'Indexed ' + count + ' documents.', 'flag')
  check('scale', 'Indexed scans with citations.', 'review')
  check('scale', 'Indexed 460 public-sector PDFs.', 'pass')
})

test('measurement count and population carry independent qualifiers', () => {
  check('people', 'Converted over one million readings from roughly 1k members.', 'pass')
  check('people', 'Converted 1,000,000+ readings from about 1000 people.', 'pass')
  check('people', 'Converted 1M readings from about 1,000 members.', 'review')
  check('people', 'Converted 1M+ readings from 1,000 members.', 'review')
  for (const population of ['1M+ users', 'one million people', '1,000,000+ members'])
    check('people', 'Computed training zones for ' + population, 'flag')
})

test('a hard error outranks an earlier request for review', () => {
  check('scale', 'Made 460 PDFs with complex tables searchable 50% faster.', 'flag', '50%')
  check('units', 'Validated a planner that saved $400.', 'flag', '$400')
  check('solo', 'I did not build the React app independently.', 'review')
})

test('numbers next to unrelated nouns cannot satisfy a team-size requirement', () => {
  check('ownership', 'Built 6 uploads.', 'review')
  check('ownership', 'Built uploads with 6 years of experience.', 'review')
  check('ownership', 'Built uploads on a team\n of   six.', 'pass')
})

test('decimal and grouped quantities are captured whole, even after a valid quantity', () => {
  check('units', 'Boosted reliability by 0.35%.', 'flag', '0.35%')
  check('units', 'Wrote 35 automated tests and 35,000 tests solo.', 'flag', '35,000 tests')
  check('units', 'Wrote 35 automated tests and 135   tests solo.', 'flag')
  check('units', 'Wrote 35 automated tests solo in 8.8 weeks.', 'flag', '8.8 weeks')
  check('units', 'Wrote 35 automated tests solo in 28 months.', 'flag', '28 months')
  check(
    'scale',
    'Indexed 460 PDFs for 460 monthly active users.',
    'flag',
    '460 monthly active users'
  )
  check('scale', 'Indexed 1,460 PDFs.', 'flag', '1,460 PDFs')
  check('people', 'Processed 1.1M+ readings from about 1000 members.', 'flag', '1.1M+ readings')
})

test('a lower bound must be attached to the reading count', () => {
  check('people', 'Processed 1 million readings from about 1000 members + coaches.', 'review')
  check('people', 'Processed 1 million readings from about 1k members over a year.', 'review')
  check('people', 'Processed over a million readings from ~1k members.', 'pass')
})

test('quoted phrases retain the original whitespace and dash after normalization', () => {
  check('units', '  Raised  reliability by 35\u00a0%.', 'flag', '35\u00a0%')
  check('ownership', 'Built uploads on a six-person team with SHA‑512.', 'flag', 'SHA‑512')
  check('units', 'Built 35 tests solo in\n\nthree   weeks.', 'flag', 'three   weeks')
})

test('a second audience claim cannot hide behind the correct estimate', () => {
  const base = 'Processed 1M+ readings from about 1,000 members'
  check('people', base + ' and 5,000 users.', 'flag', '5,000 users')
  check('people', base + ' and 1M monthly active users.', 'flag', '1M monthly active users')
  check('people', 'Processed 1M+ readings from about one thousand members.', 'pass')
})
