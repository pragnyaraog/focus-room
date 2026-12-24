# Phase 3 authentication and account security

The implementation keeps Supabase Auth and the existing Phase 2 schema, row policies, and triggers.
It uses the installed Next.js 15.5.20, React 19.2.7, Supabase SSR 0.12.3 and Supabase JS 2.110.8.
No hosted Auth settings, databases, or deployments were changed.

## Architecture

Next.js 15 middleware handles protected pages and API paths with the cookie-backed SSR client.
It forwards refreshed cookies to the response and downstream request, and prevents shared caching.
The middleware and guarded server-client path verify the provider user and claims. Existing data
actions derive the actor from the guarded server client; auth flows use the raw SSR Auth client
for sign-in, recovery and factor challenges. The browser uses one Supabase SSR client. It refreshes
server-rendered auth state after identity changes, and its Realtime identity helper requires a
provider user. Supabase RLS remains authoritative for browser data requests.
[Supabase SSR guidance](https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=nextjs)

Registration creates no custom profile row. The Phase 2 database trigger provisions profiles for
new users, including Google identities. Duplicate registrations use the same mailbox instructions.
Recovery and confirmation emails carry provider token hashes. A confirmation POST consumes the
link, which prevents a GET from consuming it during ordinary link previews. Recovery requires
a signed, ten-minute, HttpOnly proof bound to the verified user and provider session ID. An
ordinary sign-in is insufficient. If a verified factor exists, the user completes MFA before
reset. After a successful reset, the app asks the provider to revoke refresh sessions globally and
reports any revocation failure. The Google callback uses provider PKCE, an allowlisted internal
destination and a configured canonical origin.

TOTP uses provider enrollment and challenge APIs. QR data is displayed transiently. The app does
not log OTPs or store TOTP secrets in custom database tables. Sensitive actions require a fresh
TOTP assertion for an enrolled account, or current-password proof where supported. Provider nonce
reauthentication is available for password changes. OAuth-only users can begin MFA enrollment
after a recent provider sign-in. Provider behavior, including native endpoints that bypass the app,
requires staging verification.

## Forward migrations

| File | Purpose |
|---|---|
| `supabase/migrations/20261209000100_auth_assurance.sql` | Adds restrictive policies to the 30 reviewed Phase 2 public tables. A narrow definer checks the caller's JWT and reads their own verified-factor state. Definer RPCs with authenticated access are gated at their public entry point; underlying implementations move to the private schema. Existing policy helpers retain their OIDs. |
| `supabase/migrations/managed/20261209000150_auth_assurance_storage.sql` | Adds a restrictive AAL gate to the three reviewed application buckets. Apply using the Storage executor after the application migration. |
| `supabase/migrations/managed/20261209000200_auth_assurance_realtime.sql` | Optional restrictive gate for private application room topics on installations where that separately approved feature is used. Postgres Changes checks the table's row policy. |

Phase 2 migration files were left intact. Apply Phase 3 after the validated Phase 2 chain and
keep application traffic gated until the application and required managed Storage policies
are in place. SQL execution and compatibility verification are pending. The suite's Phase 2
postflight still expects its original policy inventory while allowing the separately named
restrictive MFA overlays. The database owner requires existing read access to Auth factor
metadata. No Phase 3 file writes managed Auth tables. An installed optional whiteboard proposal
trips a migration guard pending a review of its additional routes and RPCs.
[Supabase MFA guidance](https://supabase.com/docs/guides/auth/auth-mfa)

## Feature status

| Feature | Status | Evidence and limits |
|---|---|---|
| Redirect rules, identity decision and recovery-proof validation | Implemented and runtime verified | Executed Node unit tests. Browser flows are listed separately. |
| Registration, duplicate handling, login and email confirmation/resend | Implemented but not runtime verified | Includes validation and a browser resend cooldown. Provider email configuration and real Mailpit checks are pending. |
| Password recovery and global refresh-session revocation | Implemented but not runtime verified | Includes confirmation POST, session-bound proof and native revocation. Test real expiry, resend and reuse on the local stack. |
| Google OAuth and profile onboarding | Blocked by external configuration | PKCE initiation and callback are implemented. No Google credentials or end-to-end verification were available. |
| Session refresh, protected routes and API boundaries | Implemented but not runtime verified | Requires browser and expired-token checks with the deployed cookie configuration. |
| TOTP enrollment, challenge, removal and direct-access enforcement | Implemented but not runtime verified | Local provider settings and Phase 3 SQL need isolated verification. |
| Account security and provider/device information | Partially implemented | Verified email, password and email changes, provider list, authenticator management, current-session reference and native logout scopes are implemented but not runtime verified. An arbitrary remote-device list, individual remote-device revocation, and identity linking/unlinking are unavailable in this UI. |
| Recovery codes and self-service account deletion | Not implemented | Recovery codes were excluded. The previous deletion control was removed pending resolution of the documented Phase 2 account-deletion FK and data-retention contract. |

## Verification and release gates

The workspace cannot reach the local PostgreSQL or Mailpit ports. No database migration, Mailpit
delivery, or browser Auth scenario ran here. The [local guide](phase3-testing.md) includes exact
commands to apply the new SQL, exercise provider behavior against fresh users, and rerun all
23 Phase 2 integration scenarios. Build and lint results are recorded in the review summary.

- Verify local Phase 3 SQL plus the Phase 2 regression suite, real Mailpit and browser flows,
  direct AAL1 denial for tables, RPC and Storage, and valid AAL2 behavior before considering
  production. Keep optional private Realtime topics disabled until their grants and reconnect
  behavior are separately approved.
- Configure production HTTPS origin, redirects, verified-email enforcement, secure email changes,
  provider password policy, SMTP, templates, rate limits, native MFA behavior and credentials
  before opening traffic. The application cooldown is per browser; provider-wide rate limits
  remain necessary. Enforce matching Auth settings on native client endpoints.
- Revocation targets refresh sessions. Previously issued access tokens can remain valid until
  their configured expiry. App-side recent proof does not add a custom revocation list to Supabase.
  The recovery proof governs the app password-reset endpoint; Supabase independently controls
  the session and its native endpoints. Keep CDN responses private and redact auth-link query
  strings from external access logs. Public profile projections and public avatar bytes remain public
  under the existing Phase 2 contract. [Supabase session expiry and revocation](https://supabase.com/docs/guides/auth/sessions)
- Obtain database, Auth/Storage, application security and release-owner approvals. Reuse the
  Phase 2 backup/recovery checklist and maintain a separate Phase 3 migration ledger. Recovery
  requires a reviewed forward correction or compatible rollback and must preserve the access controls.

## Recovery consistency and native session limits

Middleware and the guarded server client share the verified-identity and HMAC recovery decision.
An authenticated user with a valid, session-bound recovery proof is sent from protected GET pages
to reset. Protected APIs and non-GET requests return 403. Direct guarded server-action actor lookup
also denies normal data access. When MFA is pending, the MFA challenge takes precedence. After it
succeeds, the existing proof retains its original expiration while binding to the verified session.
The reset page remains reachable for the recovery flow.

This is an application-side boundary tied to the signed proof cookie. Supabase issues a native
session during recovery. Supabase's native Auth, REST, Storage and Realtime endpoints cannot see
or enforce this application cookie. Their provider-side configuration, RLS and MFA policies still
apply. A client that omits the cookie, or whose proof expires, can retain whatever access the
provider JWT permits. An expired proof cannot authorize the app's password-reset action. A
successful app reset requests global refresh-session revocation, and issued JWTs may remain
valid until expiry.
