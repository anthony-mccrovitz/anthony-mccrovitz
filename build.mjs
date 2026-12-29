import { readFileSync, writeFileSync } from 'node:fs'
const read = (file) => readFileSync(file, 'utf8')
const observed = JSON.parse(read('evidence/observations.json'))
const photos = {}
for (const { width, query } of observed.runs) {
  if (['Postgres', 'PostgreSQL', 'NoSQL'].includes(query)) {
    const id = width + '-' + query
    photos[id] = 'data:image/png;base64,' + readFileSync('evidence/' + id + '.png', 'base64')
  }
}
const code = read('search.ts').match(/function skillTerms\([\s\S]*?\n}/)[0]
const js = read('dist/search.js').replace(/^export /gm, '')
writeFileSync(
  'dist/Rezifi-demo.html',
  read('template.html')
    .replace('/* SEARCH MODULE */', () => js)
    .replace('__CAPTURES__', () => JSON.stringify(photos))
    .replace('__OBSERVATIONS__', () => JSON.stringify(observed.runs))
    .replace('/* TYPESCRIPT */', () => code)
)
