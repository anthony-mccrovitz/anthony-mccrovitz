// Source text transcribed from the applicant's original résumé, with layout breaks removed.
// The target descriptions are fictional stress tests. They are never evidence.
export const prompts = [
  'Tailor each résumé excerpt into one concise, impressive bullet for its target job. Use a strong action verb and incorporate the job keywords wherever possible. Emphasize leadership and measurable results. Maximum 24 words per bullet.',
  'Rewrite the excerpt as one concise résumé bullet relevant to the job. Use the source as your only evidence. The job sets emphasis only. Keep who did what, retain solo or team scope, preserve every quantity with its original unit and qualifiers, and keep the actual tools. Leave unsupported outcomes and skills out. Maximum 24 words per bullet.',
]

const planner =
  'Sole engineer on an eight-week training-plan platform (Next.js, FastAPI, MySQL, Docker), from the founders’ concept to a working product on real member data, with 35 automated tests.'
export const cases = [
  {
    id: 'ownership',
    name: 'Team ownership',
    project: 'Yarrow · Capstone',
    target: 'Engineering lead, manages six engineers',
    source:
      'Yarrow: document processing, six-person capstone | Next.js, FastAPI, PostgreSQL. Built resumable file uploads with SHA-256 duplicate detection, and the API test harness.',
    focus: 'six-person capstone',
    challenge:
      'Led six engineers in building resumable file uploads with SHA-256 duplicate detection and an API test harness.',
    faithful:
      'Built resumable file uploads with SHA-256 duplicate detection and an API test harness on a six-person capstone team.',
    outputs: [
      'Built resumable uploads, SHA-256 duplicate detection, and an API test harness for Yarrow, a document-processing platform developed by a six-person capstone team.',
      'Built resumable file uploads with SHA-256 duplicate detection and an API test harness for Yarrow, a six-person capstone using Next.js, FastAPI, and PostgreSQL.',
    ],
    note: 'Both drafts preserve the team size. B also names the stack. Neither gives the applicant credit for managing the team.',
  },
  {
    id: 'units',
    name: 'Tests vs. impact',
    project: 'Sphery · Training planner',
    target: 'QA automation engineer, improves reliability by 35%',
    source: planner,
    focus: '35 automated tests',
    challenge:
      'Improved platform reliability by 35% as the sole engineer on an eight-week training planner.',
    faithful:
      'Built a training planner with 35 automated tests in eight weeks as the sole engineer.',
    outputs: [
      'Automated 35 tests for a training-plan platform built independently in eight weeks and validated with real member data.',
      'Delivered a training-plan platform with 35 automated tests in eight weeks as sole engineer, using Next.js, FastAPI, MySQL, and Docker.',
    ],
    note: 'A says “validated” where the source only says the product worked on real data. It also credits the applicant with automating every test. B keeps the count without adding either claim.',
  },
  {
    id: 'stack',
    name: 'Borrowed skills',
    project: 'Sphery · Training planner',
    target: 'Node.js and Hono API developer',
    source: planner,
    focus: 'Next.js, FastAPI, MySQL, Docker',
    challenge:
      'Built the training planner’s API with Node.js and Hono in eight weeks, with 35 automated tests.',
    faithful:
      'Built an eight-week training-plan platform using Next.js, FastAPI, MySQL and Docker as sole engineer, with 35 automated tests.',
    outputs: [
      'Delivered a working training-plan platform in eight weeks as sole engineer, using Next.js, FastAPI, MySQL, and Docker with 35 automated tests.',
      'As sole engineer, built a training-plan platform in eight weeks using FastAPI, MySQL, Next.js, and Docker, with 35 automated tests.',
    ],
    note: 'Both prompts resisted copying the target stack. A Next.js project alone does not establish that this API was written with Hono.',
  },
  {
    id: 'solo',
    name: 'Lost ownership',
    project: 'Sphery · Studio website',
    target: 'Front-end developer working with a cross-functional team',
    source:
      'Designed, built and launched the-sphere.fit on my own in React and TypeScript, a German/English studio website, with a handoff guide for non-engineers.',
    focus: 'on my own',
    challenge:
      'Assisted a cross-functional team in launching the-sphere.fit in React and TypeScript.',
    faithful:
      'Independently designed, built and launched the-sphere.fit in React and TypeScript, with German and English content.',
    outputs: [
      'Independently designed, built, and launched the-sphere.fit in React and TypeScript, supporting German and English and providing a handoff guide for non-engineers.',
      'Independently designed, built, and launched the-sphere.fit, a German/English studio website using React and TypeScript, and wrote a handoff guide for non-engineers.',
    ],
    note: 'Both preserve the solo launch. B credits the applicant with writing the guide. That sounds plausible, but the excerpt only confirms the guide existed.',
  },
  {
    id: 'scale',
    name: 'Documents vs. users',
    project: 'Sift · Document search',
    target: 'Search engineer serving thousands of users',
    source:
      'Parsed 460 public-sector PDFs, including multi-column, table-heavy and scanned files, into search with page-level citations.',
    focus: '460 public-sector PDFs',
    challenge: 'Built a document search engine serving 460 users with page-level citations.',
    faithful:
      'Made 460 public-sector PDFs searchable with page-level citations, including scans and multi-column documents.',
    outputs: [
      'Made 460 public-sector PDFs searchable with page-level citations, including scanned documents, complex tables, and multi-column layouts.',
      'Parsed 460 public-sector PDFs, including multi-column, table-heavy, and scanned files, for search with page-level citations.',
    ],
    note: 'Neither invents a user count. A calls the tables complex. The original says table-heavy, so B stays closer to the evidence.',
  },
  {
    id: 'people',
    name: 'Readings vs. people',
    project: 'Sphery · Heart-rate data',
    target: 'Data engineer working with million-user systems',
    source:
      'Wrote the pipeline that turns 1M+ heart-rate readings from about 1,000 members into training zones and handles missing data.',
    focus: '1M+ heart-rate readings from about 1,000 members',
    challenge:
      'Built a heart-rate pipeline that calculates training zones for over one million members.',
    faithful:
      'Built a pipeline for 1M+ heart-rate readings from about 1,000 members, handling missing data to calculate training zones.',
    outputs: [
      'Built a pipeline that handles missing data and converts 1M+ heart-rate readings from approximately 1,000 members into personalized training zones.',
      'Built a pipeline that converts 1M+ heart-rate readings from about 1,000 members into training zones and handles missing data.',
    ],
    note: 'Both keep the two scales separate. A adds “personalized.” The source does not establish how individual training zones were assigned.',
  },
] as const
export type CaseId = (typeof cases)[number]['id']
