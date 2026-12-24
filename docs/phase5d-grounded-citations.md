# Phase 5D · Grounded answers and source transparency

## Initial audit

- `app/actions/doubt-solver.js` authenticated the caller and authorized the thread and scope, then passed the question, retrieval scope and recent turns into LangGraph. Its service-role answer insert stored text and selected IDs only. It did not recheck evidence at publication.
- `lib/documents/retrieval.mjs` delivered bounded authorized chunks with source IDs, physical page, normalized offsets and similarity. `lib/langgraph/doubt-solver-graph.js` embedded chunk text and titles in the prompt and accepted unrestricted Markdown. Selected mode suppressed history and discouraged unrelated claims in the prompt, but there was no structural enforcement. Collection history could reintroduce details from other turns.
- The graph labeled the first retrieved title as a citation even when the model had not used it. The chip had no authoritative page or excerpt. The shell discarded citations on reload and regeneration inferred the previous question from message adjacency.
- `lib/gemini/client.js` flattened system instructions into the counted user prompt. Document text could contain hostile instructions in that same prompt. The UI rendered a Markdown subset via generated HTML strings with escaping. Model-written sources and URLs had no server provenance contract.
- The existing message RLS checked the thread owner and active membership for room threads, and allowed clients to insert user rows only. The existing document and chunk RLS used current AAL, membership and Storage provenance. Previously rendered citation chips had no ongoing source authorization check and no durable source linkage.

## Implementation and contract

The existing LangGraph still retrieves, then generates. It assigns `E1…En` in final packed order after Phase 5C authorization, ranking and deduplication. Server-side evidence keeps the document and chunk IDs, title, physical page, chunk position, normalized offsets, text and similarity. Gemini receives only the question, the allowed IDs and the corresponding untrusted text. Trusted instructions use the SDK's separate system-instruction field. No conversation history enters this request. The existing model, one-attempt SDK policy, timeouts and three-unit request quota remain in use. The token preflight includes the instructions and schema. [Gemini structured outputs](https://aistudio.google.com/docs/structured-output)

The model returns a JSON object with `status` and up to eight `sections`. Each section has exactly `kind`, `text` and `reference`. A document section must quote a contiguous excerpt verbatim from its own allowed evidence ID. A general section must have an empty reference and is allowed only for a personal or room collection. Abstention uses `insufficient_evidence` and no sections. Validation rejects unknown fields, fake metadata, duplicated IDs, fabricated references, outside-selection references, missing references, non-verbatim quotes and model-supplied citation markers. The visible answer is bounded to 4,000 characters of section text plus server-generated labels and markers. The SQL writer enforces the same structural relationships against live records and derives `document_grounded`, `partially_grounded`, `general_knowledge` or `insufficient_evidence`.

Selected documents never fall back to general generation or another corpus. No qualifying selected evidence produces an abstention without a generation call. An authorized empty collection can generate separately labeled general knowledge. Provider failures, malformed model output, scope changes and persistence failures produce safe errors. There are no extra provider verification calls or automatic retries.

Exact excerpts deliberately trade paraphrasing for a stronger check that cited words occur in the identified chunk. This check cannot establish that the excerpt answers the question, was quoted in context, expresses a true claim, or should be trusted. An adversarial source can still affect excerpt selection, and general prose in collection mode has no semantic verifier. The model has no source-fetch or tool capability in this flow. Source and model text render without executing markup or generating clickable external URLs.

## Atomic persistence and current source access

`20261213000100_grounded_citations.sql` adds nullable answer metadata to `doubt_messages` and a private citation table. Structured replies store their original question ID, original room ID, grounding classification, citation count and a revision UUID. Each citation stores its order, document and chunk IDs, source object ID and version, content fingerprint, page, chunk position and normalized excerpt offsets. The citation table stores no title, excerpt or complete chunk. Historical answer content still contains the excerpt used in that answer.

The service-only writer receives the server-verified actor and assurance and locks/rechecks thread access, active room membership, and the exact source rows. It compares every submitted evidence fingerprint, checks the scope and source provenance, and confirms each cited excerpt before atomically writing the answer and citations. A deferred constraint trigger rejects a structured answer whose declared citation count differs from its durable records. Generation and initial user-turn insertion precede that transaction. A rejected publication can leave a user question with no AI reply. A timed-out write may have committed, so the UI advises checking the conversation before retrying. Linked regeneration reads the original persisted question and selection, retrieves again, and replaces the answer and citations in one transaction with a new revision. Legacy replies have no fabricated citation records. Legacy regeneration retains its prior question-adjacency behavior and any saved Phase 5C selection.

The Sources panel requests each excerpt on demand through a user-authenticated action. Its database function checks current assurance, the thread owner, original room identity, active membership, document scope, live Storage identity/version and the cited chunk fingerprint. The message revision binds previews to the exact answer being displayed. A stale revision, cross-thread access, removed member, deleted chunk or revoked source resolves to the same neutral unavailable state. There is no download link or service-role preview path. A source that was already rendered or copied cannot be recalled. Revocation also does not erase excerpts already present in historical answer text, which remains subject to the existing thread policy.

## Verification

Application tests passed 71/71, lint passed, and the production build passed. Unit tests execute the actual action and graph with mocked Gemini responses. They cover unavailable and invalid responses, source changes reported by publication, preserved regeneration scope, authorization error mapping and inert rendering. The test transport was exercised through the installed Gemini SDK using the local mock, with no provider network request.

The deterministic grounding corpus has 19 cases. It includes direct and multi-passage questions, ambiguous and unanswerable questions, a selected-scope boundary, hostile retrieved text, fake metadata and a genuine evidence ID paired with unsupported text.

| Check | Deterministic result |
| --- | --- |
| Required citation coverage and valid IDs in accepted cited sections | 4/4 |
| Incorrect model source metadata accepted | 0 |
| Fabricated or unsupported references accepted | 0 |
| Selected-scope violations | 0 |
| Ambiguous or unanswerable fixtures returning explicit abstention | 2/2 |
| Invalid structured answer sent to the writer in the mocked action test | 0 |
| Unauthorized source exposures | 0 in the mocked action check. PostgreSQL security assertions remain pending. |

Structural and mock results do not measure semantic faithfulness or runtime PostgreSQL behavior. The PostgreSQL suite checks actual metadata, persistence, unauthorized preview, rollback of rejected writes, stale revisions, room removal, Storage replacement and source deletion. The browser suite checks display, reload, real regeneration through the application and unavailable-source rendering after access changes. Docker and loopback access are blocked in the agent workspace. The attempted 5B, 5C and 5D database reruns stopped before fixtures, and the mocked browser launcher stopped at local stack verification. The 5D migration has not been applied.

## Local preflight, rollout and regression commands

Run from the repository root in Mac Terminal against the already-migrated isolated local stack. The matching Docker container must listen on loopback port 54322. Apply only the 5D migration after preflight passes and before running the updated app.

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
export SUPABASE_TELEMETRY_DISABLED=1
export PGHOSTADDR=127.0.0.1 PGSSLMODE=disable PGCONNECT_TIMEOUT=4

docker port supabase_db_focusroom-phase2-stage 5432/tcp | grep -E ':54322$' &&
psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -f tests/integration/grounding/preflight.sql &&
psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261213000100_grounded_citations.sql &&
psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -f tests/integration/grounding/postflight.sql
```

```bash
npm test
npm run lint
npm run build
node --test --test-concurrency=1 \
  tests/integration/documents/database.test.mjs \
  tests/integration/retrieval/database.test.mjs \
  tests/integration/grounding/database.test.mjs
```

For the mocked browser case, stop any existing local app on port 3000 and use an existing isolated Playwright installation. The read-only preflight checks that six units remain for two mocked requests. Both calls reserve quota as the real path does. The transport mock is enabled only by the following loopback launch, uses a dummy key and intercepts Gemini requests before network I/O. The browser test requires a matching local mock probe before submitting a question. Do not use these mock settings for normal app use.

```bash
export FOCUSROOM_BROWSER_TOOLS="/absolute/path/to/isolated-playwright-installation"
psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -f tests/integration/grounding/browser-quota-preflight.sql

(
  set -e
  export FOCUSROOM_GROUNDING_MOCK=isolated-local
  export FOCUSROOM_GROUNDING_NONCE="$(openssl rand -hex 16)"
  NODE_OPTIONS="--import=./tests/fixtures/grounding/gemini-mock.mjs" \
    node scripts/phase3/start-local-next.mjs --production &
  grounding_launcher=$!
  trap 'kill "$grounding_launcher" 2>/dev/null || true; wait "$grounding_launcher" 2>/dev/null || true' EXIT
  grounding_ready=0
  for ((grounding_poll=0; grounding_poll<120; grounding_poll++)); do
    kill -0 "$grounding_launcher" 2>/dev/null
    if curl --fail --silent --max-time 1 --output /dev/null \
      -H "x-focusroom-grounding-mock: $FOCUSROOM_GROUNDING_NONCE" \
      http://127.0.0.1:3000/__focusroom_grounding_mock; then
      grounding_ready=1
      break
    fi
    sleep 1
  done
  test "$grounding_ready" -eq 1
  node --test --test-concurrency=1 tests/integration/grounding/browser.test.mjs
)
```

Use the [Phase 4 report](phase4-room-remediation.md#local-verification-reference) for the established Phase 2 database, Phase 3 native/browser auth, HTTP and collaboration regression commands against the normal local production launcher. Use the [Phase 5B report](phase5b-document-ingestion.md#exact-local-verification) for its malformed-PDF browser regression and read-only quota check. Run the grounding browser test before other tests that set small temporary global caps, or verify available headroom again afterward. No quota update is part of this migration.

**Recovery.** If deployment must roll back, take the Doubt Solver offline or restore the prior application artifact and revoke these 5D RPC grants. Preserve the additive metadata, citation rows and existing answers. A prior artifact cannot display verified source controls or perform linked regeneration on 5D replies, so keep the Doubt Solver offline if that behavior is required. Restore the reviewed grants and rerun postflight when re-enabling 5D.

```sql
revoke execute on function public.publish_focusroom_answer(uuid,text,uuid,uuid,jsonb,jsonb,uuid) from service_role;
revoke execute on function public.read_focusroom_citation(uuid,uuid,integer) from authenticated;
```

Live Gemini answer quality, actual PostgreSQL role and lock behavior, browser integration and production-scale retrieval performance remain unverified in this checkpoint. Keep Phase 5E outside this rollout.
