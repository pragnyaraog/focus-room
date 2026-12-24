#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
export SUPABASE_TELEMETRY_DISABLED=1
container=supabase_db_focusroom-phase2-stage
docker port "$container" 5432/tcp | grep -E ':54322$'
local_psql() {
  docker exec -i "$container" psql -X -w -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"
}
preflight() { local_psql < tests/integration/session-summaries/preflight.sql; }
postflight() { local_psql < tests/integration/session-summaries/postflight.sql; }
case "${1:-}" in
preflight) preflight ;;
migrate)
  preflight
  local_psql < supabase/migrations/20261218000100_session_summaries.sql
  ;;
postflight) postflight ;;
database)
  postflight
  node --test --test-concurrency=1 tests/integration/{collaboration,session-summaries}/database.test.mjs
  ;;
browser)
  postflight
  if [[ -z "${FOCUSROOM_BROWSER_TOOLS:-}" ]]; then
    FOCUSROOM_BROWSER_TOOLS="$(mktemp -d "${TMPDIR:-/tmp}/focusroom-session-summaries.XXXXXX")"
    export FOCUSROOM_BROWSER_TOOLS
    npm install --prefix "$FOCUSROOM_BROWSER_TOOLS" --no-audit --no-fund playwright@1.65.2
    "$FOCUSROOM_BROWSER_TOOLS/node_modules/.bin/playwright" install chromium
  fi
  summary_previous="$(local_psql -Atc "select coalesce(global_daily_units::text,'NULL') from focusroom_security.quota_policy where operation='session_summary'")"
  summary_shared="$(local_psql -Atc "select coalesce(daily_units::text,'NULL') from focusroom_security.quota_application_policy where singleton")"
  [[ "$summary_previous" =~ ^(NULL|[1-9][0-9]*)$ && "$summary_shared" =~ ^(NULL|[1-9][0-9]*)$ ]]
  summary_launcher=''
  restore_summary_test() {
    trap "" INT TERM HUP
    if [[ -n "$summary_launcher" ]]; then
      kill "$summary_launcher" 2>/dev/null || true
      wait "$summary_launcher" 2>/dev/null || true
    fi
    local_psql -c "begin;
      update focusroom_security.quota_policy set global_daily_units=$summary_previous
      where operation='session_summary' and global_daily_units is distinct from $summary_previous;
      update focusroom_security.quota_application_policy set daily_units=$summary_shared
      where singleton and daily_units is distinct from $summary_shared; commit;" || { echo "Quota restore failed. Original summary=$summary_previous shared=$summary_shared" >&2; exit 1; }
    echo "Restored summary and shared caps. Consumption counters retained."
  }
  trap restore_summary_test EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM
  local_psql -c "begin;
    with needed as (select 2 + coalesce((select units from focusroom_security.quota_global_window
      where operation='session_summary' and day_start=(statement_timestamp() at time zone 'UTC')::date),0) as cap)
    update focusroom_security.quota_policy p set global_daily_units=needed.cap from needed
    where p.operation='session_summary' and coalesce(p.global_daily_units,0)<needed.cap;
    with needed as (select 2 + coalesce((select units from focusroom_security.quota_application_window
      where day_start=(statement_timestamp() at time zone 'UTC')::date),0) as cap)
    update focusroom_security.quota_application_policy p set daily_units=needed.cap from needed
    where p.singleton and coalesce(p.daily_units,0)<needed.cap; commit;"
  local_psql < tests/integration/session-summaries/browser-quota-preflight.sql
  export FOCUSROOM_GROUNDING_MOCK=isolated-local
  export FOCUSROOM_GROUNDING_NONCE="$(openssl rand -hex 16)"
  NODE_OPTIONS="--import=./tests/fixtures/grounding/gemini-mock.mjs" \
    node scripts/phase3/start-local-next.mjs --production &
  summary_launcher=$!
  summary_ready=0
  for ((summary_poll=0; summary_poll<120; summary_poll++)); do
    kill -0 "$summary_launcher" 2>/dev/null
    if curl --fail --silent --max-time 1 --output /dev/null \
      -H "x-focusroom-grounding-mock: $FOCUSROOM_GROUNDING_NONCE" \
      http://127.0.0.1:3000/__focusroom_grounding_mock; then
      summary_ready=1
      break
    fi
    sleep 1
  done
  test "$summary_ready" -eq 1
  node --test --test-concurrency=1 tests/integration/session-summaries/browser.test.mjs
  ;;
*) echo "Expected preflight, migrate, postflight, database or browser" >&2; exit 2 ;;
esac
