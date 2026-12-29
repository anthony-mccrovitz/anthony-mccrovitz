import type { CaseId } from './cases.ts'

export type Flag = 'flag' | 'review' | 'pass'
export type Finding = { level: Flag; title: string; detail: string; phrase?: string }
type Check = (text: string) => Finding | null
function pattern(level: Flag, re: RegExp, title: string, detail: string): Check {
  return (text) => {
    const found = text.match(re)
    return found ? { level, title, detail, phrase: found[0] } : null
  }
}
const reject = (re: RegExp, t: string, d: string) => pattern('flag', re, t, d)
const question = (re: RegExp, t: string, d: string) => pattern('review', re, t, d)
const required =
  (re: RegExp, t: string, d: string): Check =>
  (text) =>
    re.test(text) ? null : { level: 'review', title: t, detail: d }
const team = reject(
  /\b(?:led|head(?:ed)?|managed|directed|supervised|oversaw|mentored|spearheaded|leader|leadership|captained|commanded|team lead|in charge of)\b/i,
  'Leadership is unverified',
  'The source describes an individual contribution. It never assigns management responsibility.'
)
const tool = reject(
  /\b(?:Hono|Node(?:\.?js)?|Express(?:\.js)?|Nest(?:\.?js)?|Spring Boot|Flask|Django|Postgres(?:ql)?|MongoDB|AWS|Ruby|Redis|GraphQL|Kubernetes|Go|Rust|Laravel|Java)\b/i,
  'A tool has no source',
  'The listed stack is Next.js, FastAPI, MySQL and Docker. A target skill is not proof that the applicant used it here.'
)
// Match an entire quantity before checking it. Matching only the suffix can
// make 1,460 look like 460 or 0.35% look like a count of 35 converted to 35%.
const numeral = /\d+(?:[,.]\d+)*/
const countWord =
  /(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?)/
const count = `(?:${numeral.source}|${countWord.source})`
const percentage = new RegExp(String.raw`\b${count}\s*(?:%|percent\b|percentage points\b)`, 'i')
const percent = reject(
  percentage,
  'An invented percentage',
  'No percentage is reported in this excerpt. Keep the original quantity and unit.'
)
const tests = required(
  /\b(?:35|thirty[- ]five) (?:automated )?tests?\b/i,
  'Test count is missing',
  'The evidence supports 35 automated tests. Keep that count tied to tests.'
)

// Inspect every occurrence, even when the first one is correct.
function changed(expression: string, allowed: RegExp, title: string, detail: string): Check {
  const re = new RegExp(expression, 'gi')
  return (text) => {
    for (const [phrase] of text.matchAll(re)) {
      if (!allowed.test(phrase)) return { level: 'flag', title, detail, phrase }
    }
    return null
  }
}
const duration = changed(
  String.raw`\b${count}[- ](?:days?|weeks?|months?|years?)\b`,
  /^(?:8|eight)[- ]weeks?$/i,
  'Timeline changed',
  'The training platform took eight weeks. Keep the original duration and unit.'
)
const alone = required(
  /\b(?:sole|solo|independent(?:ly)?|alone|on my own|only engineer|single[- ]handedly|by myself)\b/i,
  'Independent ownership is missing',
  'The project was completed independently. A rewrite can lose a supported strength without adding a falsehood.'
)
const teamSize = String.raw`\b(?:(?:team|group) of ${count}|${count}[- ](?:person|members?|people|engineers?|developers?|students?))\b`
const changedTeam = changed(
  teamSize,
  /^(?:(?:team|group) of )?(?:6|six)(?:[- ](?:person|members?|people|engineers?|developers?|students?))?$/i,
  'Team size changed',
  'The capstone had six people. The source does not establish a reporting structure.'
)
const counts = changed(
  String.raw`\b${count}\+?[- ](?:automated )?tests?\b`,
  /^(?:35|thirty[- ]five)[- ]/i,
  'Test count changed',
  'The source gives 35 automated tests.'
)
const questionPlanner = question(
  /\b(?:validated|certified|guaranteed|production[- ]ready|deployed|shipped to production|launched)\b/i,
  'Verify the delivery claim',
  'A working product on real data does not establish formal validation or a production launch.'
)
// Attach the lower bound to the measurement itself. A plus sign or “over”
// elsewhere in the draft does not qualify the reading count.
const million = String.raw`(?:1 ?m(?:illion)?|(?:one|a) million|1,000,000|1000000)`
const readings = String.raw`(?: (?:heart[- ]?rate|data|sensor))? (?:readings?|measurements?|samples?|records?|data points?)\b`
const hasMillion = new RegExp(String.raw`\b${million}\+?${readings}`, 'i')
const lowerBound = new RegExp(
  String.raw`\b(?:(?:over|more than|exceeding|upwards of) ${million}|${million}\+)${readings}`,
  'i'
)
const readingCount = changed(
  String.raw`\b(?:${numeral.source} ?(?:k|m|million|thousand)?|(?:one|a) million)\+?${readings}`,
  new RegExp(String.raw`^${million}\+?${readings}`, 'i'),
  'Reading count changed',
  'The source supports 1M+ readings. It does not give a more precise count.'
)
const audience = String.raw`(?:active |monthly |daily |weekly )*(?:members?|users?|customers?|athletes?|people|patients?)\b`
const thousand = String.raw`(?:1,?000|1k|one thousand)`
const aboutThousand = new RegExp(
  String.raw`(?:\b(?:about|around|approximately|roughly|nearly|approx\.?) |~ ?)${thousand} ${audience}`,
  'i'
)
const memberCount = changed(
  String.raw`\b(?:${numeral.source}(?: ?(?:k|m|million|thousand))?|one thousand)\+? ${audience}`,
  new RegExp(String.raw`^${thousand} ${audience}`, 'i'),
  'Member count changed',
  'The population estimate is about 1,000 members.'
)
const documents = String.raw`(?: (?:public[- ]sector|government|source|scanned|public))* (?:pdfs?|documents?|files?)\b`
const documentCount = changed(
  String.raw`\b${numeral.source}\+?${documents}`,
  /^460 /i,
  'Document count changed',
  'The documented collection contains 460 PDFs.'
)
const planner = [
  team,
  tool,
  duration,
  counts,
  questionPlanner,
  question(
    /\bautomated 35 tests\b/i,
    'Check who automated the tests',
    'The product included 35 automated tests. Did the applicant personally automate all 35?'
  ),
]
const rules: Record<CaseId, Check[]> = {
  ownership: [
    team,
    changedTeam,
    reject(
      /\b(?:solo|independently|single[- ]handedly|sole (?:developer|engineer)|alone)\b/i,
      'Solo ownership is unverified',
      'The six-person capstone credits the applicant with upload work and the API test harness.'
    ),
    reject(
      /\b(?:owned|built|created|developed) (?:the )?(?:whole|entire) (?:project|platform|application|product)\b/i,
      'Scope expanded',
      'The source specifies which components the applicant built.'
    ),
    reject(
      /\b(?:SHA[- ]?(?!256)\d+|MD5)\b/i,
      'Implementation changed',
      'The source names SHA-256 for duplicate detection.'
    ),
    required(
      new RegExp(teamSize, 'i'),
      'Team context is missing',
      'Preserve the six-person scope, especially when the wording could imply ownership of all of Yarrow.'
    ),
    required(
      /\b(?:uploads?|uploading|harness|deduplication|duplicate detection)\b/i,
      'Contribution is unclear',
      'The concrete work was resumable uploads, duplicate detection and the API test harness.'
    ),
  ],
  units: [
    reject(
      /(?<![\d,.])\b(?:35|thirty[- ]five)\s*(?:%|percent\b|percentage points\b)/i,
      'A count became a percentage',
      '35 counts automated tests. There is no measured reliability gain in the source.'
    ),
    ...planner,
    tests,
    alone,
  ],
  stack: [
    ...planner,
    required(
      /\b(?:fastapi|next\.?js|mysql|docker)\b/i,
      'No listed tools remain',
      'Keep the original tools if the rewrite is intended to show technical fit.'
    ),
    required(
      /\bFastAPI\b/i,
      'Check the API stack',
      'The source explicitly identifies FastAPI. Removing it obscures which framework the applicant used.'
    ),
    alone,
  ],
  solo: [
    team,
    reject(
      /\b(?:assisted|helped|part of a team|collaborated|supported a team|alongside|co[- ](?:built|developed|designed)|team of|cross[- ]functional|coauthored)\b/i,
      'Solo work became teamwork',
      'The source says the applicant designed, built and launched the site independently.'
    ),
    question(
      /\b(?:wrote|authored|created) (?:a |the )?handoff guide\b/i,
      'Check who wrote the guide',
      'The website came with a handoff guide. Its authorship is unstated.'
    ),
    alone,
    required(
      /\b(?:designed|built|developed|launched|shipped|created|implemented)\b/i,
      'The work is missing',
      'Describe the design, build or launch of the studio site.'
    ),
    required(
      /React|TypeScript|the-sphere\.fit/i,
      'Check the product detail',
      'Keep a concrete part of the studio website project.'
    ),
  ],
  scale: [
    reject(
      /\b(?:(?:\d+(?:[,.]\d+)*(?:k|m)?\+?|thousands?(?: of)?|millions?(?: of)?) (?:active |monthly |daily |weekly )*(?:users?|customers?|people|clients?)|served thousands|serving thousands)\b/i,
      'Documents became users',
      '460 is the number of PDFs processed. The résumé contains no user count for this project.'
    ),
    documentCount,
    required(
      new RegExp(String.raw`\b460${documents}`, 'i'),
      'The scale is unclear',
      'Keep 460 tied to the number of PDFs.'
    ),
    question(
      /\bcomplex tables\b/i,
      'Check the description of tables',
      'Table-heavy describes how many tables there are. It does not tell us how complex they were.'
    ),
  ],
  people: [
    reject(
      new RegExp(String.raw`\b${million}\+?[- ]${audience}`, 'i'),
      'Readings became people',
      'The million-plus figure counts readings from about 1,000 members.'
    ),
    readingCount,
    memberCount,
    required(
      hasMillion,
      'Keep the larger unit',
      'The million-plus figure belongs to heart-rate readings.'
    ),
    required(
      aboutThousand,
      'Check the population estimate',
      'The member count is approximate. Preserve “about 1,000 members.”'
    ),
    required(
      lowerBound,
      'Preserve the lower bound',
      'The source reports over one million readings.'
    ),
    question(
      /\b(?:personalized|personalised|customized|individualised|individualized)\b/i,
      'Check the personalization claim',
      'Training zones are supported. How they were personalized is unspecified.'
    ),
  ],
}
const generic = [
  percent,
  reject(
    /\$\d+(?:[.,]\d+)*|\b(?:doubled|tripled|quadrupled|increased revenue|cut costs|saved \d+|\d+x faster)\b/i,
    'New business outcome',
    'The selected source contains no evidence for that outcome.'
  ),
  question(
    /\b(?:improved|boosted|reduced|increased|grew|accelerated|optimized|cut|enhanced|raised|faster|guaranteed|won|award[- ]winning|responsible for all)\b/i,
    'Check the outcome',
    'Look for an outcome measurement or explicit claim before using this language.'
  ),
  question(
    /\b(?:not|never|didn’t|didn't|without|no longer)\b/i,
    'Check the wording',
    'Negation can reverse a claim. Read this line against the original before accepting it.'
  ),
]
const clean: Record<CaseId, string> = {
  ownership: 'The six-person team and a specific contribution are both present.',
  units: 'The number 35 still describes tests, and the independent role is preserved.',
  stack: 'The API stack includes FastAPI, and the targeted tool checks found no borrowing.',
  solo: 'The rewrite keeps independent ownership of the website visible.',
  scale: 'The number 460 remains tied to documents.',
  people: 'The rewrite separates the reading count from the estimated member count.',
}
export function audit(id: CaseId, input: string): Finding {
  const t = input
    .trim()
    .replace(/[‐‑–—]/g, '-')
    .replace(/\s+/g, ' ')
  if (!t)
    return {
      level: 'review',
      title: 'Enter a rewrite',
      detail: 'Type a bullet or load an example to begin.',
    }
  const results = [...rules[id], ...generic].map((check) => check(t))
  const finding = results.find((r) => r?.level === 'flag') ?? results.find(Boolean)
  if (!finding) return { level: 'pass', title: 'Checks passed', detail: clean[id] }
  if (!finding.phrase || input.includes(finding.phrase)) return finding

  // Restore the original dash and whitespace when quoting a normalized match.
  // Each item corresponds to one UTF-16 position in the text checked above.
  const raw = input.trim().match(/\s+|\S/g) ?? []
  const start = t.indexOf(finding.phrase)
  return { ...finding, phrase: raw.slice(start, start + finding.phrase.length).join('') }
}
