# Phase 3 local verification

Use the existing disposable Phase 2 stack. These instructions use Supabase CLI 3.5.0 and its
config.jsonc. This run needs neither hosted credentials nor a linked hosted project.

## Local Auth and Mailpit

```sh
cd "$(git rev-parse --show-toplevel)"
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq)/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export SUPABASE_TELEMETRY_DISABLED=1
python3 scripts/phase3/configure-local-auth.py --stage "$FOCUSROOM_STAGE_DIR"
python3 scripts/phase3/configure-local-auth.py --stage "$FOCUSROOM_STAGE_DIR" --apply
```

The patcher parses JSONC, rejects duplicate keys, checks the existing project ID, PostgreSQL major
version and relevant ports, and preserves the original config.before-phase3.jsonc. It writes the
updated settings as JSON valid in config.jsonc. The original comments remain in the backup.
It installs confirmation, recovery and secure email-change templates and uses the provider default
reauthentication email. Google settings remain unchanged. Restart normally with preserved volumes. Mailpit is at http://127.0.0.1:54324.

```sh
supabase stop --workdir "$FOCUSROOM_STAGE_DIR"
supabase start --workdir "$FOCUSROOM_STAGE_DIR"
curl -fsS -o /dev/null http://127.0.0.1:54324/api/v1/info
```

## Apply the reviewed Phase 3 SQL to loopback

The Phase 2 forward migrations and managed Storage step must already be applied. Supply the
local password at the PostgreSQL prompt. This uses the same role separation as the Phase 2 runner.

```sh
(
  set -e
  project="$(sed -nE 's/^[[:space:]]*"project_id"[[:space:]]*:[[:space:]]*"([a-zA-Z0-9_-]+)".*$/\1/p' "$FOCUSROOM_STAGE_DIR/supabase/config.jsonc")"
  test "$project" = focusroom-phase2-stage
  db="supabase_db_$project"
  docker port "$db" 5432/tcp | grep -Eq ':54322$'
  export PGHOSTADDR=127.0.0.1 PGCONNECT_TIMEOUT=4 PGSSLMODE=disable
  local_psql() { psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }
  local_admin() { docker exec -i -u postgres "$db" psql -X -w -U supabase_admin -d postgres -v ON_ERROR_STOP=1 "$@"; }
  identity="select current_database(), current_setting('server_version_num'), pg_postmaster_start_time()"
  host_identity="$(local_psql -Atc "$identity")"
  test -n "$host_identity"
  test "$host_identity" = "$(local_admin -Atc "$identity")"
  local_psql -f tests/integration/auth/phase3-privileges.sql
  local_psql -f supabase/migrations/20261209000100_auth_assurance.sql
  local_admin -f - < supabase/migrations/managed/20261209000150_auth_assurance_storage.sql
  local_psql -v phase3_postflight=1 -f tests/integration/auth/phase3-privileges.sql
)
```

An installation already using optional private room topics also requires
20261209000200_auth_assurance_realtime.sql through the authorized Realtime owner. Keep private
room topics disabled pending separate authorization and reconnect verification.

## Automated checks

```sh
npm test
npm run lint
npm run build

FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only \
  node --test --test-concurrency=1 tests/integration/auth/phase3.test.mjs

FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only \
  bash tests/integration/database/run-local-phase2.sh --integration-only
```

The provider suite reads keys privately from the local CLI, uses fresh accounts and Mailpit, and
exercises Auth and direct Data API/Storage calls. The Phase 2 suite uses verified AAL1 test accounts
without enrolled factors.

## Verify Next.js in a browser

Run the local-only launcher:

```sh
FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage" node scripts/phase3/start-local-next.mjs
```

It obtains the local CLI keys without echoing them, checks the local gateway and endpoint pair,
binds Next.js at http://127.0.0.1:3000, and generates a new independent server-only recovery
signing secret per process. The local Supabase variables override existing app environment files,
and Gemini is disabled for this auth rehearsal. A dev-server restart invalidates outstanding
app recovery proofs. Keep tokens and QR images out of logs, screenshots and shared notes.

1. Register, try a mismatched password, confirm via Mailpit, replay the same link, and test
   duplicate signup and resend. Test an expired or replaced link.
2. Check failed login, then sign in normally. Refresh a protected page after access-token expiry
   and inspect no-store headers on protected responses. Try an external or encoded next destination.
   Confirm a signed-out call to /api/room-ai returns 401.
3. Request recovery for known and unknown addresses. Try using the reset page with an ordinary
   signed-in session, then follow a valid Mailpit link. While recovering, a protected page redirects
   to reset and protected APIs return 403. For MFA accounts, complete the authenticator challenge
   first. Test invalid, expired, reused and cross-session proofs.
   Confirm global refresh revocation from a second browser.
4. Add and verify TOTP from Account Security, sign out and back in. Before verifying, request a
   protected page and /api/room-ai directly. Try a wrong OTP then the current code. Wait five
   minutes and check that sensitive changes require another authenticator verification. Test
   password change with an email nonce if required, both secure email confirmations, factor
   removal and all three logout scopes.
5. After configuring Google, check first-time profile creation, profile reuse, cancellation,
   missing PKCE verifier and untrusted destinations.

## Google OAuth configuration

In Google Cloud configure consent and create a Web OAuth client. Authorize the Supabase callback
http://127.0.0.1:54321/auth/v1/callback for local testing if accepted by Google and the exact
HTTPS Supabase Auth callback for production. Restrict test consent to approved accounts.
In local JSONC enable auth.external.google, provide the approved client_id, and reference the
secret as env(SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET). Supply the referenced environment variable
privately before starting the stack. For hosted Auth, configure the provider and credentials in the
Supabase dashboard only after approval. Allowlist the app callback and confirmation paths and set
Site URL and the app origin to the deployed HTTPS origin. Keep the client secret server-side.
[Supabase Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google) · [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)

## Browser regression suite

Stop the existing Next.js development process with Control-C in its own terminal. Leave the
existing local Supabase stack running. From the app root, start the browser verification build
and wait for the production server to report Ready.

```sh
cd "$(git rev-parse --show-toplevel)"
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
node scripts/phase3/start-local-next.mjs --production
```

The launcher checks port 3000 and runs `next build` followed by `next start` with the same isolated
`.next-phase3-browser` directory and verified loopback Supabase URL and keys. It injects credentials
before the build because Next.js embeds its public variables in client bundles. The auth secret is
generated independently and used only on the server. Gemini is disabled for the rehearsal.
The development and standard build directory remains `.next`.

In a second terminal run all four scenarios.

```sh
cd "$(git rev-parse --show-toplevel)"
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_BROWSER_TOOLS="$(mktemp -d "${TMPDIR:-/tmp}/focusroom-browser.XXXXXX")"
npm install --prefix "$FOCUSROOM_BROWSER_TOOLS" --no-audit --no-fund playwright
"$FOCUSROOM_BROWSER_TOOLS/node_modules/.bin/playwright" install chromium
FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only \
  node --test --test-concurrency=1 tests/integration/browser/phase3.test.mjs
```

The suite creates and removes verified synthetic accounts. It checks login, security panels,
four current-device sign-out entry points, cross-tab updates, browser back, protected-route
rejection and a notification outage. The outage is injected in the browser. Successful requests
reach Supabase locally. The tests read only selected Chromium request metadata and redact
unrecognized assertion values. Keep raw browser traces, cookies and provider tokens private.

To copy the refreshed branded templates into local staging, run `python3 scripts/phase3/configure-local-auth.py --apply`. It writes new template filenames and preserves the existing configuration backup. Restart the existing stack through the procedure above so Auth picks up the templates. Browser regressions do not require that restart.

Use [Production email and Google sign-in](phase3-email-and-google.md) for approval, setup and real inbox verification.

### Targeted production reruns after the three browser failures

With the production-mode launcher and the same Playwright tool directory from above, run
these commands in the app root before the full suite. Stop and retain the sanitized diagnostic
if a targeted scenario fails.

```sh
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
node --test --test-concurrency=1 --test-name-pattern='profile-menu sign-out' tests/integration/browser/phase3.test.mjs
node --test --test-concurrency=1 --test-name-pattern='account security opens' tests/integration/browser/phase3.test.mjs
node --test --test-concurrency=1 --test-name-pattern='MFA uses logout' tests/integration/browser/phase3.test.mjs
node --test --test-concurrency=1 tests/integration/browser/phase3.test.mjs
```

The MFA test creates and verifies a synthetic TOTP factor through local Supabase Auth. It
then signs in separately in the browser, checks the AAL1 challenge and protected API rejection,
and exercises logout from that challenge. It never logs the factor secret or OTP.

### Next.js 15 production redirect regression

Stop the old Next.js process and rebuild with
`node scripts/phase3/start-local-next.mjs --production`. Keep the canonical app origin at
`http://127.0.0.1:3000` for this rehearsal. From a second terminal, run the HTTP regression
before running the targeted Playwright profile-menu scenario.

```sh
node --test tests/integration/http/auth-redirects.test.mjs
FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only \
  node --test --test-concurrency=1 --test-name-pattern='profile-menu sign-out' \
  tests/integration/browser/phase3.test.mjs
```

The HTTP test verifies the production build ID is served, checks Host rejection, and compares
raw `Location` values for HTML navigation and App Router requests to Settings and Dashboard.
The Playwright scenario exercises redirect handling through browser Back. The loopback build
opts out of Next.js 15's middleware URL normalization, which reparses absolute redirect URLs
and can turn `127.0.0.1` into `localhost`. Hosted origins retain the default normalization.
[Next.js 15 middleware flags](https://nextjs.org/docs/15/app/api-reference/file-conventions/middleware)
