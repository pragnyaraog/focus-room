#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
export SUPABASE_TELEMETRY_DISABLED=1
container=supabase_db_focusroom-phase2-stage
dir=tests/integration/ai-reliability
endpoint="${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}"
[[ "$endpoint" == unix:///* ]] || { echo "Local Docker socket required" >&2; exit 1; }
export DOCKER_HOST="$endpoint"
unset DOCKER_CONTEXT
docker port "$container" 5432/tcp | grep -E ':54322$'
local_psql() {
  docker exec -i "$container" psql -X -w -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"
}
prior() {
  for suite in documents retrieval grounding tutoring quizzes flashcards study-notes session-summaries revision; do
    local_psql < "tests/integration/$suite/postflight.sql"
  done
}
postflight() { local_psql < "$dir/postflight.sql"; prior; }
case "${1:-}" in
preflight|migrate)
  local_psql < "$dir/preflight.sql"
  prior
  if [[ "$1" == migrate ]]; then
    local_psql < supabase/migrations/20261220000100_ai_reliability.sql
  fi
  ;;
postflight) postflight ;;
database)
  postflight
  local_psql < "$dir/quota.test.sql"
  node --test --test-concurrency=1 tests/integration/{documents,retrieval,grounding,tutoring,quizzes,flashcards,study-notes,session-summaries,revision,ai-reliability}/database.test.mjs
  ;;
browser|browser-all)
  postflight
  if [[ -z "${FOCUSROOM_BROWSER_TOOLS:-}" ]]; then
    FOCUSROOM_BROWSER_TOOLS="$(mktemp -d "${TMPDIR:-/tmp}/focusroom-5g.XXXXXX")"
    export FOCUSROOM_BROWSER_TOOLS
    npm install --prefix "$FOCUSROOM_BROWSER_TOOLS" --no-audit --no-fund playwright@1.65.2
    "$FOCUSROOM_BROWSER_TOOLS/node_modules/.bin/playwright" install chromium
  fi
  launcher=''
  restore=''
  cleanup() {
    trap '' HUP INT TERM
    if [[ -n "$launcher" ]]; then
      kill "$launcher" 2>/dev/null || true
      wait "$launcher" 2>/dev/null || true
    fi
    if [[ -n "$restore" ]]; then
      if ! local_psql -c "begin; $restore commit;"; then
        printf 'Cap restoration failed. Recover on the same local stage with\n%s\n' "$restore" >&2
        exit 1
      fi
    fi
  }
  trap cleanup EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM
  export FOCUSROOM_GROUNDING_MOCK=isolated-local
  export FOCUSROOM_GROUNDING_NONCE="$(openssl rand -hex 16)"
  test -n "$FOCUSROOM_GROUNDING_NONCE"
  NODE_OPTIONS="--import=./tests/fixtures/grounding/gemini-mock.mjs" \
    node scripts/phase3/start-local-next.mjs --production &
  launcher=$!
  ready=0
  for ((poll=0; poll<180; poll++)); do
    kill -0 "$launcher" 2>/dev/null
    if [[ "$(curl --noproxy '*' --silent --max-time 1 --output /dev/null -w '%{http_code}' \
      -H "x-focusroom-grounding-mock: $FOCUSROOM_GROUNDING_NONCE" \
      http://127.0.0.1:3000/__focusroom_grounding_mock)" == 204 ]]; then
      ready=1
      break
    fi
    sleep 1
  done
  test "$ready" -eq 1
  if [[ "$1" == browser-all ]]; then
    node --test --test-concurrency=1 tests/integration/{http/auth-redirects,browser/phase3,collaboration/browser}.test.mjs
  fi
  snapshot=$(local_psql -At <<'SQL'
select format('update focusroom_security.quota_policy set global_daily_units=%s where operation=%L;',
  coalesce(global_daily_units::text,'NULL'),operation)
from focusroom_security.quota_policy where operation in
  ('document','doubt_solver','quiz_generation','flashcard_generation','study_note_generation','session_summary')
union all
select format('update focusroom_security.quota_application_policy set daily_units=%s where singleton;',
  coalesce(daily_units::text,'NULL')) from focusroom_security.quota_application_policy where singleton;
SQL
)
  [[ "$(printf '%s\n' "$snapshot" | grep -c '^update ')" == 7 ]]
  restore="$snapshot"
  local_psql < "$dir/browser-caps.sql"
  for suite in documents grounding tutoring quizzes flashcards study-notes session-summaries revision; do
    check="tests/integration/$suite/browser-quota-preflight.sql"
    if [[ -f "$check" ]]; then local_psql < "$check"; fi
    node --test "tests/integration/$suite/browser.test.mjs"
  done
  ;;
*) echo 'Expected preflight, migrate, postflight, database, browser or browser-all' >&2; exit 2 ;;
esac
