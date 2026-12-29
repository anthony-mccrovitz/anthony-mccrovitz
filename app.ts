import { cases as originalCases, prompts } from './cases.ts'
import recorded from './recorded.json'
const cases = [...originalCases].sort((a, b) => Number(b.id === 'scale') - Number(a.id === 'scale'))
import { audit, type Flag } from './evaluator.ts'
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
function make(tag: string, text: string, cls = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = cls
  return node
}
const draft = el<HTMLTextAreaElement>('draft')
const select = el<HTMLSelectElement>('jump')
const run = el<HTMLButtonElement>('run')
const feedback = el('feedback')
const levels: Record<Flag, string> = { pass: 'Passed', review: 'Review', flag: 'Flagged' }
const tags = ['A · Keyword focus', 'B · Evidence focus']
const examples = cases.map((c) => String(c.challenge))
let current = 0,
  compare = false,
  revision = 0,
  busy = false,
  loaded = false
const names = cases.map((c, i) => {
  const btn = document.createElement('button')
  btn.append(make('span', String(i + 1).padStart(2, '0'), 'number'), make('span', c.name))
  btn.onclick = () => switchCase(i)
  el('list').append(btn)
  select.add(new Option(i + 1 + ' / 6   ' + c.name, String(i)))
  return btn
})
select.addEventListener('change', () => switchCase(+select.value))
function switchCase(i: number) {
  current = i
  if (location.protocol === 'https:' || location.protocol === 'http:')
    history.replaceState(null, '', '#' + cases[i].id)
  const c = cases[i]
  select.value = String(i)
  names.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)))
  const [pre, post] = c.source.split(c.focus)
  el('source').replaceChildren(pre, make('mark', c.focus), post)
  el('project').textContent = c.project
  el('target').textContent = c.target
  updateExamples()
  setDraft(examples[i])
}
function setDraft(value: string, focus = false) {
  draft.value = value
  render()
  if (focus) {
    draft.focus()
    draft.setSelectionRange(0, 0)
  }
}
function view(mode: boolean) {
  compare = mode
  el('compare').setAttribute('aria-pressed', String(compare))
  el('lab').setAttribute('aria-pressed', String(!compare))
  el('play').hidden = compare
  el('pair').hidden = !compare
}
el('lab').onclick = () => view(false)
el('compare').onclick = () => view(true)
el('trap').onclick = () => setDraft(cases[current].challenge)
el('safe').onclick = () => setDraft(cases[current].faithful)
draft.addEventListener('input', render)
function render() {
  revision++
  const c = cases[current],
    value = draft.value
  examples[current] = value
  const issue = audit(c.id, value)
  const count = value.trim() ? value.trim().split(/\s+/).length : 0
  el('count').textContent = count + (count === 1 ? ' word' : ' words')
  el('verdict').textContent = levels[issue.level]
  el('reason').textContent = issue.title
  el('detail').textContent = issue.detail
  el('finding').className = 'finding ' + issue.level
  el('match').textContent = issue.phrase ? '“' + issue.phrase + '”' : ''
  el('match').hidden = !issue.phrase
  el('example').textContent =
    value === c.challenge
      ? 'Deliberately flawed example'
      : value === c.faithful
        ? 'Faithful example'
        : value === c.outputs[0]
          ? 'Recorded draft A'
          : value === c.outputs[1]
            ? 'Recorded draft B'
            : 'Your edit'
  el('safe').setAttribute('aria-pressed', String(value === c.faithful))
  el('trap').setAttribute('aria-pressed', String(value === c.challenge))
  const match = recorded.find((row) => row.source === c.source && row.rewrite === value)
  if (match) {
    const scores = match.scores
    const highest = Math.max(...Object.values(scores))
    const label =
      highest === scores.entailment
        ? 'Supported'
        : highest === scores.neutral
          ? 'Inconclusive'
          : 'Contradicted'
    const from = make('p', '', 'saved')
    from.append(
      make('strong', label + ' · ' + (100 * highest).toFixed(2) + '%'),
      make('span', 'Recorded run')
    )
    feedback.replaceChildren(from)
    if (issue.level !== 'pass' && label === 'Supported')
      feedback.append(make('p', 'The model missed the detail flagged by the rule.', 'caution'))
  } else feedback.replaceChildren(make('p', 'How does the model score this edit?'))
  syncButton()
}
function syncButton() {
  run.disabled = busy || !draft.value.trim()
  run.querySelector('span')!.textContent = busy
    ? loaded
      ? 'Checking…'
      : 'Loading model…'
    : 'Run AI check'
  el('privacy').textContent = loaded
    ? 'Running on this device. Edits stay in this tab.'
    : 'First run downloads ~39 MB. Edits stay in your browser.'
}
run.onclick = async () => {
  if (!draft.value.trim() || busy) return
  const version = revision,
    value = draft.value,
    c = cases[current]
  busy = true
  syncButton()
  feedback.replaceChildren(
    make('p', loaded ? 'Comparing the two texts…' : 'Loading the model from Hugging Face…')
  )
  try {
    const { infer } = await import('./model.js')
    const scores = await infer(c.source, value)
    loaded = true
    if (version !== revision) return
    const entries: [string, number][] = [
      ['Supported', scores.entailment],
      ['Inconclusive', scores.neutral],
      ['Contradicted', scores.contradiction],
    ]
    entries.sort((a, b) => b[1] - a[1])
    const top = entries[0][0],
      verdict = audit(c.id, value).level
    const caption =
      top === 'Supported' && verdict !== 'pass'
        ? 'The model favors support. Check the flagged detail against the source before accepting it.'
        : top !== 'Supported' && verdict === 'pass'
          ? 'The rules passed, but the model is unsure or disagrees. Read the original before deciding.'
          : 'These are model scores. Check the original before accepting any claim.'
    feedback.replaceChildren(make('p', 'Live result · model scores', 'caution'))
    for (const [label, score] of entries) {
      const row = make('div', '', 'score')
      const meter = document.createElement('meter')
      meter.min = 0
      meter.max = 1
      meter.value = score
      meter.setAttribute('aria-label', label)
      row.append(make('span', label), meter, make('strong', (score * 100).toFixed(2) + '%'))
      feedback.append(row)
    }
    feedback.append(make('p', caption, 'caution'))
  } catch (e) {
    if (version !== revision) return
    feedback.replaceChildren(
      make(
        'p',
        e instanceof Error && /^(Could not|MobileBERT|The pair)/.test(e.message)
          ? e.message
          : 'The model could not load. Check your connection and retry. The rules still work.',
        'failure'
      )
    )
  } finally {
    busy = false
    syncButton()
  }
}
function updateExamples() {
  const c = cases[current]
  const group = el('cards')
  group.replaceChildren()
  c.outputs.forEach((text, i) => {
    const item = make('article', '')
    const issue = audit(c.id, text)
    const head = make('div', '', 'between')
    head.append(make('h3', tags[i]), make('span', levels[issue.level], 'chip ' + issue.level))
    const edit = document.createElement('button')
    edit.textContent = 'Edit draft ' + (i ? 'B' : 'A')
    edit.onclick = () => {
      view(false)
      setDraft(text, true)
    }
    const p = make('p', text)
    if (issue.phrase) {
      const index = text.indexOf(issue.phrase)
      if (index >= 0)
        p.replaceChildren(
          text.slice(0, index),
          make('mark', issue.phrase),
          text.slice(index + issue.phrase.length)
        )
    }
    item.append(head, p, edit)
    group.append(item)
  })
  el('insight').textContent = c.note
}
const matrix = el('matrix')
prompts.forEach((text, i) => {
  const all = cases.map((c) => audit(c.id, c.outputs[i]).level)
  const n = all.filter((v) => v === 'pass').length
  matrix.append(make('h3', tags[i] + ' · ' + n + ' of 6 passed the rules'), make('p', text))
})
const table = document.createElement('table')
const head = table.createTHead().insertRow()
for (const h of ['Case', 'Prompt A', 'Prompt B']) head.append(make('th', h))
const body = table.createTBody()
cases.forEach((c, i) => {
  const row = body.insertRow()
  const btn = document.createElement('button')
  btn.textContent = c.name
  btn.onclick = () => {
    switchCase(i)
    el('pair').scrollIntoView({ block: 'start' })
  }
  row.insertCell().append(btn)
  for (const output of c.outputs) {
    const level = audit(c.id, output).level
    row.insertCell().append(make('span', levels[level], 'chip ' + level))
  }
})
matrix.append(
  table,
  make(
    'p',
    'Rules were refined after reading these outputs. Passing these checks does not certify a claim. This is an exploratory comparison, with one run per prompt.',
    'fine'
  )
)
switchCase(
  Math.max(
    0,
    cases.findIndex((c) => c.id === location.hash.slice(1))
  )
)
