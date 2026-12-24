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
preflight() { local_psql < tests/integration/revision/preflight.sql; }
postflight() { local_psql < tests/integration/revision/postflight.sql; }
case "${1:-}" in
preflight) preflight ;;
migrate)
  preflight
  local_psql < supabase/migrations/20261219000100_daily_revision.sql
  ;;
postflight) postflight ;;
database)
  postflight
  node --test --test-concurrency=1 tests/integration/{quizzes,flashcards,study-notes,session-summaries,revision}/database.test.mjs
  ;;
browser)
  postflight
  if [[ -z "${FOCUSROOM_BROWSER_TOOLS:-}" ]]; then
    FOCUSROOM_BROWSER_TOOLS="$(mktemp -d "${TMPDIR:-/tmp}/focusroom-revision.XXXXXX")"
    export FOCUSROOM_BROWSER_TOOLS
    npm install --prefix "$FOCUSROOM_BROWSER_TOOLS" --no-audit --no-fund playwright@1.65.2
    "$FOCUSROOM_BROWSER_TOOLS/node_modules/.bin/playwright" install chromium
  fi
  revision_launcher=''
  stop_revision_server() {
    if [[ -n "$revision_launcher" ]]; then
      kill "$revision_launcher" 2>/dev/null || true
      wait "$revision_launcher" 2>/dev/null || true
    fi
  }
  trap stop_revision_server EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM
  export FOCUSROOM_GROUNDING_MOCK=isolated-local
  export FOCUSROOM_GROUNDING_NONCE="$(openssl rand -hex 16)"
  NODE_OPTIONS="--import=./tests/fixtures/grounding/gemini-mock.mjs" \
    node scripts/phase3/start-local-next.mjs --production &
  revision_launcher=$!
  revision_ready=0
  for ((revision_poll=0; revision_poll<120; revision_poll++)); do
    kill -0 "$revision_launcher" 2>/dev/null
    if curl --fail --silent --max-time 1 --output /dev/null \
      -H "x-focusroom-grounding-mock: $FOCUSROOM_GROUNDING_NONCE" \
      http://127.0.0.1:3000/__focusroom_grounding_mock; then
      revision_ready=1
      break
    fi
    sleep 1
  done
  test "$revision_ready" -eq 1
  node --test --test-concurrency=1 tests/integration/revision/browser.test.mjs
  ;;
*) echo "Expected preflight, migrate, postflight, database or browser" >&2; exit 2 ;;
esac
