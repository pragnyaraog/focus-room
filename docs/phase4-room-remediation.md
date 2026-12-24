# Phase 4 collaborative study rooms

## Review status

The [initial audit](phase4-room-audit.md) records the room paths and existing security contracts before implementation. Phase 4 automated validation passed on the isolated local stack. The production requirements below remain pending.

| Area | Status | Implementation |
| --- | --- | --- |
| A · Signaling and authorization | Verified locally | Caller- and session-bound database RPC, per-recipient private Broadcast, restrictive write rules, authoritative recipient checks |
| B · Lifecycle, presence and chat | Verified locally | Existing Phase 2 admission and management; short-lived leases; persistent chat with cursor pagination and reconnect catch-up |
| C · Audio, video and screen | Verified locally | Four-media-participant mesh, optional devices, sender replacement and single presenter |
| D · Whiteboard and timer | Verified locally | Ordered persisted strokes, author-only undo and redo, moderated clear, SQL timestamps and host controls |
| E · Recovery and integrated workspace | Verified locally | Bounded retries, stale-room detection, media and channel cleanup, persisted chat/board/timer recovery |
| TURN relay and cross-network media | Blocked by external infrastructure | Temporary coturn-compatible credential generation is implemented. No relay was provisioned or tested. |
| Scheduling, SFU, recording, attachments | Not implemented | Placeholder scheduling controls and simulated discovery scores were removed from the room UI. |

## Architecture

1. The workspace calls the existing Phase 2 admission action. Private room codes remain owner-visible and use the existing quota and admission paths. The application still uses the Phase 2 lifecycle lock for leave, room closure, capacity, role changes, and removal. Visibility changes use the existing owner-checked metadata update. Persistent membership and online state are displayed separately.
2. The browser opens a server-issued authorization lease keyed by a random per-tab connection ID, the verified actor, and their Supabase session. The workspace renews it every three seconds. Connected state expires after twenty seconds without renewal. One workspace lease per member per room prevents double media slots. A successful close or removal immediately blocks new authorized writes and signaling under the room lock. The official client notices the change on its next heartbeat and closes its media and subscriptions. The authenticated owner or moderator can remove only the roles the Phase 2 RPC permits. Device hardware stays under the participant's control.
3. Each media signal is an authenticated RPC call. PostgreSQL verifies both endpoints against current active membership and assurance, binds the sender from the connection lease, rate-limits, and dispatches a private Broadcast only to the recipient's connection topic. A stale cached topic receives no newly dispatched signals after its recipient loses access. The separate shared Presence topic carries an empty pulse. Presence is an untrusted refresh hint. Displayed identities, roles and online membership come from PostgreSQL. Do not add sensitive Presence payloads. A hostile client can retain an already-negotiated P2P transport until cooperating peers drop it, and already-dispatched messages can arrive after revocation. Browser-side cleanup is bounded by the authorization poll and running-tab scheduling. Existing native JWT expiry limits still apply. [Supabase Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)
4. Chat is committed before the UI clears its composer. Postgres Changes hints trigger a history refresh with verified sender names. Cursor pagination uses the existing timestamp/UUID columns. Reconnect catch-up merges by message ID and scans up to ten pages before reporting a gap. Attachments remain disabled in this workspace.
5. The board serializes commits across users under the room row lock. Stroke IDs deduplicate within a clear epoch. A revision orders snapshots and a clear increments the epoch, rejecting stale strokes. Positions are normalized. Undo and redo toggle only the caller's strokes, with the newest eligible stroke selected by the UI. Erasing is a replayed transparent stroke. Clear requires host or moderator membership. A board is capped at 300 strokes and 256 KiB. The drawing surface requires a pointing device, while its toolbar is keyboard accessible.
6. Host-only timer transitions store a deadline and paused seconds. Clients estimate the display locally from the authoritative clock and resynchronize with snapshots. Breaks start explicitly. This room-wide timer is separate from the existing personal study sessions and analytics contract. The client attempts to finish personal sessions on normal departure. A browser crash or OS kill can prevent the final legacy analytics call. An unclean tab close may also leave a lease until its expiry.

## Media design and limits

The mesh creates at most three peer connections per participant. The lower connection ID creates the initial audio and video transceivers. Negotiation work is serialized on each peer, simultaneous offers use a deterministic polite peer, and ICE is buffered until a remote description is available. An unresolved connection attempts up to two retries or ICE restarts. Failed or disconnected state is displayed per participant; after reconnect, devices remain off until the participant rejoins media. Capture requires a user action. Camera and microphone can be enabled, disabled or switched independently. Screens are selected natively and use the camera's video sender. Only one active presenter is reserved in the database; stopping or a browser-native end restores the prior camera track. Supplying an untrusted sender ID in an SDP/ICE payload cannot impersonate a room member. [MDN perfect negotiation](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Perfect_negotiation)

Four is an enforced design cap, with no throughput or cross-network claim. One room can have more persistent memberships than media slots. Each talker sends to up to three peers, and screen sharing uses the same video slot. Move to an SFU if measured upload, CPU, group size, or concurrent presentation needs exceed that envelope. No paid infrastructure was introduced.

For deployment, configure optional server-side `FOCUSROOM_STUN_URLS`, `FOCUSROOM_TURN_URLS`, and `FOCUSROOM_TURN_SECRET`. The credential endpoint is protected by verified room membership and MFA and returns one-hour HMAC credentials compatible with coturn's REST secret mode. Configure coturn relay addresses, UDP/TCP and TLS listeners, firewall rules, authentication, bandwidth quotas and abuse monitoring independently. Rotate the secret as a server credential. Check actual selected ICE pairs on two devices and networks, then force or observe a relay candidate in the test environment. Use HTTPS for browser media outside loopback. [coturn server configuration](https://github.com/coturn/coturn/blob/master/README.turnserver)

## Forward migrations and deployment gates

1. `supabase/migrations/20261210000100_room_collaboration.sql` creates internal connection, board and clock tables, plus restricted verified-actor RPCs. Apply as the existing application owner after the Phase 2 and Phase 3 application and Storage chain.
2. `supabase/migrations/managed/20261210000150_room_collaboration_realtime.sql` adds policies through the authorized managed Realtime executor. It uses a separate topic namespace and does not require the older experimental Phase 3 `room:` policy. The optional Phase 2 snapshot proposal is unused.

Keep `realtime` and `focusroom_security` outside the PostgREST exposed schemas. Confirm database Broadcast and tenant private-channel support. Confirm whether globally disabling public channels affects existing Postgres Changes subscriptions before changing any tenant-wide setting. Validate native JWT refresh, closure, removal and MFA elevation with live Realtime on staging before production approval. Ensure qualified access to `auth.mfa_factors` and `realtime.send` with preflight and a live delivery test. Keep previous migrations and existing data intact.

If rollout is interrupted, preserve the completed transactions. Each file is transactional; rerun the staging helper after reviewing any failure. For an application rollback, restore the prior app artifact and preserve the new board/timer data. Review revoking execution for the Phase 4 public RPCs and disabling the Phase 4 Realtime policies if the protocol must be taken offline. Existing Phase 2 chat and lifecycle can continue independently. Back up and verify the existing database before any approved production rollout.

## Local verification reference

Use these commands from the repository root to reproduce the verification against the existing migrated local stack. The two migration transactions have already been committed locally.

Stop any existing Next.js process. Use the local production launcher in the first terminal.

```sh
node scripts/phase3/start-local-next.mjs --production
```

Use a second terminal from the app root for the verification suites.

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only
export FOCUSROOM_BROWSER_TOOLS="$(mktemp -d "${TMPDIR:-/tmp}/focusroom-phase4-browser.XXXXXX")"
npm install --prefix "$FOCUSROOM_BROWSER_TOOLS" --no-audit --no-fund playwright
"$FOCUSROOM_BROWSER_TOOLS/node_modules/.bin/playwright" install chromium

npm test
npm run lint
npm run build
node --test tests/integration/auth/phase3.test.mjs
node --test tests/integration/http/auth-redirects.test.mjs
node --test --test-concurrency=1 tests/integration/browser/phase3.test.mjs
bash tests/integration/database/run-local-phase2.sh --integration-only
node --test --test-concurrency=1 tests/integration/collaboration/database.test.mjs
FOCUSROOM_PHASE4_HEADED=1 node --test --test-concurrency=1 tests/integration/collaboration/browser.test.mjs
```

The Playwright tests create fresh independent accounts/contexts. Chromium fake camera and microphone inputs supply synthetic media, but the tests require actual inbound RTP bytes and live remote tracks. A real browser tab is captured for screen sharing and the receiver must render its colored pixels. The desktop session may need macOS Screen Recording permission. For manual checks, open three distinct browser profiles, exercise device permission denial and optional devices, verify native Stop Sharing and camera restoration, remove a participant while connected, and check cleanup after logout. Repeat on separate physical devices and networks before the media release gate.

## Modified areas

- Room entry routes and section aliases, the collaborative workspace and its board/timer components.
- The collaboration hook, bounded mesh, ICE configuration endpoint and connection release endpoint. The workspace uses the Phase 3 sign-out flow and releases its room connection before the sign-out request.
- Existing room chat actions and hook, room discovery cards and honest membership counts.
- The two new forward SQL files, loopback staging helper, preflight, unit tests and dedicated Supabase/Playwright suites.

## Verification results

| Check | Result | Evidence |
| --- | --- | --- |
| Phase 4 local rollout | Both migrations committed and five managed Realtime policies installed | Operator |
| Phase 4 collaboration database scenario | Passed | Operator |
| Phase 2 database regressions | 23/23 passed | Operator |
| Phase 3 native authentication | 4/4 passed | Operator |
| Phase 3 browser regressions | 4/4 passed | Operator |
| HTTP redirect regressions | 3/3 passed | Operator |
| Final Phase 4 collaboration browser suite | 2/2 passed, zero failures | Operator |
| Public-room browser scenario | Passed in 20451.999791 ms | Operator |
| Private-room browser scenario | Passed in 7822.7895 ms | Operator |
| Application tests | 47/47 passed | Prior implementation verification |
| Lint and production build | Both passed | Prior implementation verification |

The public-room scenario verified three-party media, remote screen pixels, moderation and removal, in-room logout cleanup on pagehide, offline presence, and host room closure. The private-room scenario verified admission, persistent board and chat, timer behavior, and reconnect. Local media coverage used Chromium fake camera and microphone inputs and an actual captured browser tab.

## Pending production requirements

- **Physical-device media testing.** Verify camera, microphone, screen sharing, and cleanup on separate physical devices using real hardware.
- **TURN provisioning.** Deploy and configure the relay in the target environment and verify authenticated relay allocation.
- **Cross-network verification.** Test media and screen sharing across different networks, including a relay path. Confirm the selected ICE candidate pairs.
- **Hosted migration rollout.** Apply both Phase 4 migrations in order through the authorized hosted executors after preflight, then verify managed Realtime policies and live delivery in hosted staging before production rollout.
