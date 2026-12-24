# Security, performance and release decision

**Phase 5 production sign-off is withheld.** Local implementation and synthetic evaluation are documented. No live deployment decision can be inferred from the offline exit code.

## Findings

| Priority | Evidence | Required next check or control |
| --- | --- | --- |
| Release blocker | Genuine excerpts were accepted as answers to unrelated questions. A wrong quiz key and wrong flashcard back survived structural validation. | Add adversarial relevance and answer-consistency gates. Recheck the negative controls, especially negation and contradictory passages. Require review where correctness is uncertain. |
| Release blocker | Access was denied before SDK work on mocked preflight failures. Injected foreign rows never reached generation. Live isolation is unverified. | Run authenticated cross-user, storage, revoked room/share, MFA, RPC privilege and RLS cases on the staging database. Any unauthorized result blocks release. |
| Release blocker | No paid evaluation or human review was authorized. | Agree acceptance thresholds and a spend ceiling before a separate held-out evaluation. Record reviewer outcomes and model identifiers. |
| Operational | Process-local duplicate guards and per-process parser limits cannot coordinate replicas. Database claims and quotas provide shared controls. | Exercise simultaneous claims, lease expiry, cancellation, concurrent reviews and shared-cap exhaustion. Verify idempotent scoring and publication. |
| Operational | Selected retrieval misses and rejected foreign results accounted for 80 unused reserved units in this mock run. | Compare reservations and observed calls. Keep fail-closed budgets and avoid automatic refunds after ambiguous failures. |
| Operational | Only graph CPU and local stub latency were sampled. | Measure real streaming first byte, completion, recovery and p95 under representative concurrency. Inspect query plans for the four 5G indexes and pgvector search. |
| Privacy | Clips, prompts and exact excerpts may contain sensitive material. Access revocation cannot retract data already delivered. | Review provider data handling, retention, deletion, logging and access to previously saved artifacts. No voice/video transcription is claimed. |

## Production readiness checklist

- [x] Application regression suite, lint and production build passed locally.
- [x] Offline ranker, graph, scheduler arithmetic, negative controls and recommendation fixtures recorded.
- [x] Stubbed runner cleanup tested on success, error and failed mock challenge.
- [ ] Verify staged migration state and backups. Rehearse forward recovery without a database reset.
- [ ] Run all database, Mailpit authentication, MFA, privilege, collaboration and browser suites. Verify cap restoration against recorded values on success and interruption.
- [ ] Verify source revocation after generation, citation reopen, concurrent scoring, queue ordering and review replay.
- [ ] Resolve semantic negative controls and document human-reviewed live model quality, unsupported-question abstention and difficulty coverage.
- [ ] Review global budgets, alerts, timeout rates, cancellation behavior, input limits and representative query plans.
- [ ] Confirm managed storage policies, Realtime authorization, TURN/media behavior and deployment secrets in the intended environment through a separately authorized review.
- [ ] Obtain reviewer approval with dated evidence and remaining risk owners.

No completion box represents an unexecuted production or staging test.

## Additional observed local results and live evaluation gate

The operator reports 11 database integration tests and all 8 combined browser scenarios passed on the local stack using mocked provider responses. Together with the 111 application test result, the recorded local automated totals are 111 application tests, 11 database tests and 8 browser scenarios passed. Real Gemini evaluation has not run.

A bounded live evaluation plan is documented in [evaluation.md](evaluation.md). It is capped at 8 provider operations, two synthetic embeddings, 13,750 generation input tokens and 2,512 generation output tokens. Its cost is not expressed as dollars until the model alias resolution and official rate are confirmed at authorization time. Explicit authorization and a spending ceiling are required before execution.


## Provider authorization status

Configured IDs are `gemini-flash-latest` and `gemini-embedding-2`. The generation alias target is not verified from repository configuration. A proxy estimate using current Gemini 3.8 Flash Standard rates and Gemini Embedding 2 text rates is capped at $0.020 USD for the planned 8 operations and token ceilings. Free-tier token pricing is listed as free, but eligibility and available quota are project-dependent and its data-use terms differ. Do not execute until the actual model resolution and spending ceiling are confirmed and explicit authorization is received. See the detailed calculation and official links in [evaluation.md](evaluation.md).
