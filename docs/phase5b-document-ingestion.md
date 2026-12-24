# Phase 5B · Reliable document ingestion

The Doubt Solver uploads directly to the existing private documents bucket. It uses an authenticated, owner-scoped UUID key and disables overwrites. The server verifies the actor and optional room, claims the exact Storage object and version, and reserves the existing document quota before downloading or parsing. The app streams at most 10 MiB from Storage and parses in a bounded Node worker using unpdf. No change to retrieval selection, ranking, citation logic, model or vector dimensions was made.

## Supported inputs and limits

| Limit | Behavior and rationale |
| --- | --- |
| 10 MiB per file | The browser and managed Storage bucket enforce this limit. The server independently stops the download at the same byte ceiling to bound memory. |
| PDF or UTF-8 plain text | PDFs require the PDF signature and successful PDF.js parsing. Password-protected, encrypted and parser-rejected PDFs return an error. Plain text requires strict UTF-8, rejects NUL bytes and cannot disguise a PDF with a plain-text MIME type. |
| 100 physical PDF pages | Bounds parser work. Empty pages count toward the limit and are recorded with zero extracted characters. |
| 20,000 extracted characters and 20 chunks | Both limits reject the whole file if exceeded. The chunk cap retains the existing reservation of 20 provider units. A PDF may reach the chunk cap before the character or page limit, especially when it has many short pages. |
| 60 s main operation, 10 s download, 10 s extraction and 8 s per embedding request | Stage limits share the main deadline. Claim, quota and publication calls have shorter request limits. A failure-status write has its own 3.5 s recovery attempt. The parser worker is terminated on timeout and uses a 96 MiB old-generation V8 limit and a 16 MiB young-generation limit. At most two parser workers run per loaded server process. These worker limits constrain the JavaScript heap and do not cap total native allocations. |
| One embedding request at a time | Each chunk uses `gemini-embedding-2` at 768 dimensions. Exactly one finite, nonzero vector is required per request. SDK attempts remain set to one, with no fallback or automatic retry. An interrupted request may consume quota. |

Extraction preserves physical page order and reconstructable page text. Each page is trimmed and whitespace is normalized. Blank pages neither create chunks nor shift later page numbers. Image-bearing pages with fewer than 12 non-whitespace characters are rejected as OCR-required, and documents with no text are rejected. OCR is absent. A page with a substantial text layer and image content is indexed from the text layer. Charts, raster regions and unusual PDF reading order remain outside the extraction guarantee.

Chunking prefers a paragraph or sentence break within the latter half of a 1,200-code-point window, then uses a hard boundary if neither is present. Chunks overlap by at most 100 code points and never span pages. Start/end offsets refer to normalized page text, are zero-based and half-open, and count Unicode code points. SQL checks monotonic spans, verifies identical overlap, and verifies coverage through the final character of every nonblank page. Identical phrases on different pages retain their independent provenance. Plain text uses one logical segment, with no fabricated page number.

## State, atomicity and recovery

- **Uploaded.** A private Storage object can exist before a claim. **Check unfinished uploads** lists the newest 20 matching owner uploads, including uploads interrupted before a claim. If interrupted before the claim, the UUID filename may be the only recovery label.
- **Processing.** A service-only claim creates a 120 s lease and an opaque attempt token. A competing request for the same object returns busy before a quota reservation. Claims cannot move an object to a different owner, room or version.
- **Ready.** A single transaction checks the current claim, the trusted worker's page manifest, vector dimensions and complete chunk coverage. It then calls the original atomic writer under its existing owner, which locks and verifies the Storage object/version and active room membership. The same transaction writes the SHA-256 digest, page/statistics metadata, chunk offsets, expected and inserted counts, and ready state. No new row is searchable before commit. SHA-256 records source identity for integrity and does not merge different objects or expose cross-user matches.
- **Failed.** The app records a recoverable failure and retains the private upload for an explicit same-object retry or removal. A crashed request or failed status write leaves a lease that appears failed once it expires. Partial provider work never becomes searchable. Retry after a confirmed failure starts the batch from scratch. Retry after an ambiguous commit checks the same object and returns its committed document ID without embedding again. An earlier attempt cannot publish after a replacement token takes over.
- **Removal.** Explicit removal of an unfinished file uses the authenticated user's existing Storage DELETE policy and the exact object key. A cleanup failure leaves the recovery entry and shows an error. A ready attachment can be detached without deleting the indexed source. If an authorized source deletion commits before publication, the publisher fails provenance validation. If deletion commits after publication, existing RLS immediately invalidates subsequent chunk/vector reads. A terminal job whose document row is deleted cannot republish it. The app does not add a general document library or a privileged cleanup daemon.

## Forward migration

`supabase/migrations/20261211000100_document_ingestion.sql` adds nullable extraction metadata to existing document/chunk rows and a private claim table. Legacy readiness and visibility remain unchanged, and legacy page references stay null. The old write RPC becomes internal to the database owner. The new write RPCs grant execution only to the service role. The unfinished-upload read RPC returns only owner-scoped live uploads to an assured authenticated caller. Existing document/chunk RLS, Storage policies, MFA, quota and vector search stay in place.

### Exact local verification

Run from the repository root in Mac Terminal against the existing **isolated local** FocusRoom stack. Use the same database owner as the Phase 2 document migration. Verify the named Docker container and port before running the preflight. Run the explicit migration command only after reviewing the preflight and confirming the migration has not been applied. The app and migration must be coordinated because the legacy service-role write grant is removed.

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
export SUPABASE_TELEMETRY_DISABLED=1

docker port supabase_db_focusroom-phase2-stage 5432/tcp
export PGHOSTADDR=127.0.0.1 PGPORT=54322 PGUSER=postgres PGDATABASE=postgres PGSSLMODE=disable PGCONNECT_TIMEOUT=4
psql -X -h 127.0.0.1 -v ON_ERROR_STOP=1 -f tests/integration/documents/preflight.sql
psql -X -h 127.0.0.1 -v ON_ERROR_STOP=1 -f supabase/migrations/20261211000100_document_ingestion.sql
psql -X -h 127.0.0.1 -v ON_ERROR_STOP=1 -f tests/integration/documents/postflight.sql

npm test
npm run lint
npm run build
node --test --test-concurrency=1 tests/integration/documents/database.test.mjs
```

The local production launcher sets up the app for the isolated stack with no Gemini key. The browser test sends only an invalid PDF, so it exercises the real worker, failure state and removal without reaching Gemini. Before running it, confirm the existing isolated document and shared application quota policies have at least 20 available units under the existing local budget process. The browser case consumes a reservation but makes no provider call. With other local quota consumers idle, run the read-only browser quota preflight immediately before the browser case. It reports the remaining UTC-day budget after deductions and checks the fresh actor's minute and daily caps. Setting a cap to 30 does not establish 30 available units.

```bash
node scripts/phase3/start-local-next.mjs --production
```

In a second terminal with the same Node, stage, authorization and telemetry exports, set the existing isolated Playwright installation directory.

```bash
export FOCUSROOM_BROWSER_TOOLS="/absolute/path/to/isolated-playwright-installation"
PGHOSTADDR=127.0.0.1 PGSSLMODE=disable PGCONNECT_TIMEOUT=4 psql -X -h 127.0.0.1 -p 54322 \
  -U postgres -d postgres -v ON_ERROR_STOP=1 -f tests/integration/documents/browser-quota-preflight.sql
node --test --test-concurrency=1 tests/integration/documents/browser.test.mjs
```

After the targeted checks, run the existing Phase 2 integration-only database suite and Phase 3 authentication/browser, HTTP and Phase 4 collaboration suites through their existing local procedures. The database regression checks both the existing legacy grant contract before migration and the internal-writer contract after migration.

## Verification scope and remaining limits

Application tests passed 57/57, lint passed, and the production build passed. Both Doubt Solver build traces include the worker and unpdf runtime. The application suite exercises real unpdf extraction with synthetic PDFs, including worker extraction, single and multiple pages, blank and raster pages, complete long text, configured limits, corrupt data, invalid signatures, mocked provider failures, missing/invalid embeddings and a simulated commit error. Database and browser tests are prepared for actual PostgreSQL admission, publication, duplicate and concurrent attempts, failed/recoverable uploads, cleanup failure, and deletion races. They require an applied local forward migration and a reachable local stack. They do not use paid Gemini calls.

The operator verified the 5B migration and postflight, document database integration (1/1), and HTTP regressions (3/3). Browser verification remains pending. Docker and loopback access were denied from the agent workspace. The production-traced worker was executed separately from an isolated directory and returned the exact invalid-signature error and extracted a synthetic text PDF.

On browser failure, the test reports the last step, safe visible messages, attachment state, owner-visible upload state, HTTP status codes by endpoint, and sanitized browser and network error categories. A Storage response and an application action response distinguish browser upload from server-side processing. An `uploaded` recovery state means no job was recorded, while `failed` means a claim existed and failed. With a recorded failure, the visible error can distinguish quota rejection, download failure, and PDF signature validation. A successful HTTP status for a server action can still contain an application error. Live Gemini response shape and production worker memory/duration remain separate runtime checks. The recovery list is bounded and does not implement bulk cleanup, content-based deduplication, or OCR.
