# Phase 3 browser remediation

## Findings and changes

- Dashboard hydration previously invoked `getDashboardData()` and the shared shell's `getStreak()` as browser Server Action POSTs. Neither call handled a rejected transport promise, so a failed POST could surface as `TypeError: Failed to fetch`. They now load through verified, user-scoped server rendering. The dashboard reports unavailable data and allows retry. Live counts use the authorized RPC, and room avatar placeholders no longer call an external service.
- Initial notification reads could log a transport rejection in the Next.js development overlay. Notifications now present an unavailable state and retry, including after Realtime update or delete. The dashboard has no Gemini request on initial load. Both Supabase client factories use the same public configuration and the local Next.js launcher pins it to loopback. The exact failed request from the manual browser session is unconfirmed. The browser regression suite records safe request diagnostics for a local reproduction.
- The sidebar and profile menu previously issued browser-provider sign-out and then combined router navigation with one or more refreshes from auth-state listeners. Current-device sign-out uses a shared fetch POST, native Supabase local scope, SSR cookie writes and full navigation after HTTP 204. Controls report failure inline. See [the logout origin follow-up](phase3-logout-origin.md). Settings and the MFA challenge use the same endpoint. Other-device and global revocation still require the existing password or recent MFA proof.
- The signed-out page signals other same-origin app tabs to revalidate. SDK sign-out events also force revalidation. Protected pages use private no-store responses and hide the saved document before browser back-forward cache restoration. Server authentication remains authoritative on navigation. Supabase revokes refresh sessions by scope. Already-issued access tokens can remain valid until expiry.
- Account Security displays compact Email, Password, Two-factor authentication and Sessions sections with controls in exclusive expandable panels. It exposes one TOTP enrollment path and retains removal for verified and pending factors. MFA remains optional at enrollment and enforced for enrolled users. Session controls request proof after the user selects a scope.
- AI FocusRoom HTML templates use native Supabase confirmation, recovery, email-change and reauthentication mechanisms. See [Email and Google setup](phase3-email-and-google.md).

## Modified files

| Area | Files |
| --- | --- |
| Dashboard | `app/(dashboard)/dashboard/page.jsx`, `app/(dashboard)/dashboard/DashboardView.jsx`, `app/(dashboard)/layout.jsx`, `app/actions/dashboard.js`, `hooks/use-notifications.js`, `components/navigation/NotificationBell.jsx` |
| Sign-out and session UI | `app/auth/signout/route.js`, `app/(auth)/login/page.jsx`, `app/(auth)/mfa/page.jsx`, `app/actions/security.js`, `middleware.js`, `components/auth/SignOutForm.jsx`, `components/auth/SignOutNotice.jsx`, `components/layout/MainLayout.jsx`, `components/navigation/UserMenu.jsx`, `context/AuthContext.jsx` |
| Security settings | `components/settings/SecuritySettingsSection.jsx` |
| Templates and review | `docs/phase3-email/*.html`, `scripts/phase3/configure-local-auth.py`, `tests/integration/browser/phase3.test.mjs`, `docs/phase3-testing.md`, `docs/phase3-email-and-google.md`, this report and the review ZIP |

## Verification

| Check | Result |
| --- | --- |
| Application tests | 39/39 passed under Node.js 24.4.1 |
| Lint and production build | Both passed with Next.js 15.5.20 |
| Local Auth configuration | Proposed JSONC and branded templates validated in dry-run mode |
| Native Auth and database regression suites | Prior user-reported results of 4/4 and 23/23. This patch has no SQL changes |
| Browser integration | Four Playwright scenarios prepared and syntax-checked. Runtime verification pending because this workspace has no access to the Docker socket or the running local ports |
| Gmail delivery and Google OAuth | Pending approved provider configuration and real inbox and OAuth checks |

Use the [browser regression commands](phase3-testing.md#browser-regression-suite) from Mac Terminal against the already-migrated stack. For the original dashboard failure, preserve the browser Network log, reload at `http://127.0.0.1:3000/dashboard`, and record the failing method, origin, pathname, status and initiator. Leave out headers, cookies, payloads and URL query values. Confirm the browser uses `http://127.0.0.1:54321` for Supabase and that no hosted Supabase URL appears. Phase 3 sign-off still requires the browser run and provider delivery checks.
