# Mac Terminal runbook

Run in the existing project with Node 24, installed project dependencies, Docker Desktop, Supabase CLI, and the dedicated local stage through Phase 5F.1. Keep port 3000 free and avoid simultaneous stage use. The stage must use local Mailpit confirmation templates, MFA and the existing collaboration policies. No Gemini key is required.

```bash
cd "$(git rev-parse --show-toplevel)" &&
bash scripts/phase5h/verify.sh all
```

This command runs the offline suite first. It checks the local Docker socket, project ID, named container, ports 54322 and 54321 and schema identity. It accepts the existing config.jsonc or config.toml. If the stack is stopped it requires the existing named database volume before starting Supabase. A missing volume, failed identity check or unavailable Docker socket stops the run. Do not initialize a replacement stack.

The runner verifies prerequisite postflights then checks flashcards, study notes, session summaries, revision and AI reliability in order. An absent marker invokes the phase's preflight-protected forward migration. Existing markers trigger postflight only. A broken postflight stops the run. There is no Phase 5H schema change. These local psql scripts do not update hosted migration history.

The database stage runs the Phase 3 privilege check, auth and collaboration tests, rollback-only quota check and ten AI fixture suites. Production-mode browser verification runs HTTP, auth, collaboration and eight AI browser suites against one loopback server with a synthetic key and a nonce-verified Gemini mock. The launcher will stop on a port conflict. Set FOCUSROOM_BROWSER_TOOLS to an existing directory containing node_modules/playwright if installed. Otherwise the runner installs Playwright and Chromium, which requires network access.

## Resume in the same working directory

| Command | Scope |
| --- | --- |
| `bash scripts/phase5h/verify.sh offline` | Application tests, redirect helper, local evaluation, stubbed cleanup, lint and build |
| `bash scripts/phase5h/verify.sh runtime` | Checkpoint-aware migration verification, database and browser suites |
| `bash scripts/phase5h/verify.sh database` | Existing fully migrated stack, database suites only |
| `bash scripts/phase5h/verify.sh browser` | Existing fully migrated stack, browser and HTTP suites only |

The script stops at the first failure. Inspect port ownership with `lsof -nP -iTCP:3000 -sTCP:LISTEN`. Only stop a process you recognize. Run outside a terminal sandbox that denies Docker or Chromium. A stale .phase5h-verifying directory inside the stage indicates an interrupted run. Check for active processes and verify policy caps before removing an empty stale lock.

## Data protection

The runner never resets or reseeds the database. It skips the legacy Phase 2 rebuild and quota-reset harness. Fixtures use synthetic users and resources. Local auth tests can leave test accounts and Mailpit messages. Browser reservations remain in the usage ledgers. No blanket cleanup of users, documents or consumption is performed.

After the mock challenge, the AI browser harness snapshots six global caps and the application cap including null values. It raises only the required headroom, then restores those policy fields transactionally on exit, error, HUP, INT or TERM. A failed restoration raises an error and prints the recovery SQL. A hard kill, power loss or unavailable database can defeat traps. For this reason keep a backup of the local policy values and do not edit caps concurrently. Verify both policy tables after an abnormal exit. Never reset usage counters.

## Review archive

Recreate the source review snapshot from this workspace with `python3 scripts/phase5h/archive.py`. Verify it from the project root using:

```bash
shasum -a 256 -c phase5-review.zip.sha256 &&
review="$(mktemp -d)" &&
unzip -q phase5-review.zip -d "$review" &&
(cd "$review" && shasum -a 256 -c SHA256SUMS)
```

The ZIP is a review snapshot. Run application verification in the actual working project. The included manifest covers every payload file except itself. The detached digest covers the ZIP including the manifest.
