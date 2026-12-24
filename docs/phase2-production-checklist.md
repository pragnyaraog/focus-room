# Phase 2 production migration checklist

**Deployment approval is pending.** The initial full local
run passed 22 of 23 scenarios. The corrected targeted test passed five of five attempts before the
negative observation period was extended to six seconds. The updated full suite and a separate
legacy upgrade rehearsal still require recorded results.

## Required evidence and approvals

- [ ] Application and QA owners sign off on all 23 scenarios in the migrated local stack and on the separate legacy rehearsal. Attach the SQL postflight, matching before/after fingerprints, security assertions and Realtime delivery results.
- [ ] Database owner reviews an updated read-only production fingerprint, exact ordered SQL and known data exceptions. Resolve short or mixed-case room codes, historical match identifiers, ownership mismatches and document provenance risks without rewriting records by default.
- [ ] Supabase administrator confirms an approved Storage owner executor and validates the provider policy operation. Optional private Broadcast/Presence remains outside the required release.
- [ ] AI budget owner approves per-operation and shared daily caps, provider-side spending protections and retention scheduling. Test caps are local fixtures.
- [ ] Application and operations owners approve the coordinated compatible application revision, maintenance window, fail-closed traffic gates, migration ledger, monitored rollout and named recovery decision-maker.
- [ ] Data owner approves any later legacy-document re-indexing or deletion, ambiguous message reconciliation, account-deletion FK changes, and retention choices separately.

## Backup and recovery

- [ ] Capture a provider restore point and an encrypted independent, version-compatible backup. Record the consistency point, export scope, roles and ACLs, baseline metadata, bucket settings, object inventory or integrity checks, and migration file checksums. Back up Storage bytes separately from database metadata and verify the private archive.
- [ ] Rehearse restoration in a separate isolated service. Verify Auth identity links, Storage ownership and access, retained message IDs, note shares, and vector dimensions and integrity. Establish recovery time and point expectations and a process for reconciling writes after the checkpoint.
- [ ] In the approved window, hold traffic and background workers. Apply the required files in manifest order using authorized executors. Record each committed file. A failed file rolls back its transaction; earlier files may remain committed. Stop at the first failure.
- [ ] Prefer a forward correction or compatible application rollback while preserving the hardened access boundaries. For a provider restore, recover into a separately authorized isolated environment, reconcile post-checkpoint writes, and obtain explicit approval before any production switchover.
- [ ] Before reopening traffic, run effective ACL and RLS postflight, user-scoped smoke tests, Realtime checks and quota checks. Monitor authorization failures, replication lag, error rates and quota exhaustion during the approved observation window.
