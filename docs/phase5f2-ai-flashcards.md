# Phase 5F.2 · Document-grounded flashcards

## Initial audit

The Doubt Solver treats flashcard requests as unsupported. The workspace has no active flashcard or review feature. Quizzes already enumerate bounded coverage after the Phase 5C selected-document authorization check, reduce duplicate and overlapping chunks, validate structured Gemini output, and bind published content to exact Storage versions and chunk fingerprints. Their private schema and MFA-guarded RPCs provide the pattern for flashcards. Flashcards reuse the existing coverage and source checks. Review scheduling does not use Gemini.

## Generation and persistence

- `app/(dashboard)/flashcards/page.jsx`, `lib/auth/rules.js`, `components/layout/MainLayout.jsx` and `components/flashcards/FlashcardWorkspace.jsx` provide the protected route, navigation, document picker, library, review and unscheduled practice.
- `lib/flashcards/deck.mjs` prepares and validates the model request and response. `app/actions/flashcards.js` authenticates, checks coverage, claims the request, reserves quota, invokes Gemini, validates the complete response, refreshes identity and publishes.
- `supabase/migrations/20261216000100_document_flashcards.sql` adds private decks, generation claims, per-card review state and review events. Deck content and its source snapshots are immutable through the app. Publication and initial card state commit in one transaction. RLS is enabled and app roles have no direct table grants. The authenticated workspace RPC enforces current MFA and ownership. Claim, release and publication are service-role RPCs. The library returns the newest 30 decks. Deck deletion is deferred.

Select one to three fully indexed personal documents. The existing quiz listing and coverage RPCs exclude room sources and legacy or incomplete sources. Coverage uses up to 20 representative chunks per document from the existing RPC, interleaves documents, promotes topic matches and packs up to 16 deduplicated passages into 12,000 characters. A nontrivial topic must match at least one candidate passage. The packed evidence must include each selected document. The thresholds for 5, 10, 15 and 20 cards are 3, 5, 8 and 10 distinct passages, respectively. Each passage can support up to two cards. Insufficient evidence stops generation and suggests a smaller deck or more material. No query embedding or general-knowledge fallback is used.

Gemini receives separate system instructions and JSON data containing the configuration and untrusted evidence. The response is `{cards:[{front,back,type,reference,excerpt}]}`. Fronts are capped at 180 characters, backs at 420 and exact supporting excerpts at 360. Mixed decks contain half definitions rounded up, with conceptual cards filling the rest. The validator rejects the whole deck for bad counts, types, references, source metadata, duplicated or near-duplicated fronts, repeated front/back text, quote mismatch or excess use of one passage. Trusted provenance comes from selected chunks, including document IDs, physical pages, normalized offsets, Storage object IDs and versions, and SHA-256 passage digests. Exact quotations establish structural grounding. Factual correctness of the card and educational suitability require separate evaluation.

Publication and workspace RPCs check the live Storage and chunk snapshots. Source changes redact the entire deck in the library and deny deck, queue, review, summary and preview access. Historical review events stay private. A subsequent access check clears displayed protected content when a source is unavailable. Content already delivered to a browser or copied by a user cannot be recalled. Plain-text sources display passage references.

## Scheduling and request accounting

This is a simplified interval-based scheduler. A new card has revision zero and no due date. Again adds one lapse on every committed failure, resets the day interval to zero and schedules the card for ten minutes later. Hard, Good and Easy schedule one, three and seven days for new or relearning cards. For previously scheduled cards they multiply the current interval by 1.2, 2 or 3, respectively, round to the nearest whole day with positive halves rounded up, and clamp to 1–180 days. Database `timestamptz` values use the server clock. Each scheduling day is an elapsed 24 hours, including across daylight-saving changes. Dates display in the browser's local timezone.

The queue takes up to 20 cards, ordered by oldest reviewed due date first, then new cards by ordinal. Future cards are omitted. Each session keeps a fixed queue and Again does not insert an immediate repeat. Practice can display all cards without affecting scheduling. Session summaries count actual committed events. Rating distributions indicate self-assessments.

The review RPC derives the actor, rechecks the deck and source snapshots, serializes repeated event IDs, and locks the review-state row. A valid rating updates state and inserts its event in one transaction. A matching replay returns the stored scheduling outcome with current progress and session totals. A reused ID with different inputs conflicts, competing stale revisions fail, and a session cannot record the same card twice. Client-supplied dates, intervals and counters are absent from the API.

The request deadline is 45 seconds, with up to 30 seconds for the combined provider work and a 75-second actor lease. A saved request identifier recovers the deck after an ambiguous response without another provider call. Another in-flight request for that actor cannot claim generation. An authorized request reserves two units from `flashcard_generation`, with two requests per actor per minute and ten units per day. Its global cap starts unset and fails closed, alongside the existing shared application cap. The provider wrapper makes at most one token count and one structured generation, with zero embeddings and no automatic retries. Scope or evidence failures, competing claims and completed replays use zero provider operations. Library, practice, previews, reviews and summaries use zero provider operations and quota.

## Verification and local rollout

### Runtime verification on 24 December 2026

**Blocked at preflight.** The local staging config.jsonc identifies focusroom-phase2-stage with API port 54321 and database port 54322. Docker info, Supabase status and start, and the verification runner's container check all failed with Docker socket permission errors. Direct psql access to 127.0.0.1 on port 54322 also returned EPERM. Live database identity, rollback and installation status remain unknown. Preflight exited 1 before executing SQL. Migration, postflight, database tests and browser tests did not run. No caps or counters changed.

Node 24.4.1 and psql 17.12 were available. Playwright 1.65.2 was installed offline in an isolated temporary directory and its Chromium 1255 executable was present. lsof showed no visible listener on port 3000. The sandbox denied a bind probe, so availability remains unconfirmed. No server was stopped. A simulated browser preflight failure previously triggered cleanup with the original NULL and numeric caps and preserved the failure exit code. Live restoration still needs verification.

A subsequent retry reproduced the Docker socket denial in both Docker info and Supabase start. Direct psql again returned EPERM and preflight exited 1 before SQL execution.

Resume at preflight with Docker and loopback access. If flashcard objects already exist, inspect the installation and run postflight before deciding whether any repair is needed. Never reapply a committed migration.

Application tests passed 83/83 on Node 24. Lint and the production build passed. Both new integration files passed syntax checks.

The deterministic corpus accepts four valid configurations spanning all card counts and types and rejects twelve invalid specimens. All four valid outputs match the requested count and type distribution. The tested invalid scopes, fabricated IDs, duplicate fronts and mismatched excerpts are rejected. The mocked action verifies quota, unauthorized and insufficient sources, provider failure, malformed JSON and refusal to publish revoked sources. No paid operations were made. The ten fixed-clock SQL scheduling cases, integration coverage for concurrency and revocation, and the browser workflow require the isolated local stack. They remain unverified in the agent sandbox, where Docker verification and the loopback mock challenge were blocked. Live Gemini accuracy and learning outcomes remain unverified.

Run these commands in Mac Terminal with the existing isolated local Supabase stack idle and port 3000 free. The runner checks the Docker port and uses psql inside the named stage container. Migration repeats the read-only preflight and stops if any flashcard relation, function or policy exists. After a successful install, resume from postflight.

```bash
cd "$(git rev-parse --show-toplevel)"
verify=tests/integration/flashcards/verify.sh
bash "$verify" preflight &&
bash "$verify" migrate &&
bash "$verify" postflight &&
bash "$verify" database &&
bash "$verify" browser
```

The browser step uses FOCUSROOM_BROWSER_TOOLS if set or installs isolated Playwright and Chromium in a temporary directory. It requires a successful mock challenge. It raises only the caps needed for two additional units and restores the original caps on exit, failure, HUP, INT or TERM. It never resets usage counters. Forced termination or losing database access can prevent cleanup. Restored caps may leave no headroom for additional operations.

Use the earlier suite procedures for the quiz, grounding, tutoring and Phase 2–4 browser regressions. [Phase 5F.1 verification](phase5f1-ai-quizzes.md#local-migration-and-integration-verification)

For rollback, restore the previous application artifact and revoke these grants. Keep private deck and review data and quota counters. Restore the grants from the additive migration after resolving the issue and rerunning postflight.

```sql
revoke execute on function public.focusroom_flashcard_workspace(text,uuid,integer,uuid,integer,text,uuid) from authenticated;
revoke execute on function public.claim_focusroom_flashcards(uuid,uuid),
  public.release_focusroom_flashcards(uuid,uuid),
  public.publish_focusroom_flashcards(uuid,text,uuid,uuid,text,text,text,integer,uuid[],jsonb,jsonb) from service_role;
```
