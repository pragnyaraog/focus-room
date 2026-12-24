# Phase 3 browser suite follow-up

Manual verification reported by the operator succeeded for registration, Gmail verification,
password recovery, Google sign-in and profile logout. The previous automated browser run
passed the sidebar and notification scenario and failed three others.

| Reported line | What failed | Correction |
| --- | --- | --- |
| 201 | Successful logout had already returned HTTP 204 and passed the Origin assertion. The failure was the `Sec-Fetch-Site` comparison, before cross-tab, browser back or the protected-route checks. | Read actual sent headers from Chromium DevTools Protocol and remove blanket Playwright request interception. Retain the exact Origin, Fetch Metadata, Referer and status checks. |
| 166 | A case-insensitive Password substring matched both the main panel and the nested password-change code summary. The development hot-update abort was a separate network event and cannot establish the click failure. | Select the top-level summary containing the exact Password title. Use `next start` in a separate build directory to remove HMR from the rehearsal. |
| 225 | Native form rejection had already returned HTTP 403 and passed the opaque Origin check. The failure was the `Sec-Fetch-Site` comparison. The retry using the real MFA logout control had not run. | Check native request headers at Chromium's network layer with no blanket interception. Keep the opaque request rejection, duplicate-click protection, inline error, retry and logout checks. |

The old wrapper discarded actual and expected values, so the two original Fetch Metadata
values are unconfirmed. The updated wrapper prints an allowlisted set of values. Other strings,
objects, browser error messages, query parameters and credential-bearing headers are excluded.
The browser test isolates interception to its explicit failure injections.

The profile scenario now creates a protected Settings history entry before loading Dashboard.
Because successful logout replaces the current entry, Back must revisit Settings and land on
login through its server guard, including when Chromium restores an entry first. The existing
cross-tab assertion checks the previously loaded second tab. The earlier header failures did not
reach either check, and the available results do not establish an application defect in those paths.
No production authentication, MFA, RLS or CSRF rules were changed.

## Verification

- The application suite passed 40/40. Lint passed. The production build passed with a separate
  output directory and loopback compile-only configuration.
- The four Playwright scenarios remain pending. The sandbox could not open the local Docker
  socket or reach the Next.js and Supabase ports. The production launcher verifies and obtains
  the actual local keys on the Mac. Compile-only values are never used for a browser run.
- Run the exact [Mac Terminal commands](phase3-testing.md#browser-regression-suite) against the
  existing staging stack. No database reset, migration or provider configuration is required.

## Modified files

- `tests/integration/browser/phase3.test.mjs`
- `scripts/phase3/start-local-next.mjs`
- `next.config.js`
- `.gitignore`
- `docs/phase3-testing.md`, this report and `phase3-review.zip`
