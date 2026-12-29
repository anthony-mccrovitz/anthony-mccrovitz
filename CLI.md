# Compare two résumé prompts

Use Node.js 24.2 or later. The CLI uses built-in Node APIs and reads the same six cases and rule checks as the demo. No package installation is required for the CLI.

## Replay the saved examples

```sh
node scripts/eval.mjs > replay.json
```

The default mode makes no requests, even if credentials are present. Inspect `inputs` for the sources and fictional targets. Each entry in `runs` contains the exact prompt, counts by finding level and six rewrites keyed by case ID. Compare the two findings for a single ID against the original source. A pass means the current rules found no issue. Read both drafts before drawing conclusions about a prompt.

## Generate fresh rewrites (optional, paid)

Set `OPENAI_API_KEY` and `OPENAI_MODEL` privately in your shell. Choose a model supporting structured outputs via the OpenAI Responses API. Run only when you intend to send the six public source excerpts and targets to OpenAI and incur usage charges.

```sh
node scripts/eval.mjs --live > fresh.json
```

This sends two sequential requests, one per prompt. Each request includes the same six inputs with case IDs. The CLI requests a structured object with one rewrite per ID and sets `store` to false. It keeps example answers, challenge cases and audit rules local. The JSON identifies the mode and the requested model. A refusal, incomplete answer, invalid case set or network error stops the run without automatic retries. A completed request may still incur charges if the other fails.

## Check the runner

```sh
node --test tests/cli.test.mjs
```

These tests exercise offline replay, opt-in checks, request construction, answer alignment, scoring and failure handling with mocked responses. They do not contact OpenAI. The live path has only been tested against mocks.
