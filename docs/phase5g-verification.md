# Phase 5G local verification

Use a dedicated local staging stack with the validated migrations through Phase 5F.5 already installed. Leave port 3000 free. Keep other tests, budget edits and users off this stack during verification. Use Docker Desktop with a local Unix socket and the existing staging directory. The runner does not reset the database or target a hosted project.

## Mac Terminal

Run from zsh with existing application dependencies installed.

```bash
cd "$(git rev-parse --show-toplevel)"
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq@17)/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
export SUPABASE_TELEMETRY_DISABLED=1 NEXT_TELEMETRY_DISABLED=1
verify=tests/integration/ai-reliability/verify.sh

npm test &&
npm run lint &&
npm run build &&
bash tests/integration/ai-reliability/cleanup.test.sh
```

Check the local Docker endpoint first. The following block stops before starting Supabase if Docker is remote or the staging configuration is missing.

```bash
(
  set -e
  endpoint="${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}"
  [[ "$endpoint" == unix:///* ]]
  export DOCKER_HOST="$endpoint"
  unset DOCKER_CONTEXT
  docker info >/dev/null
  [[ -f "$FOCUSROOM_STAGE_DIR/supabase/config.jsonc" || -f "$FOCUSROOM_STAGE_DIR/supabase/config.toml" ]]
  supabase start --workdir "$FOCUSROOM_STAGE_DIR" >/dev/null
  bash "$verify" preflight
  bash "$verify" migrate
  bash "$verify" postflight
  bash "$verify" database
  bash "$verify" browser
)
```

The runner checks the named staging container, port 54322 and schema prerequisites. Migration applies only the transactional 5G file with psql ON_ERROR_STOP. Earlier feature postflights run before migration. If a prerequisite fails, resolve it on that stage first. If 5G already committed, resume with the following commands in the same shell and omit any checkpoints already passed.

```bash
bash "$verify" postflight &&
bash "$verify" database &&
bash "$verify" browser
```

The database checkpoint runs a rollback-only shared-budget test and ten fixture suites. The browser checkpoint uses the existing production-mode loopback launcher, a synthetic Gemini key and the mock preload. It requires a nonce-authenticated HTTP 204 response before changing caps. It runs eight browser suites sequentially. The launcher refuses an occupied port. Inspect its owner with `lsof -nP -iTCP:3000 -sTCP:LISTEN`. To reuse installed tooling, export FOCUSROOM_BROWSER_TOOLS pointing at a directory containing node_modules/playwright and ensure Chromium is installed. Otherwise the runner installs Playwright and Chromium in an isolated setup.

Cleanup stops only the launched server and restores the six operation caps and shared cap on normal exit, test failure, INT, TERM or HUP. SIGKILL, machine failure or lost database access can defeat cleanup. If restoration fails, the runner prints recovery SQL for the same isolated stage. Never reset consumption windows. Browser usage remains counted after caps return to their previous values.

The application suite and offline harness passed. Docker socket access was denied at preflight in the implementation environment. Migration and live checks remain pending.
