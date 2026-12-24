# Phase 5G security and reliability review

## Verification status

On Node 24.4.1 the application suite passed 110/110, lint reported no warnings or errors and the production build generated 55/55 pages. Next 15 emitted its next lint deprecation notice. The offline verification harness passed the success, failure and missing-mock cases. Two configured server secret values were checked against 106 built client JavaScript and map files with zero literal matches. This check covers only those exact values.

Docker denied socket access during preflight. No database migration, postflight, live RLS test, query benchmark or Playwright run completed in this environment. The findings below reflect source review and isolated tests. Keep live verification open. No paid calls or deployment were performed.

## Findings and changes

| Area | Finding and action |
| --- | --- |
| Shared Gemini client | An SDK signal alone could leave a caller waiting. The client now races abort against provider work, rejects late results, checks counts and generation bounds, and rejects empty, oversized or explicitly incomplete output. The installed SDK maps one attempt to zero retries. |
| Room AI | Room metadata and stored messages are untrusted JSON. Only server-loaded history enters the prompt. The route rechecks active membership after counting tokens. Duplicate requests are blocked during streaming. Abort, stream errors and cancellation release the lock, signal the provider and request iterator cleanup. The UI clears partial failures, offers Stop and isolates room state by room ID. |
| Note summaries | Plain generation previously flattened the instruction boundary. Instructions now use the system field. Drafts, metadata and intermediate summaries remain data. Only owners can submit drafts. After each step, the action checks current ownership, deletion, stored version where applicable and explicit reader/editor access. Revoked shares stop the merge and suppress results. |
| Document ingestion | A parser attempt now requires the current actor, MFA policy, processing lease, token, object version, MIME, owner and active room membership where applicable. It checks again before reserving embeddings and publishing. Invalid binary text, empty extraction and invalid float32 vectors fail closed. Worker errors expose controlled messages. Failed uploads keep same-object retry and lease recovery. |
| Retrieval, citations and tutoring | Reviewed scoped retrieval, persisted turn selection, answer publication and citation reads against current document access, object identity, evidence and answer revision. Thread operations now have bounded reads and overlapping answer work is suppressed. Citation access revocation does not erase historical text already delivered. |
| Quizzes, flashcards and study notes | Quiz and deck actions now repeat the authenticated source snapshot comparison after claiming a request, matching study notes. Changed evidence stops before reservation. Publication still checks identity, assurance, claim and evidence. Review events and quiz submissions keep their existing database idempotency. Study-note workspace calls now invoke the protected user check before RPC access. |
| Session summaries | Suppress overlapping work per actor and session. Retain authorized session snapshots, extractive chat references and verified activity. Publication rechecks current actor, assurance and source fingerprint. There is no audio/video transcription path. |
| Revision | Invoke the protected identity check before the user RPC. Deterministic scheduling stays provider-free. The starter document link now targets the upload workspace at /doubt-solver. |

## Boundaries and residual risk

- The only forward migration is `20261220000100_ai_reliability.sql`. Apply it before using the new upload action. It adds an RLS-protected private counter with no application grants. The authenticated definer RPC uses an empty search path, UTC, auth.uid() and the existing assurance policy. A verified factor requires AAL2. The service-only quota and publication functions remain separate. Existing migrations are unchanged.
- The runner checks previous feature grants and RLS, the new RPC, service-only reservation, index validity and counter isolation. It tests a stale lease, an outsider, a false token and atomic rollback on shared budget exhaustion. These live checks remain pending.
- Prompt separation limits injection. Model text can still be wrong. Source checks establish access and provenance, not semantic correctness. Access can change after a request is sent. Cancellation cannot retract input already transmitted or output already read.
- Process-local locks suppress overlap in one worker only. Existing database claims protect durable generation jobs across instances. Other simultaneous requests on separate instances can each reserve usage. The shared ledger remains the cost boundary.
- Set `FOCUSROOM_AI_METRICS=1` on the server for allowlisted phase, outcome, elapsed milliseconds and reservation units. No request text, errors, document IDs, actor IDs or keys are logged by this instrumentation. A successful transport event does not establish a valid study artifact. Monitor denied reservations, duplicate requests, timeouts and extraction failures separately.
- Four new indexes follow the latest completed attempt, card revision, recent summary and finished study session queries. Their latency benefit and write overhead need representative EXPLAIN ANALYZE measurements. Ordinary index creation in this transaction can block writes on busy tables.

See [cost controls](phase5g-cost-controls.md) and [local verification](phase5g-verification.md).
