# Phase 3 initial authentication audit

Recorded before implementation. Installed dependencies are Next.js 15.5.20, React 19, Supabase SSR 0.12.3 and Supabase JS 2.110.8. The existing browser singleton and SSR cookie client are suitable foundations. Supabase Auth remains authoritative.

- Login and signup pages delegate to client forms. OAuth code exchange exists in two callbacks. Redirect handling accepts any leading slash. Verify Email is a placeholder. Forgot and reset forms simulate success with timers.
- Middleware validates the user but treats nearly every public URL as protected, excludes all APIs, and returns redirects without forwarding refreshed cookies. Its signed-in redirect blocks password recovery. Dashboard and room-session layouts separately check authentication.
- Server actions normally derive the actor from Supabase. Phase 2 scopes tables, Storage and RPCs by identity and membership. Those grants do not distinguish AAL1 from AAL2. Middleware alone cannot protect direct Data API, Storage or Realtime clients. Definer RPCs require separate inspection from row policies.
- Password change signs in again on the active client, which can downgrade the current MFA session. MFA actions exist but the settings toggle is simulated. Account deletion does not require fresh proof. Existing logout callers use the provider default scope without clear UI wording.
- Application device rows represent activity metadata, not Auth sessions. Deleting those rows does not revoke authentication. The browser Realtime helper can synthesize guest identity, which is unsuitable for protected interfaces.
- Profile creation is handled by the existing Auth trigger chain in Phase 2. Signup should not create a competing profile record. Provider configuration, token lifetimes and delivery require separate local verification.
