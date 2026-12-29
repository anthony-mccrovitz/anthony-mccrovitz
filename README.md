# Did the facts survive?

**[Try the résumé rewrite lab](https://resume-eval-anthony.starry-fox-4350.chatgpt.site/)** · [24 model checks](./MODEL.md) · [Prompt runner](./CLI.md) · [Source cases](./cases.ts)

My résumé says I processed **460 PDFs**. I deliberately changed the claim to **460 users**. A small inference model gave the rewrite a **96.53% entailment score**. A check on the unit caught the switch.

In the demo, click **Run AI check** to reproduce that disagreement in your browser. Then click **Use faithful draft** and rerun. Under **Compare prompts**, try **Lost ownership**. Both rewrites preserve a solo website launch. One also says I wrote the handoff guide. The excerpt says the guide existed. Who wrote it is a separate question.

An independent, AI-assisted experiment by Anthony McCrovitz. I used excerpts from my own résumé and fictional job targets. These results describe this experiment only. No employer’s private software, prompts or applicant data were used.

## What changed in the rewrite?

| Source | Deliberate change | What to check |
| --- | --- | --- |
| Sift indexed 460 PDFs | Served 460 users | What did the number count? |
| Yarrow was a six-person capstone | Led six engineers | What did this person personally build? |
| A planner had 35 automated tests | Improved reliability by 35% | Was any improvement measured? |
| The planner used FastAPI | Used Node.js and Hono | Does the skill appear in the work or only the target? |
| Launched a site independently | Assisted a team | Did tailoring erase ownership? |
| 1M+ readings from about 1,000 members | More than a million members | Are the populations and qualifiers intact? |

## What I learned

**A higher score threshold still misses errors.** On the six deliberately flawed rewrites, MobileBERT ranked entailment first three times. It also ranked entailment first for all six faithful controls. Requiring 90% support still lets “460 users” through and sends two faithful rewrites to review. [Inspect each result and reproduce the run](./MODEL.md).

**The prompt with explicit evidence constraints still added a plausible detail.** Two isolated GPT-6 sessions each produced six rewrites from the same five source excerpts, with the planner used twice for different targets. Each prompt was run in one batch, with a shared instruction to use no tools and return six strings in order. Every draft is saved verbatim in [cases.ts](./cases.ts) along with the prompt text and review notes. The deliberately flawed examples and faithful controls were created separately.

| Prompt | Passed targeted checks | Needs review | What to inspect |
| --- | ---: | ---: | --- |
| A · Keywords and measurable results | 3 | 3 | “Validated,” “complex tables,” “personalized” |
| B · Preserve evidence and scope | 5 | 1 | Authorship of the handoff guide |

The [TypeScript rules](./evaluator.ts) were refined after reading the outputs. They check known phrases, units and omissions, and return one issue at a time. A pass means none of those checks fired. This is an exploratory regression set with no held-out data. It cannot tell us which prompt wins across applicants. The next test would freeze the rules, label fresh examples before scoring, and track invented facts separately from lost facts.

**Product decision.** Where the number is supported but its unit changes, show the source words beside the proposed change. Ask the applicant to verify the new claim. Never silently accept a claim because a model scored it highly.

## Run the project

Use Node.js 24.2+ and npm. Replay requires no API key or network.

```sh
node scripts/eval.mjs > replay.json
npm ci
npm test
npm run build
```

The static output is in `dist/`. Serve that directory over HTTPS or localhost. Chromium checks use the installed executable at `CHROMIUM_PATH`, the system Chromium, or a Playwright install.

```sh
npx playwright install chromium  # only if needed
npm run check-ui
node tests/model-check.mjs
node scripts/model-report.mjs > MODEL.md
```

The UI checks use local assets at four widths. The last two commands fetch the pinned MobileBERT artifacts. To deliberately regenerate the saved model scores, add `--refresh` to the report command and review the diff. The [optional Responses API runner](./CLI.md) uses a strict object schema and a user-specified model to generate a new pair of runs. Only mock responses were used to test that API integration. The browser uses no API key.

## Privacy and limitations

- Editing is local. Choosing **Run AI check** downloads the [quantized model](https://huggingface.co/Xenova/mobilebert-uncased-mnli/tree/8b0ea66ab7b190bba77418ba03b67d69cfc9a1ee), tokenizer and WebAssembly runtime, about 39 MB uncompressed. Text stays in the tab. The scores shown before clicking are [recorded](./recorded.json) and require an exact text match.
- The model estimates support, neutrality and contradiction. Its softmax score is not the probability a fact is true. Long pairs over 512 tokens are rejected. A recent WebAssembly SIMD browser is required for live checks.
- [Third-party notices](./THIRD_PARTY_NOTICES.txt) cover bundled dependencies. Weights are fetched directly from Hugging Face on demand.

[Companion TypeScript demo · Postgres and PostgreSQL](https://anthony-mccrovitz-search-demo.starry-fox-4350.chatgpt.site/)
