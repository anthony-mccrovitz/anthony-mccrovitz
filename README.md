# Postgres or PostgreSQL?

**[Try the interactive demo](https://anthony-mccrovitz-search-demo.starry-fox-4350.chatgpt.site/)** · [TypeScript change](./search.ts) · [Playwright test](./careers-regression.mjs)

Keep PostgreSQL in the search box and toggle **Use Postgres alias**. The same two roles disappear and return without changing the query.

An independent, AI-assisted TypeScript demo by Anthony McCrovitz for a search issue on [Rezifi’s US careers page](https://rezifi.com/careers). Recorded December 29, 2026.

| Search | US roles observed | Local prototype |
| --- | ---: | ---: |
| Postgres | 2 | 2 |
| PostgreSQL | 0 | 2 |
| NoSQL | 0 | 0 |

The two matching roles were New Grad Software Engineer and New Grad AI Engineer. On desktop, the empty Rezifi result for PostgreSQL also showed listings at other companies. The counts above include only Rezifi jobs.

## Reproduce the comparison in ten seconds

With Node.js 24, run `node demo.mjs` in the unzipped folder. No installation or network access is needed. The table compares the [captured paths](./evidence/public-typing.json) with results computed by the current [TypeScript matcher](./search.ts).

Both postings disappeared at the Q in PostgreSQL, stayed absent at L and came back after two backspaces. The search field kept focus at both viewport widths.

## Reuse the Playwright test

[careers-regression.mjs](./careers-regression.mjs) exports a small Playwright interaction and a separate assertion. With a page already on the US careers view, run the following inside a test.

```js
import { captureTyping, verifyResults } from './careers-regression.mjs'

verifyResults(await captureTyping(page))
```

The test compares the paths and relative order of the two featured roles, including the intermediate query PostgreSQ. It checks that both paths were present at the start and that neither appears for NoSQL. The public captures use a settling interval and the visible result count. For an internal test, seed two stable examples, replace the two dated paths, and wait for the filter’s own completion signal. This avoids failures when openings expire.

## See the demo

Open **dist/Rezifi-demo.html** after running the build. It has no external runtime dependencies. Leave PostgreSQL in the input and switch “Use Postgres alias” off, then on. Compare the original captures or type a custom query in the prototype. Both switch positions run the independent matcher. The desktop and mobile images are static evidence. The local search runs on two title and skill fixtures.

## Proposed change

[search.ts](./search.ts) adds a second term to the search index when the skill label is Postgres. It leaves display text and user input alone. An exact alias avoids broadening every database term ending in SQL. The demo uses a simple prefix matcher to show the behavior. Integrating this into the real product would require checking its search index, normalization and highlighting rules.

A useful regression assertion compares the returned job IDs and order through each keystroke. Equal counts alone could conceal a different result set. NoSQL is a negative control for these two roles.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm test
npm run build
```

The build writes a standalone HTML file under dist. The ten tests run locally against the fixtures and [recorded results](./evidence/observations.json).

For the optional UI checks, use an installed Chromium via CHROMIUM_PATH or install Playwright’s browser with `npx playwright install chromium`. Then run `npm run check-ui`. This checks the standalone page offline at 320, 390 and 1280 pixels, then runs the same typing test against the local prototype at 390 and 1440 pixels. With FFmpeg installed, `node record.mjs` renders a 15-second walkthrough under recordings.

## Recheck the public result

Use the US section on the careers page. Search for Postgres, then PostgreSQL, then NoSQL. Switch back to Postgres to confirm the search recovers.

To repeat the focused typing check on the public page, run `npm run check:public` with Chromium installed. It records both viewport results under recordings/public-typing.json before checking them. A nonzero exit is expected while the alias issue persists. If the US view or either original posting is unavailable, treat the run as inconclusive. The public site can change independently of this project.

The optional `npm run capture` uses the public search box at 390 × 810 and 1440 × 940, saving fresh screenshots and JSON to recordings. It expects the US roles to be visible and stops if the software engineering role is absent. The original files under evidence stay unchanged. No account, upload or application submission is involved. The site and available roles may change.

This is an independent reproduction and proposed fix. It contains no Rezifi implementation code and makes no production changes.
