# Phase 6 · Product polish and production readiness

## Scope and checkpoint plan

Phase 6 is final product polish and production readiness. It adds no major product feature and preserves the validated migration chain and existing architecture.

1. **Navigation and page audit** — inspect every route, identify unfinished controls and replace misleading placeholder destinations with accurate states.
2. **Core journey polish** — verify account access, dashboard, notes, rooms, AI workspaces and planner, then repair broken actions and loading/retry paths.
3. **Responsive and accessible review** — check narrow viewports, keyboard access, labels, focus, contrast and reduced-motion behavior on key journeys.
4. **Operational readiness** — document environment variables, secret handling, hosting requirements, rollback and smoke checks.
5. **Release verification** — run application, auth, collaboration, database and browser regressions, lint and production build.

## Checkpoint 1 completed

The settings Billing, Integrations and Appearance routes previously rendered only “Under Construction.” They now explain the current product state, avoid implying unsupported account changes, and provide a keyboard-visible return link. These routes were narrow corrections with no new settings behavior.

## Verification performed

Results and runtime limits are recorded in the checkpoint reports below. Cross-network WebRTC and real Gemini evaluation remain Phase 7 release gates. No paid requests or deployments are part of Phase 6.

## Production checklist

- [ ] Confirm production origin, TLS, trusted host and CSRF/origin settings.
- [ ] Configure Supabase URL and publishable key for the intended project.
- [ ] Configure server-only service role and Gemini credentials through the host secret manager.
- [ ] Confirm MFA, email templates, redirect URLs, Storage policies, RLS and database grants against the approved migrations.
- [ ] Configure TURN servers and verify cross-network WebRTC with independent networks and devices.
- [ ] Set global AI quota caps and provider budget alerts before enabling paid traffic.
- [ ] Run the approved real Gemini evaluation with a spending ceiling and record resolved model IDs and usage metadata.
- [ ] Apply no schema changes without a separately reviewed forward migration and staged backup/rehearsal.
- [ ] Run the complete authentication, collaboration, database and browser suite against the intended staging environment.
- [ ] Review monitoring, backups, incident response and rollback procedure.
- [ ] Obtain production approval before deployment.

## Checkpoint 2 · Responsive dashboard and navigation

The authenticated dashboard now uses a wider, responsive bento grid with aligned card regions: live rooms span the workspace area, study and note cards share consistent columns, and the secondary rail stacks on small screens and moves to a compact single-column rail on desktop. Existing data and actions are preserved.

The shared mobile navigation uses a bounded viewport width, labeled open/close controls, expanded state, a dialog role and visible keyboard focus. Header spacing and search visibility adapt at tablet widths. Notification dropdown width is bounded to the viewport, and notification rows are keyboard-operable buttons with visible focus treatment.

Added a Playwright check for dashboard overflow at desktop and mobile widths and for opening and closing mobile navigation. It is included in the existing Phase 5H combined runner through its browser-all path. Browser execution still depends on Docker, Supabase, Chromium and local staging credentials.

## Latest local checks

- Node.js 24 application tests: 111 passed, 0 failed.
- Lint: passed with no ESLint warnings or errors. Next reports its existing next lint deprecation notice.
- Production build: passed, 55/55 pages generated.
- The newly added authenticated Playwright viewport test was not executed in this environment. No local browser/database result is claimed for it.

## Checkpoint 3 · Dynamic rooms, invitations and friends

Room creation now accepts a user-entered subject and validates it server-side. Room subject, language and difficulty filters are derived from loaded authorized public and joined rooms; an empty subject filter is hidden. Dashboard subject cards now derive from active rooms where the signed-in user is a member.

Public member totals are refreshed from the serialized database count RPC. Cards show a disabled “Room full” action when capacity is reached, while existing members can rejoin idempotently. Admission remains serialized and checks existing membership before capacity. Private friend invitations are issued only between accepted connections by an active room member, and the named recipient is admitted through the same capacity-locked RPC. Native room join alerts were replaced by the app toast.

Friends use the existing follower graph. The dashboard supports profile search, requests, accept/reject, removal, room invitations and an invitation acceptance page. Online state comes from authenticated `user_presence` updates, is visible only to accepted friends, updates through Supabase Realtime and expires after 90 seconds. Presence mutations, profile discovery, room admission and invitations retain MFA checks; RLS remains enabled. A local-only cleanup script lists rooms owned by confirmed synthetic fixture accounts, requires `--confirm`, and skips any room with a non-synthetic member.

The forward migration is [20261224000100_friends_presence_invites.sql](../supabase/migrations/20261224000100_friends_presence_invites.sql). The consolidated runner applies pending local migrations only when its directory RPC is absent, then checks function grants, RLS policies and Realtime publication. Existing migrations are not edited or reapplied.

### Verification results

- Application suite: **112/112 passed**.
- Lint: **passed**, no ESLint warnings or errors (existing Next `next lint` deprecation notice).
- Production build: **passed**, 55/55 pages generated, including the invitation route.
- Added database coverage for two-user public admission, capacity, rejoin, friend privacy, presence expiry behavior and invited private admission; **not run** because Docker daemon access returned `operation not permitted`.
- Added two-user browser coverage for public room creation/join/full state and friend request, accept, online presence and private invitation; **not run** for the same Docker blocker.

One local command completes the migration gate, application/auth/collaboration/AI database suites and combined browser suites without resetting data or repeating an already-present forward migration:

```bash
bash scripts/phase5h/verify.sh all
```

To inspect leftover synthetic collaboration fixtures without deleting, use `node scripts/cleanup-synthetic-collaboration-fixtures.mjs`; append `--confirm` only to remove the listed synthetic-only rooms. No user rooms are selected by this script.

Real Gemini quality evaluation and cross-network WebRTC remain release gates. Local database and browser verification remain blocked until Docker Desktop grants the current terminal access to its daemon socket.
