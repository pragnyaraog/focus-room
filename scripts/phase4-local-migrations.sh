#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
stage="${FOCUSROOM_STAGE_DIR:-$HOME/focusroom-phase2-stage}"
project="$(sed -nE 's/^[[:space:]]*"project_id"[[:space:]]*:[[:space:]]*"([a-zA-Z0-9_-]+)".*$/\1/p' "$stage/supabase/config.jsonc")"
test "$project" = focusroom-phase2-stage
db="supabase_db_$project"
docker port "$db" 5432/tcp | grep -Eq ':54322$'
local_psql() {
  PGHOSTADDR=127.0.0.1 PGCONNECT_TIMEOUT=4 PGSSLMODE=disable \
    psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"
}
local_admin() { docker exec -i -u postgres "$db" psql -X -w -U supabase_admin -d postgres -v ON_ERROR_STOP=1 "$@"; }
identity="select current_database(), current_setting('server_version_num'), pg_postmaster_start_time()"
test "$(local_psql -Atc "$identity")" = "$(local_admin -Atc "$identity")"
local_psql -f tests/integration/collaboration/preflight.sql
if [[ "${1:-}" != --apply ]]; then
  printf '%s\n' 'Read-only preflight complete.'
  exit 0
fi
application="$(local_psql -Atc "select to_regprocedure('public.focusroom_room_connect(uuid,uuid,boolean,boolean,boolean,boolean,integer)') is not null")"
if [[ "$application" == f ]]; then
  local_psql -f supabase/migrations/20261210000100_room_collaboration.sql
fi
policies="$(local_admin -Atc "select count(*) from pg_policies where schemaname='realtime' and tablename='messages' and policyname like 'focusroom_v4_%'")"
case "$policies" in
  0) local_admin -f - < supabase/migrations/managed/20261210000150_room_collaboration_realtime.sql ;;
  5) printf '%s\n' 'Phase 4 Realtime policy names already present.' ;;
  *) printf '%s\n' 'Unexpected Phase 4 policy state. Stop and review the staging catalog.' >&2; exit 1 ;;
esac
local_psql -f tests/integration/collaboration/preflight.sql
