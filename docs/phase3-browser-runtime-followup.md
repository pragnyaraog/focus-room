# Phase 3 production browser rerun follow-up

The operator ran the suite on a confirmed production-mode Next.js server. One scenario passed
and three failed. There were no hot-reload or request failures in that run.

| Failure | Confirmed finding | Change and remaining verification |
| --- | --- | --- |
| Profile logout | The old helper reused one location for the primary redirect, second tab, Back and direct-route rejection. The timeout identifies none of those calls. An existing timing dependency was confirmed in source. This-device logout published only after the login page hydrated. | Publish after the revocation response and before navigation. Keep the login notice fallback for all-device sign-out. Protected tabs also revalidate when they become visible. The suite distinguishes the primary redirect, publication, background-tab return, cookie and API denial, Back and direct Dashboard rejection. The exact original timing failure and any refresh race remain unconfirmed. |
| Security settings | The new-password label wrapped a visibility-toggle button, allowing the button's accessible text to affect the exact label match. | Generate a unique React ID per input, associate its label with `htmlFor`, and place the toggle outside the label. The browser checks that the Password panel is open, only one top-level panel is open, the exact label resolves visibly and the toggle preserves that association. |
| MFA logout | The old test waited for the rejected POST response and did not wait for the document navigation to finish before navigating away. Its account had no verified TOTP factor. A navigation race is consistent with the failure but has not been independently reproduced. | Wait for the 403 navigation through load, then return to the challenge. Enroll and verify a fixture TOTP factor with the native API, then use a separate browser AAL1 sign-in. Assert the challenge field, API rejection, opaque-origin rejection, duplicate prevention, inline feedback and successful retry. |

Stage failures report an allowlisted URL pathname, element visibility, safe expected and actual
values, browser error categories and sanitized request failures. The production launcher and SQL
are unchanged. The sign-out endpoint continues to enforce its existing Origin and Fetch Metadata
checks before calling Supabase. Revocation behavior and access-token expiry limits are unchanged.

## Changed files

- `components/auth/AccountForm.jsx`, `components/auth/SignOutForm.jsx` and `components/auth/SignOutNotice.jsx`
- `app/(auth)/login/page.jsx`, `context/AuthContext.jsx` and `lib/auth/signout-event.js`
- `tests/integration/browser/phase3.test.mjs`, `tests/integration/auth/phase3.test.mjs` and `tests/integration/auth/totp-fixture.mjs`
- `docs/phase3-testing.md`, this report and `phase3-review.zip`

The application suite passed 40/40, lint passed and the isolated production build passed.
Browser and local Auth runtime execution are pending because the sandbox cannot access local
Docker or the loopback services. Run the three [targeted Mac Terminal commands](phase3-testing.md#targeted-production-reruns-after-the-three-browser-failures)
and then the full suite.
