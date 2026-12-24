#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq@17)/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
export SUPABASE_TELEMETRY_DISABLED=1 NEXT_TELEMETRY_DISABLED=1
export GEMINI_API_KEY='' GOOGLE_API_KEY=''
mode=${1:-all}
case "$mode" in all|offline|runtime|database|browser) ;; *) exit 2 ;; esac
[[ "$(node -p 'process.versions.node.split(".")[0]')" == 24 ]]
if [[ "$mode" == all || "$mode" == offline ]]; then
  npm test
  node --test --test-name-pattern='Location assertion' tests/integration/http/auth-redirects.test.mjs
  node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/phase5h/evaluate.mjs
  bash tests/integration/ai-reliability/cleanup.test.sh
  npm run lint
  npm run build
  if [[ "$mode" == offline ]]; then exit 0; fi
fi
stage="$FOCUSROOM_STAGE_DIR/supabase"
grep -Eq '"project_id"[[:space:]]*:[[:space:]]*"focusroom-phase2-stage"' "$stage/config.jsonc" ||
  grep -Eq '^project_id[[:space:]]*=[[:space:]]*"focusroom-phase2-stage"' "$stage/config.toml"
endpoint="${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}"
[[ "$endpoint" == unix:///* ]] || { echo 'Expected local Docker' >&2; exit 1; }
export DOCKER_HOST="$endpoint"
unset DOCKER_CONTEXT
docker info >/dev/null
lock="$FOCUSROOM_STAGE_DIR/.phase5h-verifying"
mkdir "$lock" || { echo 'Check for another verification session' >&2; exit 1; }
trap 'rmdir "$lock"' EXIT
db=supabase_db_focusroom-phase2-stage
if ! docker port "$db" 5432/tcp 2>/dev/null | grep -Eq ':54322$'; then
  docker volume inspect "$db" >/dev/null
  supabase start --workdir "$FOCUSROOM_STAGE_DIR" >/dev/null
fi
docker port "$db" 5432/tcp | grep -E ':54322$'
docker port supabase_kong_focusroom-phase2-stage | grep -E ':54321$'
local_psql() {
  docker exec -i "$db" psql -X -w -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"
}
[[ "$(local_psql -Atc "select current_database()='postgres' and current_user='postgres' and
  to_regclass('focusroom_security.quizzes') is not null and
  to_regprocedure('public.focusroom_aal_allowed()') is not null")" == t ]]
friend_directory_exists=$(local_psql -Atc "select to_regprocedure('public.focusroom_friend_directory(text)') is not null")
if [[ "$friend_directory_exists" == f ]]; then
  local_psql < tests/integration/collaboration/social-preflight.sql
  supabase migration up --workdir "$FOCUSROOM_STAGE_DIR"
fi
local_psql < tests/integration/collaboration/social-postflight.sql
verify=tests/integration/ai-reliability/verify.sh
if [[ "$mode" == all || "$mode" == runtime ]]; then
  for suite in documents retrieval grounding tutoring quizzes; do
    local_psql < "tests/integration/$suite/postflight.sql"
  done
  for pair in flashcards:flashcard_decks study-notes:study_notes session-summaries:session_summaries revision:revision_completions ai-reliability:extraction_window; do
    phase="${pair%:*}"
    runner="tests/integration/$phase/verify.sh"
    echo "Checking $phase"
    exists=$(local_psql -Atc "select to_regclass('focusroom_security.${pair#*:}') is not null")
    case "$exists" in
      f) bash "$runner" migrate ;; # Each migrate command requires its own preflight.
      t) echo "Existing $phase objects, checking only" ;;
      *) exit 1 ;;
    esac
    bash "$runner" postflight
  done
fi
if [[ "$mode" != browser ]]; then
  bash "$verify" postflight
  local_psql -v phase3_postflight=1 < tests/integration/auth/phase3-privileges.sql
  node --test --test-concurrency=1 tests/integration/{auth/phase3,collaboration/database}.test.mjs
  bash "$verify" database
fi
if [[ "$mode" != database ]]; then
  bash "$verify" browser-all
fi
echo "Completed local checks for $mode. Live Gemini remains unevaluated."
