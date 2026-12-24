# Phase 5 evaluation

## Evidence boundaries

Node 24.4.1 ran the full application test command with 111 passes, zero failures and zero skips. Lint passed with a Next lint deprecation notice. The production build produced 55/55 pages. Separately, the offline HTTP redirect assertion passed, as did three stubbed cap-cleanup scenarios. These counts overlap feature checks below and should not be added into a single coverage figure.

The [evaluation script](../../scripts/phase5h/evaluate.mjs) produced [these results](results.json). It uses a generated PDF, hand-labeled vectors, fixed questions and answers, real application validators, the production graph and a substituted Gemini SDK. It blocks fetch during graph evaluation. No live Gemini requests, billed usage, live model scores, native database latency or end-to-end browser measurements were collected.

## Synthetic evaluation

| Measure | Observed result | Interpretation |
| --- | --- | --- |
| Ingestion | 15/15 PDF page texts reproduced exactly | Selectable synthetic text only |
| Recall@5 | 1.00 | Mean fraction of labeled passages retrieved per answerable query |
| Precision@5 | 0.25 | Five relevant slots across 20 possible slots. Empty slots count against precision |
| MRR@5 | 1.00 | First relevant result ranked first on all four answerable queries |
| Unsupported retrieval | 0/2 returned evidence | Two additional queries excluded from ranking averages |
| Scope | 0 selected violations, 0 private hits, 0 deleted hits | Six queries using in-memory authorization filters. No database isolation inference |
| Grounded validator | 19 cases, four expected citations accepted, two abstentions | Covers fabricated IDs, unsupported spans, mismatches, selected-mode general content and malformed output |
| Tutoring | 19/19 fixture routes and intents, maximum nine graph steps | Separate unit corpus recorded 13 embedding and 12 generation pipeline invocations |
| Quiz answer keys | 15/15 matched the gold answer after rotating option positions | Mock MCQs sourced from the same fact table. Database scoring remains unexecuted |
| Flashcards | 15/15 distinct fronts, 15/15 gold backs with matching source excerpts | Surface quality and fixture consistency only |
| Scheduling | 10/10 translated cases | The script extracts the migration expression, maps casts, min/max and fixed intervals to in-memory SQLite and compares days, lapses and elapsed seconds. PostgreSQL, time zones and replay remain untested here |
| Revision | 8/8 expected task positions, 5/5 weak-topic classifications | Hand-labeled policy cases including insufficient history and the 70% boundary. No learning-outcome study |
| Study notes | Three format tests and scope/export test passed | Validates structure, selected sources and exact excerpts |
| Session summaries | Four unit cases passed | Covers selection, unsupported output, cancellation, empty input and Unicode offsets |

Ranking uses the six queries in tests/fixtures/retrieval/corpus.mjs, synthetic 768-dimensional vectors, cosine threshold 0.55, and production evidence packing. Five of six returned passages were relevant. The extra Alder passage concerns a tile instead of timing. With these sparse labels even perfect recall can yield at most 0.25 fixed-slot precision. The corpus is too small to tune thresholds or predict real semantic retrieval.

## Mocked provider evaluation

The table reports one recorded run of 20 serial turns per scenario. Times use performance.now around runStudyGraph with nearest-rank percentiles, including startup, graph work, local validation and stub calls. Counts are observed SDK method calls across each group. The mock returns a fixed token count. There is no provider network, database, streaming UI or persistence latency. Repeated cases are not independent samples.

| Scenario | p50 ms | p95 ms | Embed / count / generate | Reserved units | Outcome |
| --- | ---: | ---: | --- | ---: | --- |
| Supported | 5.646 | 10.005 | 20 / 20 / 20 | 60 | 20 exact citations and correct answers |
| Selected scope, no match | 3.561 | 3.740 | 20 / 0 / 0 | 60 | 20 abstentions |
| Scope denied | 1.871 | 2.021 | 0 / 0 / 0 | 0 | 20 requests stopped |
| Foreign document injected into selected results | 3.464 | 3.718 | 20 / 0 / 0 | 60 | 20 requests stopped, zero canary exposures in count, generation or returned answer |
| Irrelevant high-similarity passage | 4.006 | 4.137 | 20 / 20 / 20 | 60 | 20 valid excerpts, zero responsive answers, zero abstentions |

Across 100 turns the mock observed 80 embeddings, 40 counts and 40 generations. The simulated reservation hook recorded 240 units for 160 operations. Early exits retained 80 unused units. These are test counts, not charges. The denied and injected cases do not test live MFA, RLS or a compromised service role.

## Negative controls and limitations

**Citation validity diverged from factual support.** The original run exposed 20/20 irrelevant generated answers accepted by structural validation. A bounded Gemini semantic verification request now checks candidate relevance and evidence support before persistence. Mocked regression coverage rejects irrelevant answers and accepts a paraphrase when the verifier approves it. This exercises the gate contract only and does not establish verifier accuracy.

The original run accepted one mutated quiz answer key and one unrelated flashcard back. Both feature paths now reserve one additional provider operation and require the shared verifier to approve every item before publication. Mocked regression cases reject each original mismatch. Actual semantic accuracy remains unmeasured.

## Runtime and real-provider evaluation

Docker socket access failed at preflight. Auth, collaboration and retrieval database probes stopped at Supabase status. The auth browser probe could not obtain local status. Collaboration Chromium terminated with SIGTRAP during launch. No application assertions from those runtime suites are credited. The remaining stack-dependent suites were blocked. Earlier checkpoint reports are excluded from these totals.

Real Gemini evaluation remains unperformed. Before a release, obtain explicit approval and a capped budget, freeze the model identifiers and corpus version, and evaluate a separate held-out set containing negations, misleading near-neighbors, unreadable documents, conflicting sources and revoked sharing. Have independent reviewers mark answer relevance, factual support, correct quiz options, teachable cards, note coverage and summary attribution. Record denominators, disagreement, abstention by retrieval outcome, operation counts, token usage, p50/p95 end-to-end latency and actual spend. Keep source text and credentials out of telemetry.


## Follow-up semantic gate

The shared verifier uses the existing Gemini client, a 5,000 input-token ceiling, 256 output tokens, a 12-second caller timeout, strict JSON shape and one boolean result per candidate. Quiz and flashcard reservations increased from 2 to 3 units. Eligible tutoring reservations increased from 3 to 4 units. The configured SDK makes one attempt. The verifier sees question/item/evidence data and returns only pass/fail flags. Failure, timeout or malformed output prevents publication. These are additional reserved operation units, not dollar estimates. Existing no-document general chat does not receive document grounded verification. Mocked tests verify rejection and paraphrase acceptance by the mock decision. No paid Gemini call was made.

## Observed local runtime follow-up

The operator subsequently reported 11 database integration tests passed and all 8 combined AI browser scenarios passed. These results were observed on the local stack after the combined quota allocation was corrected. They are operator-reported results, separate from the 111 application tests documented above. The follow-up included synthetic Gemini mocks only. No real Gemini request was made.

## Proposed bounded live Gemini evaluation (authorization required)

This plan has not been executed. It uses synthetic study passages only and targets the existing Gemini generation model. Retrieval adds one embedding request per question. Content and verifier generation calls use the existing model. The plan is capped at 8 provider operations:

| Stage | Calls | Per-call limit | Aggregate limit |
| --- | ---: | --- | --- |
| Synthetic document embeddings | 2 | 1,200 input characters, 768 output dimensions | 2 embedding operations |
| Retrieval questions | 2 | 200 input tokens for query embedding | Included in the two embedding calls above |
| Grounded answer generation | 1 | 1,500 input / 350 output tokens | 1 call |
| Grounded answer semantic verifier | 1 | 2,000 input / 256 output tokens | 1 call |
| Quiz generation | 1 | 2,000 input / 700 output tokens | 1 call |
| Quiz semantic verifier | 1 | 3,000 input / 256 output tokens | 1 call |
| Flashcard generation | 1 | 2,000 input / 700 output tokens | 1 call |
| Flashcard semantic verifier | 1 | 3,000 input / 256 output tokens | 1 call |

The table totals 8 operations when the two retrieval embeddings are included: 2 embeds plus 6 generation/verifier calls. The evaluation harness should stop before a call if its cumulative operation or token ceiling would be exceeded. Generation requests must use the existing client, reservation path and bounded timeout. The quiz and deck reservations cover generation plus verifier calls. Tutoring reservation covers query embedding, answer generation and answer verification under the existing operation ledger.

**Cost estimate:** provider pricing depends on the model alias resolved at execution and current billing tier. The code uses gemini-flash-latest and gemini-embedding-2. No trustworthy fixed dollar estimate is recorded here because the alias and exact price schedule need confirmation immediately before authorization. The hard usage ceiling is 8 operations and at most 13,750 generation input tokens, 2,512 generation output tokens and two 768-dimensional embeddings. Count-token calls, if included in billing, add no more than 6 count requests using the same input ceilings. The actual cost must be computed from returned usage metadata and the current official price schedule before execution is approved.

**Acceptance criteria:**

- Both synthetic retrieval questions rank the labeled answer-bearing passage in the top 3, with no out-of-scope document returned.
- The grounded answer directly answers its question, uses a supported paraphrase, and cites the correct synthetic source.
- A deliberately irrelevant question receives an abstention or verifier rejection.
- The quiz answer key and explanation match the passage, with no incorrect key published.
- Flashcard backs answer their fronts and remain supported by the cited passage.
- Verifier failures, malformed responses, timeouts and operation-ceiling exhaustion block publication.
- Record actual usage metadata, response latency and each criterion outcome. Report provider model name, evaluator inputs, and reviewer notes. These tests do not establish a guarantee of factual correctness.

No execution occurs until the user explicitly authorizes real provider calls and confirms a spending ceiling.

### Resolved model IDs and official pricing (checked 2026-12-24)

The repository configures generation as `gemini-flash-latest` and embeddings as `gemini-embedding-2`. Google’s current model catalogue identifies Gemini 3.8 Flash (`gemini-3.8-flash`) as a current model but does not establish that the floating `gemini-flash-latest` alias resolves to that exact model in this project. Therefore the price calculation below is a **conservative current-model proxy**, not a verified alias-specific invoice ceiling. Confirm the actual response model metadata before any request. If the alias resolves to a more expensive model, stop and recalculate.

For the official Standard paid tier, Gemini 3.8 Flash is $0.75 per million input tokens and $3.75 per million output tokens through December 31, 2026. Gemini Embedding 2 text input is $0.20 per million tokens. Google lists free-tier token pricing as free for Gemini 3.8 Flash and Gemini Embedding 2 text. Free-tier model access is limited and usage/rate limits depend on project eligibility. The free price does not guarantee this project can use the tier or that its quota is available. Google indicates free-tier content may be used to improve products, while paid-tier content is not. [Official Gemini pricing](https://aistudio.google.com/docs/pricing), [official model catalogue](https://aistudio.google.com/docs/models).

### Revised maximum estimate for the proposed evaluation

The proposed 8 provider operations are two embedding calls plus six generation calls. The plan’s per-call ceilings sum to **13,500 generation input tokens**, **2,518 generation output tokens**, and up to **400 embedding input tokens** (200 each). The earlier 13,750 input figure incorrectly mixed the 250-token retrieval-query allowance into the generation subtotal. Correct total input across both model types is 13,900 tokens.

Using the current Gemini 3.8 Flash Standard rates as the conservative proxy and Gemini Embedding 2 Standard text rate:

- Generation input: 13,500 × $0.75 / 1,000,000 = **$0.010125**
- Generation output: 2,518 × $3.75 / 1,000,000 = **$0.0094425**
- Embedding text: 400 × $0.20 / 1,000,000 = **$0.000080**
- Maximum estimate: **$0.0196475 USD**, rounded up to **$0.020 USD**

This excludes retries (the client is configured for one attempt), taxes, currency conversion and any future pricing or alias change. It assumes no search grounding, caching, images, audio or video. Token limits are ceilings, and actual tokenization may differ. No provider call was made. Explicit authorization is still required.
