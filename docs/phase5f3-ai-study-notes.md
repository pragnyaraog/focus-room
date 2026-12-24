# Phase 5F.3 · AI study notes

Open **Notes → AI study notes**. Choose one to three fully indexed personal documents, a title and a format. Generation saves a private study note automatically. Existing personal and shared notes keep their normal editor and permission model. Study notes cannot be shared through normal note IDs.

## What the model can write

Gemini selects and organizes exact excerpts. Each topic heading must appear in its excerpt. The model receives opaque passage references and document identifiers with the selected evidence. It cannot supply source titles, page numbers or offsets. Every selected document must be cited. Explanation, key concept and revision blocks are required. The prompt requests definitions and important formulas when supported. Insufficient evidence or invalid output prevents publication. This extractive design can omit material or lose context. Exact matching does not establish the accuracy of the original documents or the model's categorization.

| Format | Blocks | Maximum characters per excerpt |
| --- | --- | --- |
| Concise | 3–6 | 260 |
| Detailed | 5–16 | 540 |
| Exam-focused | 4–10 including at least two revision points | 360 |

Edit or rename starts with a working copy. A saved edit is labeled separately so the original citations remain auditable. Copy and plain-text export fetch the current authorized version and include the verified excerpts. Already delivered content cannot be recalled. Deleting a study note permanently removes it, including its edits. An owner can delete a revoked entry without opening it.

## Access and accounting

The forward migration is `supabase/migrations/20261217000100_document_study_notes.sql`. It uses the existing indexed-document picker, selected-document coverage RPC and live citation lookup. It has no dependency on flashcard tables. Two private tables have RLS and no direct application grants. Only authenticated users can call the workspace RPC. It requires current MFA assurance, derives the owner and checks source snapshots. Only service-role RPCs claim, release and publish. Publication checks the actor's assurance and locks source records to verify Storage identity, version, chunk digest, location and exact text. Concurrent edits and deletes require the current revision.

Coverage is capped at 16 deduplicated passages within 12,000 characters. The server checks selection twice before generation and refreshes identity before publication. The request deadline is 45 seconds, the provider deadline is 30 seconds and the claim expires after 75 seconds. Each generation reserves two units for at most one token count and one structured generation. No new embeddings or automatic provider retries are requested. A successful request ID can recover the saved result. The actor limit is two requests per minute and ten units per day. The global operation cap starts unset and fails closed. The shared application cap also applies.

## Local verification

Application checks passed on Node 24 with 88 tests, clean lint and a successful production build. Both integration files and the Bash runner passed syntax checks. A simulated quota preflight failure returned exit 42 and invoked restoration with the original NULL operation cap and numeric shared cap. Docker socket access was denied before SQL preflight. The migration, role checks, database suite, mocked Chromium workflow and live quota restoration remain unverified. No live Gemini evaluation was performed.

Use the existing isolated stage with Docker running, no other quota users and port 3000 free. Run in Mac Terminal. If Playwright is not already configured, the browser step installs it and Chromium in an isolated environment. The launcher builds a separate production test app and requires the local no-network mock challenge.

```bash
cd "$(git rev-parse --show-toplevel)"
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq@17)/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export SUPABASE_TELEMETRY_DISABLED=1
verify=tests/integration/study-notes/verify.sh
supabase start --workdir "$FOCUSROOM_STAGE_DIR" &&
bash "$verify" preflight &&
bash "$verify" migrate &&
bash "$verify" postflight &&
bash "$verify" database &&
bash "$verify" browser
```

After a committed migration resume at postflight or the failed test stage. The runner refuses to reapply existing study note objects. The database stage also runs document, retrieval, grounding, tutoring and quiz regression suites. Browser verification temporarily raises only the two caps that lack headroom. An exit trap restores their exact prior values on success, failure, HUP, INT or TERM without writing consumption counters. A forced kill or database outage can prevent restoration.
