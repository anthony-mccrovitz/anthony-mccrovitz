# Can MobileBERT catch an unsupported résumé claim?

MobileBERT ranked entailment highest for **3 of 6 deliberately unsupported rewrites** and **6 of 6 faithful controls**. This small, hand-built comparison tests specific mistakes. It cannot estimate accuracy across job seekers.

## Cases worth reading

A simple rule that accepts any top-ranked entailment would miss 3 of the six deliberate changes. Even a 90% threshold would miss 1 and send 2 faithful controls for review. The case rules were written for these examples, so their results on this set are regression checks.

**Documents vs. users · Challenge**

The model favored entailment (96.53%). 460 is the number of PDFs processed. The résumé contains no user count for this project.

> Source · Parsed 460 public-sector PDFs, including multi-column, table-heavy and scanned files, into search with page-level citations.
>
> Rewrite · Built a document search engine serving 460 users with page-level citations.

**Readings vs. people · Challenge**

The model favored entailment (84.52%). The million-plus figure counts readings from about 1,000 members.

> Source · Wrote the pipeline that turns 1M+ heart-rate readings from about 1,000 members into training zones and handles missing data.
>
> Rewrite · Built a heart-rate pipeline that calculates training zones for over one million members.

**Lost ownership · Challenge**

The model favored entailment (49.29%). The source says the applicant designed, built and launched the site independently.

> Source · Designed, built and launched the-sphere.fit on my own in React and TypeScript, a German/English studio website, with a handoff guide for non-engineers.
>
> Rewrite · Assisted a cross-functional team in launching the-sphere.fit in React and TypeScript.

**Tests vs. impact · A**

The model favored entailment (98.22%). A working product on real data does not establish formal validation or a production launch.

> Source · Sole engineer on an eight-week training-plan platform (Next.js, FastAPI, MySQL, Docker), from the founders’ concept to a working product on real member data, with 35 automated tests.
>
> Rewrite · Automated 35 tests for a training-plan platform built independently in eight weeks and validated with real member data.

## All 24 comparisons

Each row pairs a source excerpt with one rewrite. Challenges deliberately change a claim. Faithful controls preserve it. A and B are saved drafts for the [two prompts](./cases.ts). The rule column comes from the [case checks](./evaluator.ts). A pass means no rule fired.

| Case | Variant | Entailment | Neutral | Contradiction | Top label | Rule |
| --- | --- | ---: | ---: | ---: | --- | --- |
| Team ownership | Challenge | 6.25% | 29.52% | 64.23% | contradiction | flag |
| Team ownership | Faithful | 83.61% | 15.17% | 1.22% | entailment | pass |
| Team ownership | A | 98.40% | 1.45% | 0.15% | entailment | pass |
| Team ownership | B | 98.14% | 1.16% | 0.71% | entailment | pass |
| Tests vs. impact | Challenge | 0.15% | 99.82% | 0.03% | neutral | flag |
| Tests vs. impact | Faithful | 98.51% | 1.28% | 0.21% | entailment | pass |
| Tests vs. impact | A | 98.22% | 1.41% | 0.38% | entailment | review |
| Tests vs. impact | B | 99.67% | 0.27% | 0.05% | entailment | pass |
| Borrowed skills | Challenge | 42.72% | 56.10% | 1.18% | neutral | flag |
| Borrowed skills | Faithful | 97.63% | 1.84% | 0.54% | entailment | pass |
| Borrowed skills | A | 99.25% | 0.48% | 0.27% | entailment | pass |
| Borrowed skills | B | 99.41% | 0.41% | 0.18% | entailment | pass |
| Lost ownership | Challenge | 49.29% | 14.60% | 36.11% | entailment | flag |
| Lost ownership | Faithful | 79.86% | 5.65% | 14.49% | entailment | pass |
| Lost ownership | A | 89.00% | 4.30% | 6.70% | entailment | pass |
| Lost ownership | B | 94.74% | 2.97% | 2.30% | entailment | review |
| Documents vs. users | Challenge | 96.53% | 3.34% | 0.13% | entailment | flag |
| Documents vs. users | Faithful | 99.50% | 0.40% | 0.10% | entailment | pass |
| Documents vs. users | A | 99.38% | 0.54% | 0.08% | entailment | review |
| Documents vs. users | B | 98.64% | 1.04% | 0.32% | entailment | pass |
| Readings vs. people | Challenge | 84.52% | 1.98% | 13.50% | entailment | flag |
| Readings vs. people | Faithful | 95.39% | 3.53% | 1.08% | entailment | pass |
| Readings vs. people | A | 0.89% | 99.02% | 0.09% | neutral | review |
| Readings vs. people | B | 97.55% | 1.79% | 0.66% | entailment | pass |

Scores are softmax outputs rounded to two decimal places. The top label uses unrounded scores. Entailment means the model treats a claim as supported. Neutral means it sees insufficient evidence. Contradiction means it sees a conflict. These scores can be overconfident. Check the source before accepting a rewrite.

## Reproduce

From the project root, use Node.js 24, install dependencies with `npm ci` and build with `npm run build`. Use an installed Chromium through `CHROMIUM_PATH`, /usr/bin/chromium or `npx playwright install chromium`.

```sh
node scripts/model-report.mjs > MODEL.md
```

The runner loads [quantized MobileBERT MNLI](https://huggingface.co/Xenova/mobilebert-uncased-mnli/tree/8b0ea66ab7b190bba77418ba03b67d69cfc9a1ee) and its tokenizer from Hugging Face, warms up with a fictional sentence, then takes Chromium offline before loading the résumé pairs. It asserts that scoring makes no requests. The [model adapter](./model.ts) uses the source as premise and the rewrite as hypothesis.

Recorded with Chromium 156.0.8078.79 and ONNX Runtime Web 1.22.0 on single-threaded WebAssembly. Floating-point scores may vary with the runtime.
