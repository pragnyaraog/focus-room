# Phase 5C · Authorized document retrieval

## Audit and changes

The previous Doubt Solver ignored uploaded document IDs when it called the action. Its LangGraph node looked up the first 100 readable document IDs by UUID, then searched those IDs with the existing invoker RPC. RLS, MFA and Storage provenance already protected chunk reads, but that pipeline did not define a selected corpus, mixed owned and room documents on room threads, ignored similarity when assembling context, and converted database failures into empty retrieval. It also discarded chunk identifiers and page metadata.

- `DoubtSolverShell.jsx` forwards the ready attachment ID for that turn and reuses the saved selection on regenerate. The current uploader has one attachment picker. The server contract accepts up to ten distinct selected IDs without adding a new picker. `AiMessage.jsx` displays safe action errors as React text.
- `app/actions/doubt-solver.js` verifies identity and thread ownership and derives the room from the saved thread. It validates the requested scope and runs a no-embedding database preflight before reserving the existing three-unit Doubt Solver quota. The user turn and generated reply store selected IDs on `doubt_messages` so a selected answer keeps its scope on reload. The graph uses that selection for the turn and excludes older conversation text in selected mode.
- `lib/documents/retrieval.mjs` implements the scoped RPC contract, maps safe outcomes, preserves evidence metadata and bounds context. The existing `lib/langgraph/doubt-solver-graph.js` calls this code and halts generation on retrieval errors. A selected query with no qualifying hits produces an insufficient-evidence response without a generation call. Collections retain the existing general-assistant behavior when evidence is absent and return an explicit retrieval status.
- `lib/documents/embeddings.mjs` shares 768-dimensional, finite, float32-representable, nonzero vector validation with `lib/documents/ingestion.mjs` and `app/actions/documents.js`. `lib/gemini/client.js` already checks response count, uses `gemini-embedding-2`, and configures one attempt. Queries use a ten-second signal and retain the same raw-text representation as Phase 5B. Google's recommended query and passage prefixes are a paired configuration. Adopting them would require a consistently re-embedded corpus and an evaluation, so this phase preserves the stored representation. [Gemini embedding task instructions](https://aistudio.google.com/docs/embeddings#task-types-embeddings-2)
- `20261212000100_authorized_retrieval.sql` adds the invoker RPC and per-question selection field. New unit tests, synthetic fixtures, PostgreSQL verification, and read-only preflight/postflight checks cover the contract.

## Authorization and ranking

| Scope | Eligible documents |
| --- | --- |
| Personal | Actor-owned documents with no room. |
| Room | Documents assigned to exactly the verified active room, with current membership. The actor's private documents and documents from other rooms are excluded. |
| Selected | Every supplied UUID must be available inside the thread's personal or room boundary. A mixed valid and unauthorized selection fails as a whole. |

The authenticated-only RPC checks assurance and active room membership through existing helpers. It reads RLS-protected tables under the caller's role and verifies live Storage provenance before scoring. It accepts no actor ID. Unavailable, deleted and unauthorized UUIDs share one failure result without titles, scores or content. Visible owner records that lack verified indexing return a separate status. Phase 5B pending or failed uploads live outside the document table until commit and cannot be attached for QA. A UUID without an authorized document record gets the ambiguous unavailable result.

The new path requires ready status, the expected embedding model, a Phase 5B digest and matching expected, indexed and actual chunk counts. It checks that each chunk has a vector and source offsets. Phase 2-era ready documents retain their previous rows and compatibility RPC behavior, but their complete coverage cannot be established, so the new path excludes them until reindexed. No page or offset values are synthesized. For Phase 5B plain text, pages remain null and offsets are retained.

The RPC computes exact cosine scores after materializing the authorized scope and complete chunks and before ordering. The existing IVFFlat index is not used as an approximate candidate selector for this path. The cosine floor is 0.55, chosen between the designed distractor scores (at most 0.51 for the single-concept Birch query) and labeled positive scores (at least 0.70 across answerable fixtures). Ties use document UUID, chunk position and chunk UUID. Default K is five and supported K is one through ten. The RPC supplies at most five times K candidates above threshold. The app drops normalized exact duplicates and spans that overlap at least half the smaller span on the same source page, then packs whole excerpts within 6,500 UTF-16 characters including source headers and separators. This bounded candidate pool can return fewer than K excerpts when many candidates duplicate one another.

Evidence records include document and chunk IDs, title, text, physical page, zero-based chunk position, normalized offsets and score. The existing citation display is unchanged. Citation validation and persistence are outside this checkpoint. Authorization is checked again on the ranked request after embedding. A source revoked later cannot be erased from a previously generated answer, and this phase does not rewrite saved conversation history.

## Outcomes

| Status | Meaning |
| --- | --- |
| `scope_unavailable` | Invalid selection, unauthorized scope, or absent/revoked source. |
| `selected_not_indexed` | A visible selection lacks complete verified indexing. |
| `no_documents` | The authorized collection has no verified indexed sources. |
| `no_relevant_evidence` | No eligible candidate meets the threshold and packing requirements. |
| `embedding_unavailable` | Provider failure, timeout or invalid vector. |
| `retrieval_unavailable` | Failed database call or unexpected response shape. |
| `evidence` | Authorized evidence is available. |

## Evaluation

The corpus in `tests/fixtures/retrieval/corpus.mjs` contains private and shared passages, a Birch/Cedar distractor, duplicate text, a foreign private source, a deleted source, an ambiguous two-source question and two unanswerable questions. The local database test also inserts an unfinished document, a legacy document and a page-less text source, tests room removal and runs the same corpus through the actual RPC. All embeddings in both suites are assigned synthetic 768-dimensional vectors.

| Metric | Deterministic in-memory reference run |
| --- | ---: |
| Recall@5 | 100% |
| Precision@5 | 25% |
| MRR | 1.00 |
| Unauthorized results | 0 |
| Selected-scope violations | 0 |
| Deleted or unfinished results | 0 |
| Unanswerable queries with evidence | 0 |

Recall, precision and MRR average over four answerable questions. Precision uses a fixed denominator of five, and the corpus has five labeled relevant hits across those four questions. Unanswerable cases are scored separately. These results exercise deterministic ranking and filtering logic on synthetic inputs. They cannot establish Gemini's semantic quality or the database's runtime behavior. The PostgreSQL suite independently asserts the authorization cases and metrics and still needs to run locally. Test setup failed in this workspace because Docker and loopback PostgreSQL access were denied.

## Local migration and verification

From the repository root in Mac Terminal, use the existing isolated local project, its usual local PostgreSQL authentication method and the application migration owner. Stop if the container does not map to port 54322 or if preflight fails. Apply only the new Phase 5C migration. Test fixtures create and clean up synthetic users, rooms and files. The targeted automated tests do not reserve paid quota or call Gemini. A manual live Doubt Solver turn would require three available units per actor, operation and shared application budget and explicit approval for provider use.

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
export SUPABASE_TELEMETRY_DISABLED=1
export PGHOSTADDR=127.0.0.1 PGSSLMODE=disable PGCONNECT_TIMEOUT=4

docker port supabase_db_focusroom-phase2-stage 5432/tcp | grep -E ':54322$' &&
psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -f tests/integration/retrieval/preflight.sql &&
psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261212000100_authorized_retrieval.sql &&
psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -f tests/integration/retrieval/postflight.sql
```

```bash
npm test
npm run lint
npm run build
node --test --test-concurrency=1 tests/integration/retrieval/database.test.mjs
node --test --test-concurrency=1 tests/integration/documents/database.test.mjs
```

For the established authentication, HTTP and collaboration regression commands, see the [Phase 4 report](phase4-room-remediation.md). The Phase 5B malformed-PDF browser test has a separate [read-only 20-unit quota preflight](phase5b-document-ingestion.md#exact-local-verification).

**Rollback.** Roll back the application artifact first or take the Doubt Solver offline while rolling back. Leave the additive column and its saved selections intact. Revoke authenticated execution of the new RPC only. The existing compatibility RPC and policies stay available to the prior artifact. Keep the Doubt Solver offline if reverting would make scope-sensitive regeneration available through the old behavior. To restore the 5C code, grant execution again and rerun postflight.

```sql
revoke execute on function public.retrieve_focusroom_evidence(text,uuid,uuid[],public.vector,integer)
  from authenticated;
-- To restore alongside the Phase 5C application:
-- grant execute on function public.retrieve_focusroom_evidence(text,uuid,uuid[],public.vector,integer)
--   to authenticated;
```

## Verification and remaining work

Application tests passed 65/65, including a mocked frontend submission through the real server action and LangGraph. Lint and the production build passed. The migration was not applied in this workspace.

Run PostgreSQL integration and measure exact retrieval latency under realistic room and personal corpora before calling the query production-sized. Live Gemini indexing and the semantic appropriateness of the score cutoff remain unverified. The current room assistant continues its separate existing behavior, and Room Doubt Solver collection access is available only through a room-bound Doubt Solver thread. This phase adds no room navigation or sharing UI, approximate index, hosted rollout or paid evaluation.
