# Phase 5F.1 · Document-based AI quizzes

## Initial audit

There was no quiz generator, attempt or scoring workflow in the active application. The dashboard Coach and profile analytics refer to future quizzes, and disconnected dashboard mockups contain sample scores. The Doubt Solver intentionally routes explicit quiz requests to an unavailable notice. That route stays intact. The authenticated workspace uses `MainLayout.jsx` for navigation and the shared protected-route middleware.

Phase 5B already publishes complete private documents. Phase 5C provides exact selected-document authorization, but its similarity-ranked top-K is a poor coverage strategy for a multi-question quiz. Phase 5D provides structured Gemini calls, exact supporting excerpts and a private live-source helper that checks document ownership, indexing and Storage identity. Phase 5E demonstrates request-local orchestration. The quiz path reuses those boundaries and the existing quota RPC. It requires no new embedding calls or autonomous graph.

## Implementation

- The protected `/quizzes` page, workspace navigation and `components/quizzes/QuizWorkspace.jsx` provide configuration, a private library, keyboard-operable question navigation, submission confirmation, review and retakes. The page uses existing indexed-document metadata. One generation or attempt operation can be pending in a composer.
- `lib/quizzes/quiz.mjs` validates configuration, selects representative evidence and validates complete structured quizzes. `app/actions/quizzes.js` orchestrates authentication, coverage, lease, quota, one structured generation, validation and publication. It reuses the existing Gemini client and does not change the Doubt Solver, documents, citations or room collaboration.
- `20261215000100_document_quizzes.sql` adds an invoker coverage interface, private persistence, controlled RPCs and a bounded quota policy. The new synthetic corpus, SDK mock extension and unit, database and browser suites test those contracts.

The quiz accepts a title, optional topic, one to three personal source documents, Easy/Medium/Hard, 5/10/15 questions and MCQ/True-False/Mixed. The defaults are Medium, five questions and MCQ. Mixed uses the ceiling of half the count for MCQs and fills the rest with True/False.

The coverage RPC runs the Phase 5C selected-document preflight and reads at most the 60 existing chunks of the requested complete documents under the caller's RLS. Preparation round-robins documents and alternates the beginning and end of each document. Optional topic tokens promote matching passages. The filter uses the existing exact-duplicate and overlap rules, packs at most 16 passages and limits serialized evidence text and headers to a 12,000-character packing budget. Every selected document must contribute, and five, ten or fifteen questions require at least three, five or eight distinct passages respectively. Each cited passage may support at most two questions. Insufficient coverage stops before quota reservation. The topic heuristic is lexical and can miss paraphrases or overestimate relevance.

The model sees quiz configuration and request-local evidence labels/text as untrusted input, with system instructions on the separate provider field. Each question has `text`, `type`, `options`, `correct`, `explanation`, `reference` and `excerpt`. The validator checks exact count and format mix, lengths, duplicate and near-duplicate stems, distinct options, option counts, membership of the single answer position, selected evidence, source diversity and a verbatim supporting excerpt. Title, source object/version, physical page, chunk position, and normalized span metadata come from application and database records. Invalid output fails the whole request. An exact supporting quote does not prove the answer key is factually correct, the distractors are reasonable, or the quiz meets its intended difficulty. No second model or paid verification call is used.

## Storage, scoring and revocation

Private RLS-enabled tables hold the immutable quiz payload, its source snapshots, generation claims and attempts. No application role has direct access to these tables. Quiz rows contain the protected options mapping, answer key, explanations and exact evidence links. A service-only writer takes the freshly verified actor and assurance, locks and rechecks current ownership, source versions, chunk fingerprints and scope, and writes the complete quiz in one transaction. A leased claim limits concurrent generation to one per actor. A reused request ID returns the already-committed quiz ID if the prior publication response was lost. A failed operation releases its own lease or lets it expire.

The authenticated database interface checks AAL, quiz ownership, index completeness and live source provenance before exposing quiz metadata, questions, attempts or review. Library entries whose sources are revoked are redacted to an opaque ID and unavailable state. The library returns the newest 30 quizzes and up to 20 attempts per open quiz, with historical scores retained privately. There is no quiz deletion or sharing UI.

Start/resume project only the stable question ordinal, question text/type and options. A review requested before completion returns unavailable. The SQL scorer checks the attempt and quiz pair under a row lock. Valid question ordinals and option positions score one point for a correct answer, zero for incorrect or unanswered. It stores the selections and final counts together, and rounds the percentage to one decimal when needed. Replaying a completed submission returns its saved result. Starting a retake creates a separate attempt ID. The same start ID is safe to retry and a quiz can have up to 1,000 retained attempts. Draft selections live in the current page until submission.

Review checks all packed source snapshots again before returning keys, explanations, titles and excerpts. PDF sources show the physical page; text sources use the chunk ordinal. Removing or replacing any required object, or losing a required chunk or source version, suppresses all subsequent protected quiz content. This deliberately includes packed sources that were not cited by the final quiz. Previously rendered or copied content cannot be recalled. Room sources are excluded in this release.

## Quota and verification

The generation path has zero embedding operations, at most one token count and one structured generation, and reserves two units under `quiz_generation`. Auth, coverage and lease checks precede the reservation. The request has a 45-second deadline, the provider pipeline at most 30 seconds, and the existing single-attempt policy stays in place. Quiz opening, attempts, scoring, history and review incur no provider reservation. The reviewed operation policy allows two requests per actor per minute and 12 units per actor per UTC day. Its global policy starts unset and fails closed; the existing shared daily application cap also applies.

Application tests passed 80/80. Lint and the production build passed. The actual installed SDK exercised token counting and quiz generation through the no-network fixture. Results from the deterministic validation corpus:

| Measure | Observed or prepared |
| --- | --- |
| Valid quiz specimens accepted | 3 |
| Invalid quiz specimens rejected | 14 |
| Count and format compliance among valid specimens | 3/3 each |
| Fabricated evidence IDs and selected-scope violations accepted | 0 |
| Maximum provider operations per generation | 2 |
| Paid provider operations | 0 |
| Citation metadata, scoring, pre-submission payload, unauthorized access, partial publication and concurrent submission | PostgreSQL assertions prepared; runtime verification pending |

The DB fixtures exercise all correct, all incorrect, mixed and unanswered scoring, duplicate submissions in parallel, replay, retake history, unauthorized attempts, source change before publication and revocation afterward. The browser fixture checks configuration, payload isolation, scoring, source review, reload, retake and revocation. The agent sandbox denied Docker and loopback Supabase access. Database suites stopped before fixtures and no migrations were applied. These tests cannot establish live Gemini educational accuracy.

## Local migration and integration verification

Run from the repository root in Mac Terminal using the existing isolated local stack and its usual PostgreSQL authentication:

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
export SUPABASE_TELEMETRY_DISABLED=1
export PGHOSTADDR=127.0.0.1 PGSSLMODE=disable PGCONNECT_TIMEOUT=4
local_psql() { psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }

docker port supabase_db_focusroom-phase2-stage 5432/tcp | grep -E ':54322$' &&
local_psql -f tests/integration/quizzes/preflight.sql &&
local_psql -f supabase/migrations/20261215000100_document_quizzes.sql &&
local_psql -f tests/integration/quizzes/postflight.sql
```

```bash
npm test
npm run lint
npm run build
node --test --test-concurrency=1 tests/integration/{documents,retrieval,grounding,tutoring,quizzes}/database.test.mjs
```

Run the quiz browser suite with the same isolated Playwright installation and no-network launcher as the grounding and tutoring suites. The command below is for an idle isolated local stack. It temporarily gives only the new quiz operation two available units, restores its exact prior cap on shell exit, leaves the shared cap in force and preserves all consumed counters. The read-only preflight stops if the shared cap has fewer than two remaining units.

```bash
export FOCUSROOM_BROWSER_TOOLS="/absolute/path/to/isolated-playwright-installation"
(
  set -e
  quiz_previous_cap="$(local_psql -Atc "select coalesce(global_daily_units::text,'NULL') from focusroom_security.quota_policy where operation='quiz_generation'")"
  [[ "$quiz_previous_cap" =~ ^(NULL|[1-9][0-9]*)$ ]]
  quiz_launcher=''
  restore_quiz_test() {
    if [[ -n "$quiz_launcher" ]]; then
      kill "$quiz_launcher" 2>/dev/null || true
      wait "$quiz_launcher" 2>/dev/null || true
    fi
    local_psql -c "update focusroom_security.quota_policy set global_daily_units=$quiz_previous_cap where operation='quiz_generation'"
  }
  trap restore_quiz_test EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  local_psql -c "update focusroom_security.quota_policy set global_daily_units=greatest(coalesce(global_daily_units,0), 2 + coalesce((select units from focusroom_security.quota_global_window where operation='quiz_generation' and day_start=(statement_timestamp() at time zone 'UTC')::date),0)) where operation='quiz_generation'"
  local_psql -f tests/integration/quizzes/browser-quota-preflight.sql
  export FOCUSROOM_GROUNDING_MOCK=isolated-local
  export FOCUSROOM_GROUNDING_NONCE="$(openssl rand -hex 16)"
  NODE_OPTIONS="--import=./tests/fixtures/grounding/gemini-mock.mjs" \
    node scripts/phase3/start-local-next.mjs --production &
  quiz_launcher=$!
  quiz_ready=0
  for ((quiz_poll=0; quiz_poll<120; quiz_poll++)); do
    kill -0 "$quiz_launcher" 2>/dev/null
    if curl --fail --silent --max-time 1 --output /dev/null \
      -H "x-focusroom-grounding-mock: $FOCUSROOM_GROUNDING_NONCE" \
      http://127.0.0.1:3000/__focusroom_grounding_mock; then
      quiz_ready=1
      break
    fi
    sleep 1
  done
  test "$quiz_ready" -eq 1
  node --test --test-concurrency=1 tests/integration/quizzes/browser.test.mjs
)
```

For prior browser checks, use the [Phase 5E verification commands](phase5e-langgraph-study-assistant.md#exact-local-verification). For the outstanding Phase 2–4 suites, use the [existing runtime procedures](phase4-room-remediation.md#local-verification-reference) against the normal launcher.

**Rollback.** Restore the previous app artifact and revoke execute on the additive quiz RPCs from their application roles. Keep the private quiz and attempt tables and quota counters. The documented privileges can be restored from the migration's final grant section after app restore and postflight. Do not rerun the migration over existing data.

```sql
revoke execute on function public.list_focusroom_quiz_documents(), public.prepare_focusroom_quiz(uuid[]),
  public.focusroom_quiz_workspace(text,uuid,uuid,jsonb) from authenticated;
revoke execute on function public.claim_focusroom_quiz(uuid,uuid), public.release_focusroom_quiz(uuid,uuid),
  public.publish_focusroom_quiz(uuid,text,uuid,uuid,text,text,text,integer,uuid[],jsonb,jsonb) from service_role;
```

## Browser document picker follow-up

The operator confirmed that the migration, security postflight and all five Phase 5B–5F.1 database scenarios passed. The first browser attempt stopped at the document checkbox count before it requested quiz generation.

The original test called Playwright's immediate `count()` after navigation. The quiz page waits for the server-side library and document reads, and the root loading boundary can still be visible when navigation completes. This makes a rendering race plausible. The exact runtime cause remains unconfirmed because the agent sandbox could not connect to the mock server or Supabase. Source inspection shows the checkbox's accessible label comes from the enclosing label and the published document title. The old fixture gave both owners the same title, so the checkbox count could not distinguish their identities.

The applied listing RPC returns the newest 50 ready personal documents for the current assured actor. It checks live Storage provenance and verifies that the indexed chunk count matches the actual rows with vectors and source offsets. The coverage RPC additionally uses the Phase 5C selected-ID preflight before returning chunks. Phase 5B's completeness constraint binds the verified digest to matching expected/indexed counts, and the Phase 2 ready constraint pins the embedding model. No database correction was indicated for the published fixture. Listing eligibility does not promise enough distinct material for a particular quiz topic or count.

- `tests/fixtures/quizzes/documents.mjs` accepts a distinct title for the stranger fixture and returns the expected title with the fixture ID.
- `tests/integration/quizzes/browser.test.mjs` checks listing and coverage with both authenticated fixture identities, verifying each owner's document independently and rejecting the other owner's document. It waits for the owner's exact checkbox to be visible before asserting one match, zero stranger matches and successful selection. Existing answer-key, score, reload, retake and revocation assertions remain in place.
- On failure before generation, the probes report only safe RPC status/code, ownership and title-match booleans, and row or chunk counts. The UI diagnostic distinguishes the quiz heading, configuration form, native labels, role matches, known errors and the empty picker, with the navigation status. It emits no request headers, raw response body, document text or answers.

Application tests passed 80/80. Lint, the production build and browser test syntax check passed. The browser rerun stopped at the mock challenge with loopback `EPERM`, before Chromium or fixture setup. No application code, SQL migration or quota setting changed.

### Exact rerun after the picker fix

Use the already-migrated local stack. Run the [mocked browser block above](#local-migration-and-integration-verification), including its read-only quota preflight and temporary quiz-cap restoration. Skip the migration block. The browser invocation inside the attested mock session is:

```bash
export FOCUSROOM_BROWSER_TOOLS="${TMPDIR%/}/focusroom-phase4-browser.Y83eWw"
node --test --test-concurrency=1 tests/integration/quizzes/browser.test.mjs
```

If that prior Playwright directory is absent, set `FOCUSROOM_BROWSER_TOOLS` to the isolated installation used for the previous browser run. A repeated picker failure now prints the fixture and UI diagnostics without reaching provider generation.
