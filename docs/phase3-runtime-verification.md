# Phase 3 runtime readiness verification

- The staging config dry run validated the actual CLI 3.5.0 JSONC and its project ID, API,
  database, Studio and local SMTP ports, and PostgreSQL major version. The existing backup
  matches the unmodified config byte-for-byte. Sandbox permissions prevented creating the first
  template file in staging. The apply path and idempotent rerun passed on a temporary copy. A
  duplicate-key test was rejected before writes. No database or staging configuration changed.
- Both protected middleware and server-action identity checks now use the same recovery proof
  decision. Regression coverage exercises ordinary, expired, different-session, valid recovery,
  and MFA-required calls. The app-only boundary and native Supabase session limitations are
  documented in the implementation report.
- Static review compared all 14 wrapped RPC declarations against Phase 2, including function
  argument declarations and returns. The exported role grants include postgres SELECT on
  auth.mfa_factors. The local preflight checks schema and column access, BYPASSRLS or superuser
  status, Auth helper availability and Phase 2 RPC ownership and ACLs. The postflight checks
  effective public and private RPC privileges, signature metadata and required restrictive RLS
  policies. SQL execution is pending because localhost database access is blocked.
- The provider suite and 23 Phase 2 integration scenarios must be run after the local restart
  and reviewed migration application. No Google configuration or hosted operation was performed.

Follow [the Mac Terminal runbook](phase3-testing.md) for the config and templates, restart,
SQL preflight/application/postflight, integration suites and loopback-only Next.js launcher.
