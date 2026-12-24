# Phase 5E · Controlled LangGraph study assistant

## Initial audit

- `lib/langgraph/doubt-solver-graph.js` ran a linear retrieve → generate graph. State contained the question, resolved scope, preflight retrieval outcome, packed context and generation result. It performed no intent classification. Generation and Phase 5D validation took place in the same node.
- `app/actions/doubt-solver.js` authenticated the user, checked thread and room access, verified the scope with the Phase 5C invoker RPC, reserved three quota units, and published through the Phase 5D service-only transaction. Regeneration recovered the original question and selected IDs from persisted records. It did not store an explanation preference.
- Generation sent only the current question and authorized evidence. Stored conversation turns never entered the graph, reducing leak risk but leaving pronoun follow-ups unresolved. Each graph used a request-local user client. There was no global conversation state or model-authorized tool. The UI lacked a synchronous guard shared by send and regenerate.
- The Phase 5C retrieval module already validates query vectors, checks current scope and packs bounded evidence. The Phase 5D validator already rejects out-of-scope or non-verbatim excerpts and fabricated citations. Both can be reused. System instructions and untrusted evidence use separate provider fields.
- The existing Gemini wrapper counts tokens before generation and makes one SDK attempt per operation. The Doubt Solver reserves three units for at most one embedding and a count-plus-generation pair. Room AI reserves two units for a count and streamed generation with request cancellation. Note summarization reserves two units for each count-plus-generation pair, including a possible merge, under a shared deadline. These are separate working workflows. The old Doubt Solver used stage timeouts but lacked a shared request-level deadline.

## Implementation

- `lib/langgraph/study-plan.mjs` contains the explicit mode labels, deterministic intent rules, and conservative topic extraction. `lib/langgraph/doubt-solver-graph.js` uses the installed LangGraph `Annotation.Root` API with documented types for the trusted request, scope, evidence, and validated answer.
- `app/actions/doubt-solver.js` passes verified actor and thread context into the graph, queries one prior user turn through the user client when requested, stores the explanation mode, and publishes only a complete validated result through the existing Phase 5D transaction. The user question is saved after graph validation and before publication. On a publication failure it may remain without an AI reply. Linked regeneration obtains the original question, scope and mode from the database and does not insert a second user turn.
- `lib/documents/retrieval.mjs` combines its existing stage limits with the request deadline. `lib/documents/grounded-answer.mjs` adds trusted presentation guidance and an optional untrusted topic field. The evidence identifiers, extractive validator, structured schema, publication and source previews are unchanged.
- `DoubtSolverShell.jsx`, `ConversationColumn.jsx`, `DoubtSolverInput.jsx` and `AiMessage.jsx` add the mode selector, active scope label, real pending state and clarification notices. A ready attachment stays selected until detached or replaced. Send and regenerate share a synchronous browser guard. Responses update a specific thread and message ID, and a failed regeneration leaves an existing answer visible with a notice.
- The forward migration and tutoring fixtures add persistence and authorization checks. The mocked browser suite reuses the existing no-network Gemini transport and verifies the expected tutoring instructions on initial generation, follow-up and regeneration.

## Graph state and routes

The request-local state holds the verified actor and thread, room ID, explicit scope and selected IDs, original and effective questions, chosen preference and resolved style, intent, one authorized topic label, retrieval result and evidence, transient structured draft, validated answer, validation result, execution status, safe failure text, limits and node trace. There is no checkpointer or cross-request cache. Provider output is parsed only by the Phase 5D validator and never merged into identity, scope or request state.

| Node | Responsibility and conditional continuation |
| --- | --- |
| Validate | Confirm trusted request and scope shape, a valid preference and a bounded question. Invalid input terminates. |
| Plan | Classify factual, concept, step-by-step, comparison, revision, follow-up or clarification from explicit phrases. Ambiguity defaults to a standard explanation. Explicit future-feature commands end with a local notice. |
| Authorize | Reuse the Phase 5C scope preflight. Missing or unauthorized selected sources and database failures terminate. |
| Context | Only for a context-dependent question, read the immediately preceding persisted user turn. Missing, incompatible or suspicious context leads to clarification. |
| Quota | Reserve the existing three units before any embedding or generation. |
| Retrieve | Embed the effective question and perform a fresh authorized search when the scope has indexed documents. Empty collections skip this node. |
| Outcome | Fail on retrieval or embedding errors. Return structured abstention for a selected search with no evidence. Eligible collection turns may continue with separately labeled general knowledge. |
| Generate | Send the original question, optional untrusted topic, authorized evidence and trusted style guidance in one structured generation pipeline. |
| Verify | Validate and resolve evidence through the Phase 5D contract, then return the result for the existing writer. Invalid output ends without publication. |

Explicit preference controls presentation. Auto maps factual/comparison to Quick answer, concept/follow-up/clarification/default to Explain simply, ordered requests to Step by step and exam review to Exam revision. A selected-document answer can reorder or choose exact excerpts. It cannot add general sections, paraphrases or invented examples. Clarification and unsupported-workflow notices are displayed in the current conversation and are not written as AI answers.

### Follow-up isolation

The action verifies thread ownership and active membership before entering the graph. The graph checks the current corpus before reading history. The history query uses the caller's RLS client and filters to exactly one user turn in the same thread. A linked regeneration selects a turn strictly older than the original question. The row must have a matching server-stamped room and exactly the same selected ID set, independent of order. A mismatched immediate predecessor is not skipped to find an older topic. Legacy rows without tutoring metadata do not contribute context.

The parser accepts a short topic noun phrase from an explicitly phrased prior question, with a 120-character and nine-word bound. It refuses unsupported shapes, pronouns and common instruction-like terms. It never sends historical answers or source excerpts. The topic is passed as untrusted JSON data for pronoun resolution and prefixed to the original question for the fresh embedding. It is not treated as evidence or authority. The existing publication transaction rechecks the current room, sources and citation fingerprints. The heuristic intentionally asks for clarification on many compound or implicit follow-ups and cannot detect every deceptive topic label. The topic is recalculated from the preceding persisted turn on regeneration.

### Provider calls and failure bounds

| Route | Reservation | Maximum provider operations |
| --- | ---: | --- |
| Invalid input, unavailable scope, context failure, clarification or unsupported intent | 0 | 0 |
| Eligible corpus, failed embedding or failed ranked retrieval | 3 | 1 embedding |
| Selected corpus with no relevant evidence | 3 | 1 embedding |
| Empty authorized collection | 3 | 1 count, 1 generation |
| Eligible evidence or collection search continuing without hits | 3 | 1 embedding, 1 count, 1 generation |
| Invalid structured response after generation | 3 | Same maximum as its successful route |

A quota rejection dispatches no provider work. Reservations retain the existing conservative accounting, including during mocked runs. Token-count failure can skip generation. The 45-second request deadline is shared across guarded Auth, graph, quota, retrieval, Gemini and publication. Stage limits remain 3.5 seconds for reservation, five seconds per retrieval database call, ten seconds for embedding, 20 seconds for the combined token-count/generation request and five seconds for publication. The graph has nine processing nodes, an explicit visit guard and a LangGraph recursion limit of 11 scheduler steps. No node loops, invokes an unbounded agent, or automatically retries Gemini. Server Actions do not provide a browser-disconnect signal in this flow. The shared deadline cancels supported server operations, and the browser guard protects one open composer, not separate tabs.

## Migration and deterministic evaluation

`20261214000100_doubt_tutoring_preference.sql` adds a constrained nullable question preference and a historical room stamp. A private trigger derives the room stamp from the existing thread on insert, ignores a supplied stamp and defaults new questions to Auto. The stamp has no room FK so closing or deleting a room cannot make an old room question a personal topic. Existing RLS and the Phase 5D writer are unchanged. Old questions retain their data and regenerate under Auto.

The 19 labeled cases in `tests/fixtures/tutoring/corpus.mjs` execute the actual graph against mocked retrieval and generation. They include novice concepts, comparative and stepwise requests, exam revision, factual questions, same-scope and ambiguous follow-ups, attempted scope changes, hostile historical text, abstention, fabricated citations and unsupported features. Separate tests cover hostile evidence, deadlines, removed and unavailable scopes, provider failures, duplicate submission, regeneration and concurrent request isolation.

| Deterministic measure | Result |
| --- | --- |
| Intent / expected route | 19/19 each |
| Explicit preferences preserved | 5/5 |
| Authorized contextual follow-up | 1/1, with fresh retrieval |
| Clarification or unsupported notices | 6, with zero provider work |
| Graph visits | 137 total, maximum 9 per turn |
| Mocked embedding / generation pipeline | 13 / 12 across the corpus |
| Provider bound | At most three operations per turn, including token counting |
| Unauthorized reuse, selected-scope violations, fabricated citations accepted | 0 each |
| Unbounded runs or paid calls | 0 |

The mocked generation pipeline stands for a count and generation pair. These tests measure routing and guard behavior on fixtures. They do not measure semantic tutoring quality, production-scale performance or actual PostgreSQL policy execution.

## Exact local verification

Run from the repository root in Mac Terminal against the existing isolated stack and the usual local PostgreSQL login. Apply only the Phase 5E migration, after verifying the Docker binding and the preceding chain.

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
export SUPABASE_TELEMETRY_DISABLED=1
export PGHOSTADDR=127.0.0.1 PGSSLMODE=disable PGCONNECT_TIMEOUT=4
local_psql() { psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }

docker port supabase_db_focusroom-phase2-stage 5432/tcp | grep -E ':54322$' &&
local_psql -f tests/integration/tutoring/preflight.sql &&
local_psql -f supabase/migrations/20261214000100_doubt_tutoring_preference.sql &&
local_psql -f tests/integration/tutoring/postflight.sql
```

```bash
npm test
npm run lint
npm run build
node --test --test-concurrency=1 \
  tests/integration/documents/database.test.mjs \
  tests/integration/retrieval/database.test.mjs \
  tests/integration/grounding/database.test.mjs \
  tests/integration/tutoring/database.test.mjs
```

With other quota consumers idle, use the local-only Gemini mock for both browser suites. The grounding suite reserves six units. The tutoring suite reserves 20 for one synthetic upload and nine for three tutoring turns, with 29 shared units required. Each read-only preflight checks remaining headroom immediately before its suite. These commands do not change quota policies or reset counters. If separately approved temporary local quota limits are needed, preserve the original cap values, restore only those limits after the run, and retain the consumed counters.

```bash
export FOCUSROOM_BROWSER_TOOLS="/absolute/path/to/isolated-playwright-installation"
(
  set -e
  export FOCUSROOM_GROUNDING_MOCK=isolated-local
  export FOCUSROOM_GROUNDING_NONCE="$(openssl rand -hex 16)"
  NODE_OPTIONS="--import=./tests/fixtures/grounding/gemini-mock.mjs" \
    node scripts/phase3/start-local-next.mjs --production &
  study_launcher=$!
  trap 'kill "$study_launcher" 2>/dev/null || true; wait "$study_launcher" 2>/dev/null || true' EXIT
  study_ready=0
  for ((study_poll=0; study_poll<120; study_poll++)); do
    kill -0 "$study_launcher" 2>/dev/null
    if curl --fail --silent --max-time 1 --output /dev/null \
      -H "x-focusroom-grounding-mock: $FOCUSROOM_GROUNDING_NONCE" \
      http://127.0.0.1:3000/__focusroom_grounding_mock; then
      study_ready=1
      break
    fi
    sleep 1
  done
  test "$study_ready" -eq 1
  local_psql -f tests/integration/grounding/browser-quota-preflight.sql
  node --test --test-concurrency=1 tests/integration/grounding/browser.test.mjs
  local_psql -f tests/integration/tutoring/browser-quota-preflight.sql
  node --test --test-concurrency=1 tests/integration/tutoring/browser.test.mjs
)
```

Run the [Phase 5B browser regression](phase5b-document-ingestion.md#exact-local-verification) and outstanding [Phase 2–4 suites](phase4-room-remediation.md#local-verification-reference) using the normal local launcher. Their instructions include the separate malformed-PDF quota check and the authentication, HTTP and collaboration commands. Leave local migrations already applied in place.

**Rollback.** Restore the prior application artifact. The additive columns and trigger can remain installed and retain preferences for a later re-enable. If required, disable the trigger without removing data via `alter table public.doubt_messages disable trigger doubt_tutoring_context;`. To resume Phase 5E, enable that trigger and rerun postflight. Questions written while the trigger is disabled may lack a tutoring scope stamp and will be omitted from topic reuse.

## Verification and remaining work

Application tests passed 76/76. Lint and the production build passed. Synthetic browser fixtures were also exercised through the installed Gemini SDK mock transport without network requests. The Phase 5B, 5C, 5D and 5E PostgreSQL suites stopped before fixtures because the workspace could not verify the isolated Supabase stack. The mocked browser launcher was blocked by the same infrastructure. The migration was not applied here. Live Gemini quality, production latency and the outstanding browser and database regressions remain unverified.
