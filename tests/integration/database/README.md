# Phase 2 isolated database verification

## Run the already-started CLI 3.5.0 stack

Use a regular Mac Terminal. The commands assume the stack in `~/focusroom-phase2-stage` was started on
the standard ports, is disposable and is empty of FocusRoom objects. The CLI configuration is
`supabase/config.jsonc` with `db.major_version` set to 17. Start with the application checkout,
where the package dependencies are installed.

```sh
cd "$(git rev-parse --show-toplevel)"
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq)/bin:$PATH"
docker info --format '{{.ServerVersion}}'
SUPABASE_TELEMETRY_DISABLED=1 supabase --version
psql --version
node --version
FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage" \
FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only \
bash tests/integration/database/run-local-phase2.sh
```

The runner binds host SQL to `127.0.0.1:54322/postgres` and compares its server identity with the
project's Docker database. It checks both published ports, PostgreSQL 17, the application executor,
the container-local admin, and the empty app state before any writes. It reads keys only from
`supabase status --workdir "$HOME/focusroom-phase2-stage" -o env`, into owner-only files. It does
not use the application's environment files. It uses PostgreSQL `postgres` for application objects
and runs the Storage policy files and extension provisioning through the isolated container's
`supabase_admin` executor. It never changes executor privileges automatically. If local container
names or admin access differ, check `docker ps --format '{{.Names}} {{.Ports}}'` and verify the
actual project and local admin role before adjusting the runner.

The runner applies the application baseline, Storage baseline, catalog and legacy preflight queries,
forward 00100, managed Storage 00150, then forward 00200 through 00700. It performs SQL privilege and
RLS assertions, configures test-only quota caps, requests a PostgREST schema reload, creates synthetic
fixtures, and runs the suite. The 23 tests cover all original 22 scenarios plus the document-source
deletion regression. The run temporarily permits three additional paid units and restores the prior caps on exit. No AI provider is invoked.
Optional private Realtime and whiteboard migrations are outside this run.

A failed command exits nonzero and prints its stage and log directory. Migration logs include
PostgreSQL error codes and source locations (managed SQL sent on stdin reports its statement line
where available). Integration output includes failing test names and assertions. Read
`integration.log` for the suite and the specific named stage log for SQL failures. Each SQL file
commits independently. On a partial migration, inspect the completed stage logs and the resulting
schema before resuming the failed step. The full runner refuses to replay against a partial schema.
Keep `cli-status.env`, `test.env`, `jwts.env` and fixture data private when sharing logs.

## Manual setup and individual commands

Use a new local Supabase CLI project with PostgreSQL 17, the matching pgvector family, Auth, Storage and Realtime. Reserve the standard CLI ports exclusively for this disposable stack. Use Node 24, Docker, the Supabase CLI and a PostgreSQL 17-compatible `psql`. The seed and tests use synthetic identities and loopback endpoints. Keep production environment files, tunnels and hosted project credentials outside this run.

On the inspected Mac, Docker Desktop and CLI 28.0.1 are present, but the daemon is unavailable. The Supabase CLI is missing. The PostgreSQL 17.5 client and Node.js 24.4.1 are installed outside the default PATH. Run the following from a regular Mac Terminal. [Docker Desktop for Mac](https://docs.docker.com/desktop/setup/install/mac-install/) · [Supabase CLI installation](https://supabase.com/docs/guides/local-development/cli/getting-started)

```sh
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq)/bin:$PATH"
brew install supabase/tap/supabase
open -a Docker
# Continue after Docker Desktop reports that its engine is running.
docker info --format '{{.ServerVersion}}'
supabase --version
psql --version
node --version
```

On another Mac, install missing client tools with `brew install node@24 libpq`.
Record the CLI version and container image tags used for the rehearsal.

From the application root, prepare the disposable project. `supabase init` creates config in the temporary project, so its startup cannot discover the repository's migration files.

```sh
umask 077
focusroom_repo="$PWD"
focusroom_stage="$(mktemp -d /tmp/focusroom-phase2-stage.XXXXXX)"
cd "$focusroom_stage"
supabase init
```

Set `db.major_version` to 17 in the generated configuration. In TOML, put `major_version = 17`
under `[db]`. In JSONC, set `"major_version": 17` inside `"db"`. Then continue. [CLI configuration](https://supabase.com/docs/guides/local-development/cli/config#dbmajor_version)

```sh
SUPABASE_TELEMETRY_DISABLED=1 supabase start
supabase status -o env > "$focusroom_stage/cli.env"
cd "$focusroom_repo"
```

Using the local values printed into `cli.env`, create `$focusroom_stage/test.env` with mode 0600 and these keys. Use the local JWT-based anon and service-role keys from the CLI output, along with the local PostgreSQL URI.

```dotenv
FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
FOCUSROOM_TEST_URL=http://127.0.0.1:54321
FOCUSROOM_TEST_DATABASE_URL=postgresql://postgres:LOCAL_PASSWORD@127.0.0.1:54322/postgres
FOCUSROOM_TEST_ANON_KEY=LOCAL_ANON_KEY
FOCUSROOM_TEST_SERVICE_ROLE_KEY=LOCAL_SERVICE_ROLE_KEY
FOCUSROOM_TEST_FIXTURES=/absolute/path/to/stage/fixtures.json
FOCUSROOM_TEST_JWT_FILE=/absolute/path/to/stage/jwts.env
```

Use a libpq service named `focusroom_phase2_local` pointing to `127.0.0.1:54322/postgres` as the local `postgres` owner, or load the equivalent local libpq connection settings privately. Set up a separate libpq service named `focusroom_phase2_local_storage` for the same loopback database, using the local owner of `storage.objects` or the provisioned local superuser. The app schema executor must create the public objects as `postgres`. Create a third service, `focusroom_phase2_local_bootstrap`, with the local administrator permitted to install extensions. Store service settings and passwords in private libpq files outside the repository. Confirm each role against the same disposable stack. Execute this block in a shell with `set -e` so a failed file stops the sequence. A local stack with pgvector preinstalled outside `public` does not match this baseline. Start with a disposable stack that supports pgvector in `public`.

```sh
set -e
export PGSERVICE=focusroom_phase2_local
local_psql() {
  command psql -X -h 127.0.0.1 -p 54322 -d postgres -v ON_ERROR_STOP=1 "$@"
}
local_psql -c 'select inet_server_addr(), inet_server_port(), current_database(), current_user, version()'
test "$(local_psql -Atc "select current_setting('server_version_num')::integer / 10000")" = 17
PGSERVICE=focusroom_phase2_local_bootstrap local_psql -c 'create extension if not exists vector with schema public; create extension if not exists "uuid-ossp" with schema extensions'
local_psql -f supabase/migrations/fresh/20261208000000_catalog_baseline.sql
PGSERVICE=focusroom_phase2_local_storage local_psql \
  -f supabase/migrations/fresh/20261208000050_storage_catalog_baseline.sql
local_psql -f database/inspection/phase2-preflight.sql
local_psql -f database/inspection/phase2-match-preflight.sql
```

Review the preflight output before continuing. Require zero unexplained policy and column drift,
compatible Storage version fields, expected executor privileges and absence of the prior quota function.
Continue in the same shell so the loopback-only executor and staging variables are available.

```sh
set -e
local_psql -f supabase/migrations/20261208000100_critical_policies_and_grants.sql
PGSERVICE=focusroom_phase2_local_storage local_psql \
  -f supabase/migrations/managed/20261208000150_storage_policies.sql
for step in supabase/migrations/20261208000[2-7]00_*.sql; do
  local_psql -f "$step"
done
local_psql -f tests/integration/database/phase2-privileges.sql
local_psql -f tests/integration/database/phase2-test-quotas.sql
local_psql -c "notify pgrst, 'reload schema'"
node --env-file="$focusroom_stage/test.env" tests/integration/database/seed-phase2.mjs
node --env-file="$focusroom_stage/test.env" --env-file="$focusroom_stage/jwts.env" \
  --test tests/integration/database/phase-2.test.mjs
```

Use a second, independently provisioned isolated stack to rehearse the incremental path. Install the baseline to recreate the exported application catalog, then seed historical rows using isolated Auth-created users and SQL run as the local owner. Include an active and closed room, a member and moderator, short and mixed-case codes for the preflight, valid and unmapped text match keys, old notes and a document with vector(768) chunks and no ingestion metadata. Record aggregate counts and distinguish the synthetic vectors and IDs via a private fixture manifest. Run the preflights, execute the seven forward files and the required Storage step without rerunning the baseline, and verify the legacy IDs, codes, statuses and embeddings against the manifest. Confirm old documents are `legacy_unknown` and unmapped messages are concealed. Use synthetic data for both rehearsals. The fixture script for the automated checks runs after the chain and uses reserved synthetic room codes, so keep those codes available.

For app smoke tests, run the application from a separate copy with local `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. Use the CLI loopback URL and keys. Give the app separate fixture accounts from the automated suite. Inspect owner invite-code access, active room chat, session closure, owner profile settings, accepted match chat, recipient invitation handling, and the notification inbox. Keep paid traffic disabled unless isolated provider credentials and quota settings have been approved for the smoke test. The fixture app budget adds three test units and exists only to verify cross-operation exhaustion.

For optional private topic checks, apply the Realtime policy file using the local Realtime table owner or provisioned local superuser. Verify an anonymous or unrelated private `room:<UUID>` Broadcast/Presence subscription is rejected and a member subscription works before enabling those dormant hooks. Verify that removing a member or closing a room invalidates existing subscriptions within the required revocation window. Postgres Changes and private Broadcast/Presence have separate authorization paths. Retain the private-only Realtime project setting as a condition for any future Broadcast/Presence rollout.

## Recheck room Realtime on a migrated local stack

From Mac Terminal in the application checkout, run the targeted mode against the existing staging
stack. It runs postflight and read-only SQL diagnostics, skips the baseline and migration files,
and makes fresh synthetic accounts and rooms for every attempt. It leaves those synthetic records
in the disposable stack and never reuses the first run's closed rooms or JWTs.

```sh
cd "$(git rev-parse --show-toplevel)"
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq)/bin:$PATH"
FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage" \
FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only \
FOCUSROOM_REALTIME_REPETITIONS=5 \
bash tests/integration/database/run-local-phase2.sh --realtime-only
```

For the original failure, set the log start time to two minutes before the first integration log
was last written. This includes the original run if those Docker logs are still retained.
The runner only reports keyword counts from the local Realtime container. Raw log lines and
credentials stay out of the output.

```sh
original="$HOME/focusroom-phase2-stage/phase2-run.acKbrofM/integration.log"
export FOCUSROOM_REALTIME_LOG_SINCE="$(date -u -r "$(( $(stat -f %m "$original") - 120 ))" +%Y-%m-%dT%H:%M:%SZ)"
```

The test verifies each JWT with Auth and installs it explicitly on the Realtime client. It checks
membership through the actor-bound function, waits for the channel join and the server's Postgres
Changes system acknowledgment, inserts one message, and checks both actors' access to that exact
row over REST. The outsider must receive a control message in a separate room they own before
their non-delivery assertion is accepted. The unauthorized subscription is observed for six seconds after the protected insert returns. Authorized
and unauthorized assertions report independently.

Use `realtime-catalog-before.log` and `realtime-catalog-after.log` to compare publication membership,
primary keys, replica identity, effective SELECT grants, RLS and logical slot state. If the join
succeeds but the Postgres Changes acknowledgment never arrives, investigate subscription startup
rather than editing RLS. If exact-ID REST visibility succeeds but delivery still fails after the
acknowledgment, compare slot progress and the outsider's positive control. If the outsider receives
the protected ID, stop and investigate the isolation failure. [Supabase Postgres Changes troubleshooting](https://supabase.com/kb/troubleshooting/realtime-postgres-changes-troubleshooting)

## Final full suite on the already-migrated stack

```sh
cd "$(git rev-parse --show-toplevel)"
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq)/bin:$PATH"
FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage" \
FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only \
bash tests/integration/database/run-local-phase2.sh --integration-only
```

This runs the postflight and all 23 tests with new Auth users, rooms, messages and objects. It
does not replay migrations or delete prior fixtures. Keep app and worker traffic idle. The test
temporarily raises the paid ceilings to current use plus three units, preserving the existing
usage counters. The runner saves and restores the previous ceilings, including NULLs, on exit.
If forcibly terminated, recover the settings from the private `restore-local-quotas.sql` in that
run's log directory using only the verified local connection. The per-project lock prevents
concurrent runs through this runner.

### Classify the retained Realtime messages

The prior summary counted any line containing `error`, `failed` or `exception`. Inspect the
same time range without printing raw container output. The classifier emits categories and
counts; an unclassified line still requires individual review of the underlying diagnostic in
a private terminal. If Docker has rotated those logs, report the evidence as unavailable.

```sh
original="$HOME/focusroom-phase2-stage/phase2-run.QDMo5Q7X"
rt_container="$(docker ps --format '{{.Names}}' | awk '/realtime.*_focusroom-phase2-stage$/')"
test -n "$rt_container"
rt_since="$(date -u -r "$(stat -f %m "$original/postgres-identity.log")" +%Y-%m-%dT%H:%M:%SZ)"
rt_until="$(date -u -r "$(( $(stat -f %m "$original/realtime-container-summary.log") + 1 ))" +%Y-%m-%dT%H:%M:%SZ)"
(
  set -o pipefail
  docker logs --since "$rt_since" --until "$rt_until" "$rt_container" 2>&1 |
    awk -f tests/integration/database/classify-realtime-log.awk
)
```

Repeated authorization, subscription or WAL failures correlated with missing events are blockers.
A disconnect after channel teardown can be expected when the private log confirms that timing.
The category counts alone cannot establish the severity or effect of any line.

## Separate synthetic legacy upgrade rehearsal

Use a new Supabase CLI project with distinct ports. Keep the existing stack running. The
following creates a new temporary directory and checks that CLI 3.5 generated `config.jsonc`
before editing it. If a required port is already owned by another local process, stop and
resolve the conflict outside this rehearsal.

```sh
cd "$(git rev-parse --show-toplevel)"
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq)/bin:$PATH"
repo="$PWD"
legacy_dir="$(mktemp -d "$HOME/focusroom-phase2-legacy.XXXXXXXX")"
(
  set -e
  cd "$legacy_dir"
  SUPABASE_TELEMETRY_DISABLED=1 supabase init
  python3 - <<'PY'
from pathlib import Path
import re, uuid
p = Path("supabase/config.jsonc")
s = p.read_text()
s, projects = re.subn(r'("project_id"\s*:\s*)"[^"]+"',
                      lambda m: m[1] + '"focusroom-phase2-legacy-' + uuid.uuid4().hex[:8] + '"', s)
s, majors = re.subn(r'("major_version"\s*:\s*)\d+', r'\g<1>17', s)
assert projects == majors == 1
s = re.sub(r'\b5432[0-9]\b', lambda m: str(int(m[0]) + 1000), s)
s = re.sub(r'("inspector_port"\s*:\s*)8083\b', r'\g<1>9083', s)
p.write_text(s)
PY
  SUPABASE_TELEMETRY_DISABLED=1 supabase start
)
FOCUSROOM_STAGE_DIR="$legacy_dir" \
FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only \
bash "$repo/tests/integration/database/run-local-phase2.sh" --legacy-rehearsal
```

The runner accepts legacy mode only for a separate legacy project on loopback API port 55321 and
SQL port 55322. It re-creates the starting catalog from the baseline and inserts synthetic
legacy rows before applying incremental SQL. It compares row counts and fingerprints across
both states, including IDs, room codes, memberships, notes, message keys and embedding contents.
It checks authorized and unauthorized reads, preserves the unmapped match message, and verifies
that the old document is `legacy_unknown` and its embedding unavailable to vector search. It
then runs all 23 integration scenarios in that separate stack. Logs record hashes and results;
they do not export production data or credentials.
