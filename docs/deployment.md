# Deployment and operations

This document is a release checklist, not authorization to deploy. Production rollout requires an approved destination, credentials in the host secret manager, a reviewed database plan, and completion of the release gates below.

## Environment and secret handling

Configure these values in the hosting platform’s environment or secret manager:

| Variable | Exposure | Use |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser | Supabase API origin |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser | Publishable Supabase key; RLS remains the data boundary |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Privileged server operations; never expose to client bundles |
| `FOCUSROOM_APP_ORIGIN` | Server | Exact trusted HTTPS application origin |
| `FOCUSROOM_AUTH_SECRET` | Server only | HMAC signing for short-lived recovery proof; use at least 32 random bytes |
| `GEMINI_API_KEY` | Server only | Gemini generation and embeddings; keep provider use bounded and quota protected |
| `FOCUSROOM_STUN_URLS` | Server | Optional comma-separated STUN URLs |
| `FOCUSROOM_TURN_URLS` | Server | Optional comma-separated TURN URLs |
| `FOCUSROOM_TURN_SECRET` | Server only | TURN credential signing; required when TURN URLs are configured |

`DATABASE_URL` is used only by selected local inspection tooling. Do not configure it for the web runtime unless a reviewed operational need requires it. SMTP credentials belong in Supabase Auth’s managed email configuration, not in this application’s environment file. Never commit local `.env*` files, provider keys, service-role keys, SMTP credentials, private logs, or database dumps.

Use HTTPS and the exact production origin for `FOCUSROOM_APP_ORIGIN`. Set the matching Supabase Auth redirect allowlist and production email templates. Verify that MFA, RLS, Storage policies, function grants, and realtime policies match the reviewed migration chain. Do not weaken these policies to address a deployment issue.

## Database release and recovery

1. Identify the exact Supabase project and database before any operation. Confirm the project reference, region, PostgreSQL version, migration ledger, extensions, and current schema against the approved baseline.
2. Take and verify a recoverable pre-deployment backup. Record its retention and restore procedure; rehearse a restore in a non-production environment.
3. Review every pending forward migration and its preflight/postflight checks. Apply only through the approved database change process. Do not use `supabase db reset` or apply the fresh baseline to an existing database.
4. Run migration postflight, privilege/RLS checks, authentication and collaboration regressions, AI quota checks, and browser smoke checks in staging.
5. If application rollout fails, route traffic to the last verified application build while preserving the database. Do not attempt an unreviewed destructive migration rollback. Correct schema state with a separately reviewed forward migration or restore only through the approved recovery plan.

## Application rollout checklist

- Build from the reviewed commit with the Node.js version supported by the project (Node 24 for the current verification runner).
- Set production secrets only in the deployment secret manager; confirm no secrets are present in client assets, logs, source, artifacts, or build output.
- Configure Supabase Auth origins, email delivery, MFA, Storage access, and RLS before allowing users to sign in.
- Set and verify per-user AI quotas, global provider spending alerts, request timeouts, and bounded retry settings before enabling Gemini traffic.
- Configure TURN for production media and validate it over independent networks and devices. STUN-only connectivity is not a production cross-network verification.
- Confirm logs exclude credentials, prompts, document contents, tokens, and other private user data. Check provider and database metrics without recording sensitive payloads.
- Verify backups, alert routing, on-call ownership, and the application/database recovery sequence.
- Deploy only after explicit approval; then smoke-test login/MFA, room admission and invitations, notes, planner, AI tools, and error/retry paths.

## Remaining release gates

- A bounded real Gemini evaluation using synthetic materials, with explicit spending authorization and recorded model IDs, token usage, latency, and acceptance results.
- Cross-network WebRTC tests with independent networks/devices and the production TURN configuration.
- A reviewed staging run against the actual intended release project, followed by backup/restore evidence and a rollback rehearsal.
- Explicit approval of the destination and deployment window.
