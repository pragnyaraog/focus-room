#!/usr/bin/env bash
# Run from the application checkout in a regular Mac Terminal.
set -euo pipefail
umask 077

if [[ ${FOCUSROOM_DB_TEST_AUTHORIZATION:-} != isolated-local-fixtures-only ]]; then
  printf '%s\n' 'Set FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only for the disposable local stack.' >&2
  exit 1
fi

mode=${1:-}
if [[ -n "$mode" && "$mode" != --realtime-only && "$mode" != --integration-only && "$mode" != --legacy-rehearsal ]]; then
  printf '%s\n' 'Usage: run-local-phase2.sh [--realtime-only|--integration-only|--legacy-rehearsal]' >&2
  exit 1
fi

app_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)
stage_dir=${FOCUSROOM_STAGE_DIR:-"$HOME/focusroom-phase2-stage"}
config="$stage_dir/supabase/config.jsonc"
[[ -f "$config" ]] || { printf 'Missing local CLI configuration: %s\n' "$config" >&2; exit 1; }
project_id=$(sed -nE 's/^[[:space:]]*"project_id"[[:space:]]*:[[:space:]]*"([a-zA-Z0-9_-]+)".*$/\1/p' "$config")
[[ "$project_id" =~ ^[a-zA-Z0-9_-]+$ ]] || { printf '%s\n' 'Could not identify the local project safely.' >&2; exit 1; }
grep -Eq '^[[:space:]]*"major_version"[[:space:]]*:[[:space:]]*17[,[:space:]]*$' "$config" ||
  { printf '%s\n' 'Expected db.major_version 17 in config.jsonc.' >&2; exit 1; }

api_port=54321
db_port=54322
if [[ "$mode" == --legacy-rehearsal ]]; then
  [[ "$project_id" == focusroom-phase2-legacy-* ]] || { printf '%s\n' 'Use a separate focusroom-phase2-legacy-* project.' >&2; exit 1; }
  api_port=55321
  db_port=55322
fi

for tool in docker supabase psql node curl; do command -v "$tool" >/dev/null; done
[[ "$(node -p 'process.versions.node.split(".")[0]')" == 24 ]]
[[ -d "$app_dir/node_modules/@supabase/supabase-js" ]] ||
  { printf '%s\n' 'Install the app dependencies in the checkout before running the suite.' >&2; exit 1; }

run_dir=$(mktemp -d "$stage_dir/phase2-run.XXXXXXXX")
stage=initialization
trap 'result=$?; if [[ $result != 0 ]]; then printf "FAILED at %s (exit %s). Logs: %s\n" "$stage" "$result" "$run_dir" >&2; fi' EXIT
printf 'Private staging logs: %s\n' "$run_dir"

run() {
  stage=$1
  shift
  printf '\n== %s ==\n' "$stage"
  "$@" 2>&1 | tee "$run_dir/$stage.log"
}

# Ensure host-side psql cannot be redirected via a service, hostaddr or database URL.
unset PGSERVICE PGSERVICEFILE PGOPTIONS PGHOST PGPORT PGDATABASE PGUSER PGSSLROOTCERT
export PGHOSTADDR=127.0.0.1 PGCONNECT_TIMEOUT=4 PGSSLMODE=disable
local_psql() {
  PGPASSWORD="$local_pg_password" command psql -X -w -h 127.0.0.1 -p "$db_port" -U postgres -d postgres \
    -v ON_ERROR_STOP=1 -v VERBOSITY=verbose "$@"
}

db_container="supabase_db_$project_id"
api_container="supabase_kong_$project_id"
container_matches_port() {
  docker port "$1" "$2" | grep -Eq ":${3}$"
}
stage=container-identity
container_matches_port "$db_container" 5432/tcp "$db_port"
# Verify the API port belongs to the same project without assuming Kong's internal port.
docker port "$api_container" | grep -Eq -- "->[[:space:]].*:${api_port}$"
curl -fsS --max-time 4 "http://127.0.0.1:${api_port}/auth/v1/health" -o /dev/null ||
  [[ "$(curl -sS --max-time 4 -o /dev/null -w '%{http_code}' "http://127.0.0.1:${api_port}/auth/v1/health")" == 401 ]]

admin_psql() {
  docker exec -i -u postgres "$db_container" psql -X -w -U supabase_admin -d postgres \
    -v ON_ERROR_STOP=1 -v VERBOSITY=verbose "$@"
}

# Read keys only from this isolated CLI project. Never source CLI output as shell code.
stage=local-fixture-configuration
(cd "$stage_dir" && SUPABASE_TELEMETRY_DISABLED=1 supabase status --workdir "$stage_dir" -o env > "$run_dir/cli-status.env" 2> "$run_dir/cli-status.stderr.log")
node --input-type=module - "$run_dir" "$api_port" "$db_port" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { join } from 'node:path';
const [dir, apiPort, dbPort] = process.argv.slice(2);
const cli = parseEnv(readFileSync(join(dir, 'cli-status.env'), 'utf8'));
const api = new URL(cli.API_URL || cli.SUPABASE_URL || cli.PROJECT_URL);
const db = new URL(cli.DB_URL || cli.DATABASE_URL);
const local = (host) => ['localhost', '127.0.0.1', '[::1]'].includes(host);
if (!local(api.hostname) || api.port !== apiPort || api.protocol !== 'http:' ||
    !local(db.hostname) || db.port !== dbPort || db.pathname !== '/postgres' ||
    db.username !== 'postgres' || !db.password || db.protocol !== 'postgresql:') {
  throw new Error('CLI status does not match the expected disposable loopback configuration.');
}
const anon = cli.ANON_KEY || cli.PUBLISHABLE_KEY;
const service = cli.SERVICE_ROLE_KEY || cli.SECRET_KEY;
if (!anon || !service) throw new Error('CLI status did not return usable local API keys.');
const connection = new URL(`postgresql://postgres@127.0.0.1:${dbPort}/postgres`);
connection.password = db.password;
const values = {
  FOCUSROOM_DB_TEST_AUTHORIZATION: 'isolated-local-fixtures-only',
  FOCUSROOM_TEST_URL: `http://127.0.0.1:${apiPort}`,
  FOCUSROOM_TEST_DATABASE_URL: connection.href,
  FOCUSROOM_TEST_ANON_KEY: anon,
  FOCUSROOM_TEST_SERVICE_ROLE_KEY: service,
  FOCUSROOM_TEST_FIXTURES: join(dir, 'fixtures.json'),
  FOCUSROOM_TEST_JWT_FILE: join(dir, 'jwts.env'),
};
writeFileSync(join(dir, 'test.env'), Object.entries(values)
  .map(([name, value]) => `${name}=${JSON.stringify(value)}\n`).join(''), { mode: 0o600, flag: 'wx' });
JS

local_pg_password=$(node --input-type=module - "$run_dir/test.env" <<'JS'
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
const fixture = parseEnv(readFileSync(process.argv[2], 'utf8'));
process.stdout.write(decodeURIComponent(new URL(fixture.FOCUSROOM_TEST_DATABASE_URL).password));
JS
)

stage=postgres-identity
identity_sql="select current_database(), current_setting('server_version_num'), pg_postmaster_start_time()"
host_id=$(local_psql -Atc "$identity_sql")
container_id=$(admin_psql -Atc "$identity_sql")
[[ "$host_id" == "$container_id" && "$host_id" == postgres\|17* ]]
[[ "$(local_psql -Atc 'select current_user')" == postgres ]]
[[ "$(admin_psql -Atc 'select rolsuper from pg_roles where rolname = current_user')" == t ]]
printf '%s\n' "$host_id" | tee "$run_dir/postgres-identity.log"

if [[ "$mode" == --realtime-only ]]; then
  cd "$app_dir"
  repetitions=${FOCUSROOM_REALTIME_REPETITIONS:-5}
  [[ "$repetitions" =~ ^([1-9]|1[0-9]|20)$ ]] || { printf '%s\n' 'Use 1–20 repetitions.' >&2; exit 1; }
  realtime_container=$(docker ps --format '{{.Names}}' | awk -v project="$project_id" '
    index($0, "realtime") && substr($0, length($0) - length(project)) == "_" project {print}
  ')
  [[ "$realtime_container" =~ ^[a-zA-Z0-9_.-]+$ ]]
  since=${FOCUSROOM_REALTIME_LOG_SINCE:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}

  run grants-and-rls local_psql -f tests/integration/database/phase2-privileges.sql
  run realtime-catalog-before local_psql -f tests/integration/database/phase2-realtime-diagnostics.sql
  unset FOCUSROOM_TEST_URL FOCUSROOM_TEST_DATABASE_URL FOCUSROOM_TEST_ANON_KEY FOCUSROOM_TEST_SERVICE_ROLE_KEY
  unset FOCUSROOM_TEST_FIXTURES FOCUSROOM_TEST_JWT_FILE FOCUSROOM_TEST_OWNER_JWT FOCUSROOM_TEST_MEMBER_JWT FOCUSROOM_TEST_STRANGER_JWT
  failures=0
  for ((attempt=1; attempt<=repetitions; attempt++)); do
    export FOCUSROOM_TEST_FIXTURES="$run_dir/realtime-$attempt.json"
    export FOCUSROOM_TEST_JWT_FILE="$run_dir/realtime-$attempt.jwt.env"
    run "realtime-fixture-$attempt" node --env-file="$run_dir/test.env" \
      tests/integration/database/seed-phase2.mjs --realtime-only
    if ! run "realtime-attempt-$attempt" node --env-file="$run_dir/test.env" \
      --env-file="$FOCUSROOM_TEST_JWT_FILE" --test --test-reporter=spec \
      --test-name-pattern='^Realtime sends synthetic chat' tests/integration/database/phase-2.test.mjs; then
      failures=$((failures+1))
    fi
  done
  run realtime-catalog-after local_psql -f tests/integration/database/phase2-realtime-diagnostics.sql
  stage=realtime-container-summary
  # Classify messages without writing raw logs, request parameters or claims.
  docker logs --since "$since" "$realtime_container" 2>&1 | awk '
    { line = tolower($0); total++ }
    line ~ /replication|wal|slot/ { replication++ }
    line ~ /postgres_changes|subscription/ { subscription++ }
    line ~ /denied|unauthorized|invalid jwt|expired token/ { authorization++ }
    line ~ /error|failed|exception/ { errors++ }
    END { printf "lines=%d replication=%d subscription=%d authorization=%d errors=%d\n",
      total, replication, subscription, authorization, errors }
  ' | tee "$run_dir/realtime-container-summary.log"
  printf 'Room Realtime attempts: %s passed, %s failed. Private logs: %s\n' \
    "$((repetitions-failures))" "$failures" "$run_dir"
  stage=realtime-delivery
  [[ "$failures" == 0 ]]
  exit 0
fi

run_full_suite() {
  run postflight local_psql -f tests/integration/database/phase2-privileges.sql
  stage=integration-lock
  integration_lock="$stage_dir/phase2-integration.lock"
  mkdir "$integration_lock" || { printf '%s\n' 'A local integration run holds the quota lock. Check whether that run is active.' >&2; exit 1; }
  trap 'result=$?; rmdir "$integration_lock"; if [[ $result != 0 ]]; then printf "FAILED at %s (exit %s). Logs: %s\n" "$stage" "$result" "$run_dir" >&2; fi; exit "$result"' EXIT
  stage=quota-snapshot
  local_psql -At > "$run_dir/restore-local-quotas.sql" <<'SQL'
select 'begin;';
select format('update focusroom_security.quota_policy set global_daily_units = %L where operation = %L;',
  global_daily_units, operation)
from focusroom_security.quota_policy
where operation in ('room_ai','note_summary','doubt_solver','document');
select format('update focusroom_security.quota_application_policy set daily_units = %L where singleton;',daily_units)
from focusroom_security.quota_application_policy where singleton;
select 'commit;';
SQL
  trap 'result=$?; failed_stage=$stage; if ! local_psql -f "$run_dir/restore-local-quotas.sql" > "$run_dir/restore-local-quotas.log" 2>&1; then printf "Local quota restoration failed. Review %s\n" "$run_dir" >&2; result=1; fi; rmdir "$integration_lock"; if [[ $result != 0 ]]; then printf "FAILED at %s (exit %s). Logs: %s\n" "$failed_stage" "$result" "$run_dir" >&2; fi; exit "$result"' EXIT
  run test-only-quotas local_psql -f tests/integration/database/phase2-test-quotas.sql
  unset FOCUSROOM_TEST_URL FOCUSROOM_TEST_DATABASE_URL FOCUSROOM_TEST_ANON_KEY FOCUSROOM_TEST_SERVICE_ROLE_KEY
  unset FOCUSROOM_TEST_FIXTURES FOCUSROOM_TEST_JWT_FILE FOCUSROOM_TEST_OWNER_JWT FOCUSROOM_TEST_MEMBER_JWT FOCUSROOM_TEST_STRANGER_JWT
  run synthetic-fixtures node --env-file="$run_dir/test.env" tests/integration/database/seed-phase2.mjs
  run integration node --env-file="$run_dir/test.env" --env-file="$run_dir/jwts.env" \
    --test --test-concurrency=1 --test-reporter=spec tests/integration/database/phase-2.test.mjs
}

if [[ "$mode" == --integration-only ]]; then
  cd "$app_dir"
  run_full_suite
  printf '\nAll 23 integration scenarios passed. Private logs: %s\n' "$run_dir"
  exit 0
fi

run clean-start local_psql <<'SQL'
do $$
begin
  if to_regclass('public.study_rooms') is not null
    or to_regclass('public.documents') is not null
    or to_regprocedure('public.reserve_focusroom_quota(uuid,text,integer)') is not null
    or exists (select from storage.buckets where id in ('avatars','documents','chat-files'))
    or exists (select from pg_policies where schemaname = 'storage' and tablename = 'objects')
    or exists (select from pg_trigger where tgrelid = 'auth.users'::regclass
      and tgname in ('on_auth_user_created','on_auth_user_created_profile')) then
    raise exception 'Expected an empty app schema on the isolated stack. Inspect the logs and existing state before continuing.';
  end if;
  if exists (
    select from (values ('id','uuid'), ('bucket_id','text'), ('name','text'), ('owner_id','text'),
      ('version','text'), ('metadata','jsonb'), ('archived_at','timestamp with time zone'),
      ('is_delete_marker','boolean')) wanted(name, data_type)
    where not exists (
      select from pg_attribute a where a.attrelid = 'storage.objects'::regclass
        and a.attnum > 0 and not a.attisdropped and a.attname = wanted.name
        and format_type(a.atttypid,a.atttypmod) = wanted.data_type
    )
  ) then raise exception 'Local Storage schema differs from the authoritative versioned-source contract'; end if;
  if not has_table_privilege('postgres','auth.users','TRIGGER')
    or not has_column_privilege('postgres','auth.users','id','REFERENCES')
    or not has_table_privilege('postgres','storage.objects','SELECT')
    or not has_any_column_privilege('postgres','storage.objects','UPDATE')
    or not exists (select from pg_publication where pubname = 'supabase_realtime'
      and pg_get_userbyid(pubowner) = 'postgres' and not puballtables) then
    raise exception 'The local application executor lacks a baseline or forward privilege';
  end if;
end $$;
SQL


cd "$app_dir"
run local-extensions admin_psql -c 'create extension if not exists vector with schema public; create extension if not exists "uuid-ossp" with schema extensions'
run baseline-application local_psql -f supabase/migrations/fresh/20261208000000_catalog_baseline.sql
run baseline-storage admin_psql -f - < supabase/migrations/fresh/20261208000050_storage_catalog_baseline.sql
run preflight-catalog local_psql -f database/inspection/phase2-preflight.sql
if [[ "$mode" == --legacy-rehearsal ]]; then
  run seed-legacy local_psql -f tests/integration/database/phase2-legacy-seed.sql
  local_psql -At -f tests/integration/database/phase2-legacy-fingerprint.sql > "$run_dir/legacy-before.sha"
fi
run preflight-legacy local_psql -f database/inspection/phase2-match-preflight.sql

run 00100-critical local_psql -f supabase/migrations/20261208000100_critical_policies_and_grants.sql
run 00150-storage admin_psql -f - < supabase/migrations/managed/20261208000150_storage_policies.sql
for file in supabase/migrations/20261208000[2-7]00_*.sql; do
  run "$(basename "$file" .sql)" local_psql -f "$file"
done

run reload-rest-schema local_psql -c "notify pgrst, 'reload schema'"
if [[ "$mode" == --legacy-rehearsal ]]; then
  local_psql -At -f tests/integration/database/phase2-legacy-fingerprint.sql > "$run_dir/legacy-after.sha"
  run compare-legacy-fingerprints diff -u "$run_dir/legacy-before.sha" "$run_dir/legacy-after.sha"
  run assert-legacy-security local_psql -f tests/integration/database/phase2-legacy-verify.sql
fi
run_full_suite
printf '\nAll required stages passed. Private logs: %s\n' "$run_dir"
