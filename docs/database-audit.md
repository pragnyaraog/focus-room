# AI FocusRoom Phase 2 database audit

## 1. Executive summary

**Release gate remains closed.** The application implements Phase 1 checks, while the schema that governs direct database access is unavailable. The configured PostgreSQL and Supabase API hosts both returned `ENOTFOUND`. There is no live schema confirmation, SQL execution, data inspection or policy change in this phase. The migration directory contains no runnable migration. Phase 1 source and SQL proposals are preserved.

A source-derived contract, catalog export recipe, staged migration design and executable local integration-test draft are included. The first deployment dependency is a reviewed authoritative schema and migration history. The highest-risk areas are direct membership and role mutations, legacy chat/view paths, overlapping policies, caller-controlled vector RPC inputs and an app leave path that conflicts with the proposed code-column privilege changes.

## 2. Authoritative schema availability

The runnable application is `focus-room/`. Git reports no repository. The environment declares public Supabase URL/key, service-role key, optional PostgreSQL URL and Gemini key. Values were not printed. PostgreSQL client tools are present locally, but DNS failed before either configured target could be reached. Supabase CLI was not detected. Live PostgreSQL version, extensions, all tables, defaults, nullability, constraints, indexes, views, functions, triggers, grants, RLS, bucket configuration and publication membership are **unknown**. The shipped legacy SQL confirms only what is present in this workspace.

### Export locally without sending credentials

Configure an OS-local libpq service named `focusroom_catalog` with the authorized read-only database role, hostname, database and TLS configuration from your local Supabase connection information. Store the password in a permission-restricted libpq password file, or let PostgreSQL tools prompt. Do not put the password in the command, shell history, artifacts or chat. Use a compatible `pg_dump` client for the server major version. In the application root run:

```sh
umask 077
focusroom_export_dir="$(mktemp -d "${TMPDIR:-/tmp}/focusroom-schema.XXXXXXXX")"
PGSERVICE=focusroom_catalog PGCONNECT_TIMEOUT=10 PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=30000' \
  pg_dump --schema-only --schema=public --file="$focusroom_export_dir/public-schema.sql"
PGSERVICE=focusroom_catalog PGCONNECT_TIMEOUT=10 \
  psql -X -v ON_ERROR_STOP=1 -f database/inspection/catalog.sql \
  > "$focusroom_export_dir/catalog.txt"
printf '%s\n' "$focusroom_export_dir"
```

Repeat the schema-only dump with an additional `--schema=<approved_application_schema>` for each relevant custom schema from the inventory. Keep owner and ACL clauses. In the Supabase SQL Editor, the alternative is to execute the SELECT groups in [catalog.sql](../database/inspection/catalog.sql) without changing them into migration SQL. Submit only reviewed metadata. Routine definitions, trigger definitions and defaults can contain embedded secrets. Review locally before sharing. If any managed-schema metadata is inaccessible, record the failed section and use a dashboard-provided policy export or a locally approved read-only role. Supply migration file names/versions and enabled API schemas from the dashboard independently of the dump. The script reads bucket configuration only. It does not list objects or query Auth users or application rows.

## 3. Entity-relationship overview

These are intended source relationships, except where the checked-in legacy SQL explicitly defines them. They do not establish hosted foreign keys.

```mermaid
flowchart LR
  A[Supabase Auth users] --> P[profiles]
  P --> M[room_members]
  R[study_rooms] --> M
  R --> C[room_messages]
  R --> S[study_sessions]
  P --> N[notes]
  N --> H[note_shares and note_public_links]
  P --> T[doubt_sessions]
  T --> E[doubt_messages]
  R -. optional scope .-> T
  R -. optional scope .-> D[documents]
  P --> D
  D --> K[document_chunks]
  P --> X[ai_matches and direct_messages]
  X --> Y[match_messages and notifications]
  P --> Z[tasks, calendar, streaks and achievements]
```

The legacy schema instead connects `rooms.id` as text to `messages`, `whiteboard_snapshots` and `room_members`, and connects room/user actors to `public.users`. Phase 1 admission validates UUID room IDs and expects `study_rooms.created_by`, membership roles and current room status. A text-to-UUID conversion or FK retarget can invalidate real data and needs explicit design.

## 4. Database dependency matrix

Scope covers page, component, action, API, query helper, Auth, Storage and Realtime call sites. The columns below are names read, written, filtered or embedded by current source. Wildcard reads may depend on additional live columns. **Unknown** applies to all live definitions. **Local** means a repository definition exists. **Proposal** means unapplied SQL only.

| Feature | Table/View/RPC | Required columns or contract | Operations | Authorization requirement | Exists in live DB | Discrepancy |
|---|---|---|---|---|---|---|
| Auth signup, recovery, OAuth, password and MFA | Supabase Auth users, sessions, factors and signup triggers | Auth identity; email and metadata through provider; app does not query password or MFA tables | Provider sign-in/out, callback exchange, factor actions and self-delete | Auth provider identity and verified own account; reserve elevated delete for self | Unknown | Local signup triggers for both profile stores. Auth lifecycle settings and provider tables are managed. |
| Profiles, avatars and timezone | `profiles` | `id, username, full_name, email, avatar_url, bio, study_interests, education_level, timezone, study_style, created_at, updated_at` | Lookup, public projections, owner updates, email lookup for shares | Explicit public projection; private email/preferences and owner writes | Unknown | Local profile schema omits `email` and `study_style`; broad SELECT and wildcard clients conflict with column privacy. |
| Follow relationships | `user_followers` | `id, follower_id, following_id, status, created_at` | List/count, add/remove, accept/reject | Intended public accepted relationships; pending visible only to participants; only recipient may accept | Unknown | Local table, constraint and policies; verify direct status changes and pending visibility. |
| Room directory and management | `study_rooms` | `id, name, description, subject, is_private, status, max_members, created_by, created_at, updated_at, difficulty, language, room_code` | Public list/count, owner create/edit/delete, private lookups | Public directory projection; member/private visibility; owner only mutation and code access | Unknown | Legacy `rooms` is structurally different. Current app expects PostgREST membership/profile embeddings. |
| Roster, membership and capacity | `room_members` | `room_id, user_id, role, joined_at` | Check, list/count, delete own, RPC insert, changes | Own membership and authorized roster; writes through transaction; no role self-assignment | Unknown | Local table references legacy text room IDs and users; no `role` column. |
| Code invites and admission | `admit_focusroom_member`; `study_rooms.room_code` | `p_actor,p_room_id,p_code` → status and room ID | Lock room, resolve code, count and insert | Service-only function; authenticated actor binding; owner/member/public/credential checks | Unknown | Proposal only. No tracked invite table. Existing codes may differ in width and canonicalization. |
| Room chat | `room_messages` | `id, room_id, sender_id, type, content, file_url, created_at`; sender FK embed to `profiles` | Member history and insert, server context fetch, Realtime inserts | Active member; sender bound to JWT; constrain direct writes | Unknown | Local `messages` uses `user_id` and text FK; old sender view `room_messages_with_sender` has no active caller and must be checked for exposure. |
| Whiteboard | `whiteboard_snapshots` | `room_id, canvas_data, updated_at`; local `id` | Hook reads and upserts by room | Active room member; publishing/snapshot writes scoped to room | Unknown | Local FK to legacy room; hook is separate from active room canvas. |
| Presence and WebRTC | `realtime.messages`, topic `room:<id>` | Managed Broadcast/Presence; event payloads, sender/recipient/topic | Subscribe and publish signaling/drawing/presence | Private channel authorization from verified room membership | Unknown | No tracked managed-channel policy; active room media is local. The separate hook does not request a private channel. |
| Study sessions/dashboard | `study_sessions`, `get_global_active_session_count()` | `id, user_id, room_id, subject, started_at, ended_at, duration_seconds, planned_duration_seconds`; count aggregate | Start, close, lists/ranges, upcoming/active/weekly stats | Owner rows; membership when starting in a room; public aggregate only by policy | Unknown | No tracked current schema or aggregate RPC. Admin fallback has broad visibility. |
| Doubt Solver threads | `doubt_sessions`, `doubt_messages` | Sessions `id,user_id,room_id,title,created_at`; messages `id,session_id,sender,content,created_at` | Insert, recent/list reads, thread delete | Thread owner; active membership for room-scoped thread; deliberate child cascade | Unknown | No tracked definitions. Prevent direct clients claiming the AI sender role. |
| Document metadata | `documents`, Storage bucket `documents` | DB `id,owner_id,room_id,title,file_url`; Storage object name and bucket | Upload, download, insert/list eligible metadata | Owner or active authorized room member; object path cannot confer access | Unknown | Bucket and table absent from tracked SQL; existing legacy public-URL values and current object-key values may coexist. |
| Embeddings and vector retrieval | `document_chunks`, `match_document_chunks`; historical `get_accessible_document_ids` | `document_id,content,embedding,chunk_index`; RPC receives `query_embedding,match_document_ids,match_count`; current model requests 768 values | Index insert, vector lookup | Worker-only inserts; user-scoped search with DB-side eligible-document intersection | Unknown | No extension, vector DDL or RPC bodies. Historical helper has no current call. |
| AI and code request quota | `focusroom_security.quota`, `reserve_focusroom_quota` | Proposal `actor,operation,minute_start,day_start,minute_requests,day_units`; RPC `p_actor,p_operation,p_units` → boolean | Atomic reserve, future retention sweep | Worker-only execution and no browser counter access | Unknown | Proposal only. Unit reservations and no-op on denial must be tested. |
| Partner preferences and matching | `ai_match_preferences`, `ai_matches`, `calculate_match_score` | Preferences `user_id,subjects,exam,languages,availability,goals,preferred_group_size,updated_at`; match `id,user_a_id,user_b_id,compatibility_score,shared_subjects,match_reason,status,invite_message,updated_at`; RPC `user_a,user_b` | Own preference upsert, candidate projection, pair scoring and status updates | Own raw preferences; suitable candidate projection; match participants only | Unknown | No tracked DDL or score function. App queries other users’ raw preferences and availability. |
| Partner messages and DMs | `match_messages`, `direct_messages` | Match `id,match_id,sender_id,content,type,is_read,created_at`; DM `id,sender_id,recipient_id,content,message,is_read,created_at` | Insert/history, receipt state and Realtime | Match participants or DM sender/recipient; recipient-only receipt update | Unknown | No tracked ACL, FKs or uniqueness; compatibility path writes both `message` and `content`. |
| Notes CRUD and summaries | `notes` | `id,owner_id,title,content,subject,is_pinned,is_shared,is_public,created_at,updated_at,deleted_at` | CRUD, soft delete, duplicate, pin, summaries | Owner reads/writes; explicit viewer reads and editor-authorized content updates only | Unknown | No tracked DDL. Existing editor actions remain owner-scoped; receiving edit shares needs compatible app changes. |
| Notes sharing | `note_shares`, `note_public_links` | Shares `id,note_id,shared_by,shared_with,permission,created_at`; links `id,note_id,created_by,token` | Owner grants/revokes; user-scoped share lookup | Owner creates/revokes, recipient sees own grants; no public token enumeration | Unknown | No tracked definitions or resolvable anonymous share route. |
| Calendar and planner | `calendar_events` | `id,owner_id,title,description,start_time,end_time,room_id,updated_at,completed/is_completed (dashboard compatibility reads)` | Time-range list, CRUD | Owner; explicit room association permitted only with appropriate access | Unknown | No tracked DDL. Reads and mutations without owner filter rely on RLS. Type marker is embedded in description. |
| Tasks and goals | `study_tasks` | `id,owner_id,title,subject,priority,due_date,is_completed,completed_at,created_at,updated_at` | CRUD, list/count, complete and record activity | Owner only | Unknown | No tracked DDL. Completion and activity update are separate. |
| Notifications | `notifications`, `notification_preferences` | Inbox `id,user_id,actor_id,type,title,message,is_read,action_url,action_label,created_at`; optional UI fallback `body`; preferences `user_id,session_reminders,study_partner_invites,ai_coach_suggestions,new_messages,room_invites,weekly_progress_summary,product_updates,updated_at` | List/count, subscribe, mark/update, event-driven inserts, own preferences | Recipient read/receipt; restricted event writer; preferences owner | Unknown | No tracked DDL. Browser/server actions include cross-user inserts, privileged writes and filters that require RLS reconciliation. |
| Analytics, streaks and achievements | `analytics_events`, `study_streaks`, `topic_scores`, `achievements`, `user_achievements`, activity/achievement RPCs | Events `id,user_id,event_type,metadata,created_at`; streak `user_id,current_streak,longest_streak`; scores `user_id,subject,topic,score_percentage`; awards `id,code,title,description,icon,requirement_type,requirement_value,sort_order`, assignment `user_id,achievement_id,unlocked_at`; RPCs receive `target_user_id` | Events, aggregation, catalog browse, record activity, award | Own raw metrics; deliberate public aggregates; system-owned counters and awards; RPC actor binding | Unknown | No tracked DDL or RPC bodies. Some profile routes request metrics for other users. |
| Account/session tracking | `user_sessions`, Supabase Auth admin | `id,user_id,device_label,is_current,last_active_at`; Auth current-user identifier | Device tracking CRUD; self-delete Auth | Owner-only tracking; provider revocation and deletion are separate privileged operations | Unknown | No tracked `user_sessions` DDL. Row deletion only changes the tracking list. |
| Avatar Storage | `storage.buckets`, `storage.objects` for `avatars` | Bucket ID, object key, privacy/MIME/size | Upload, read public URL; update and delete under user prefix | Only approved public asset reads; owner namespace writes | Unknown | Checked-in avatar bucket is public; INSERT policy checks bucket only. |

## 5. Schema and source discrepancies

The local profile and follower files are the most relevant shipped SQL. The migration directory previously contained scaffolding. No authoritative types, policies or function grants can be inferred from successful application builds. The names `rooms`, `messages`, `users` and the legacy message view are dependencies to inventory for compatibility and exposure, even where there is no live caller in the repository.

Sources include `database/schema/*`, `database/policies/rls/study-rooms-policies.sql`, all literal PostgREST resources under `app/actions`, dashboard/auth/API routes, `lib/supabase/queries`, both chat hooks, notification/match subscriptions and the LangGraph vector caller. Public pages without queries do not introduce DB objects. A code path with a wildcard or arbitrary update payload expands the permissions review beyond the enumerated fields.

## 6. RLS and authorization audit

- **Legacy room recursion.** The private `rooms` SELECT policy reads `room_members`, and the membership SELECT policy reads `rooms`. Ordinary invoker policy evaluation can recurse. The self-insert policy checks actor identity alone. Room policy setup also lacks a safe reapplication strategy. Replace the cycle with a narrowly scoped helper or other verified nonrecursive policy design after catalog review.
- **Public profile projection.** Local SQL explicitly grants anon SELECT and uses `USING (true)` on `profiles`. A later-added email field can become visible under broad table grants. Split public fields from private settings and email. Migrate callers using `select('*')` or email lookup before restricting grants. For social summaries, expose accepted relationships or deliberate aggregates, with pending requests restricted to participants. Restrict actor-side updates so follow request acceptance cannot be self-granted.
- **Room and message roles.** Anonymous clients should receive no private room, roster, chat or storage metadata. Model room ownership independently of caller-editable membership role. Make senders immutable; use membership gates on read, insert and Realtime. Permit room-management writes only through owner/host operations with explicit authorization. A restrictive policy is an additional AND gate; it requires a matching permissive policy for allowed operations. Check existing role inheritance, column grants, legacy views and owner/BYPASSRLS paths.
- **Notes and DMs.** Rules need owner and authorized share reads, content-only editor updates, and owner-only share/link/deletion controls. Notes `is_shared` and `is_public` must not become capabilities the owner or editor can flip without the relevant authority. Bind DM identity on insert and restrict receipt changes to the recipient. Keep quoted message text out of broadly visible notifications.
- **Doubt, analytics and preferences.** Every child row must inherit a scoped parent authorization check. Protect private sessions and metrics separately from public summaries. Notification preferences and profile updates construct flexible payloads, so sensitive columns need column grants or scoped functions in addition to RLS. Keep credentials/identity fields outside public projections.
- **Privileged paths.** Phase 1 retains service-role room admission, quota, owner-code lookup, chunk insertion, notifications, dashboard fallback and Auth deletion. Prefer purpose-specific DB roles/RPCs over broad clients after ownership and callers are verified. No live RLS grant or privilege was verified.

## 7. Function and RPC audit

| Function | Evidence and migration condition |
|---|---|
| `handle_new_user`, `handle_new_user_profile` | Local trigger functions are SECURITY DEFINER with `search_path = public`. They target separate stores and derive profile data from Auth metadata. Verify trigger owners, search path, expected upsert behavior, EXECUTE exposure and schema-write grants before redesigning. Do not overwrite managed Auth triggers. |
| `admit_focusroom_member`, `reserve_focusroom_quota` | Phase 1 proposal functions are service-only with empty search path. Verify function owner privileges, alternate overload/grants, contracts and behavior. Quota counters need retention; admission needs shared locking with closure and capacity changes. |
| `focusroom_has_active_membership`, `focusroom_can_view_roster`, `focusroom_security.assign_room_code` | Unapplied helper and trigger definitions. Membership definer helpers bind `auth.uid()`, and browser callers must never be allowed to enumerate another actor’s memberships. Confirm that inherited privileges and function ownership support intended execution. |
| `match_document_chunks`, historical `get_accessible_document_ids` | Definitions absent. Verify signature, model/dimension and definer/ACL configuration. Direct callers must be unable to expand authorization by changing IDs. Inspect extension operator qualification for hardened search paths. |
| `record_daily_activity`, `check_and_unlock_achievements`, `calculate_match_score`, `get_global_active_session_count` | Definitions absent. Verify actor binding, idempotency, return shapes, aggregation privacy and minimum EXECUTE grants. A caller-supplied `target_user_id` is not proof of authorization. |

Review `pg_proc.prosecdef`, ownership, `proconfig`, effective privilege and default ACL. Verify any replacement definer with a locked search path and fully qualified identifiers. For invoker views and RPCs, verify RLS in the actual execution role and PostgreSQL version.

## 8. Storage and Realtime audit

Public avatar delivery is the only tracked bucket config. The upload policy does not enforce the first path segment, unlike the update/delete rules. Existing avatar and document objects should be classified by bucket policy and verified ownership without enumerating content in the schema export. The private documents bucket should enforce object owner/path on writes and document authorization on reads. A path containing a user ID is not proof of ownership, and previously generated public URLs cannot be assumed private.

The shipped publication adds legacy `messages` and `whiteboard_snapshots`. Current clients subscribe to `room_messages`, `room_members`, `notifications`, `match_messages` and `direct_messages`. Check exact table publication, filters, replica identities and event semantics for deletes. Postgres-change filters are not authorization. For sensitive delete/update metadata, verify what each listener actually receives, and prefer private broadcasts with minimal payloads where database changes cannot deliver the intended policy. Separately validate private Broadcast/Presence topic rules on managed Realtime tables.

## 9. Integrity and performance

| Priority | Dependency or query | Constraint/index candidate after catalog and plan review |
|---|---|---|
| P0 | Room admission, leave and max capacity | Authoritative room lock across all mutation paths; unique `(room_id,user_id)`, canonical unique code or token hash, intentional owner FK behavior. Existing leave count can be affected by RLS and concurrent joins. Verify status invariants and last-host behavior. |
| P0 | RAG document/chunk integrity | Document FK and intentional delete behavior; uniqueness by document/version/chunk; ready-status gating. Confirm vector metric/operator class before selecting HNSW/IVFFlat. Small access-filtered sets may favor exact search. Inspect recall with controlled fixtures and observe row counts before tuning. |
| P1 | Room chat history `room_id = … ORDER BY created_at DESC LIMIT …` | Composite `(room_id,created_at,id)`, matching a stable cursor and existing PK. Reuse any suitable existing index. Equal timestamps currently have no deterministic second key in pagination. |
| P1 | Room directory and memberships | Evaluate partial index for active public rooms ordered by creation and membership index `(user_id,joined_at)` for the personal list. Avoid duplicating a room-first membership PK. Check optional subject filter selectivity. |
| P1 | User sessions and aggregation | Index user/timestamp for history and consider partial open-session access where end time is null. Close only unclosed rows; award streak/activity once using a durable idempotency key. Separate planned and actual durations; check nonnegative durations and timestamp ordering. |
| P1 | Share/follow/DM/inbox | Unique note/recipient and directed follower keys; consider recipient/read/time notification index; test DM pair/time lookups, authorized participant filtering and deterministic receipt transitions. Deduplicate system-generated events with stable semantic keys if current event model supports them. |
| P2 | Planner, tasks, notes, analytics | Evaluate `(owner_id,start_time)` for calendar, owner/due/completion for tasks, owner/recent order for nondeleted notes, parent/time for doubt messages. Keep UTC instants for sessions/events, interpret calendar days with a named owner timezone and use date-typed deadlines where appropriate. Test DST and midnight bounds. |
| P2 | User/account deletion | Classify dependent rows as cascade, retain with anonymized actor, or explicit cleanup. Database cascades do not clean Storage objects. Preserve audit records per retention policy and verify cleanup with isolated accounts. |

Validate every candidate using existing constraints and representative staging plans. Keep aggregate outputs stable across DST and concurrent completion. Add cursor pagination before growth to unbounded messages, notifications, candidate lists and analytics views. Build concurrent indexes only in an approved migration step outside transactional runners.

## 10. Prepared migration files

The Phase 1 quota and room SQL files remain unchanged. Phase 2 adds a [migration sequence and design](../database/proposals/phase-2/README.md) and reserves [supabase/migrations](../supabase/migrations/README.md). These are draft boundaries covering eight required migrations. No stable baseline, corrective DDL, live verification query that reads user data, or apply-ready SQL was generated.

## 11. Phase 1 compatibility findings

The proposal preserves the app namespace and named parameters. SQL needs approval against actual types and grants. In particular, the current leave path deletes membership, counts visible rows and closes the room in separate calls. The close requests all returned columns. The proposed restriction on `room_code` can break that request. Design the leave transaction before the room grant cutover. The code redeemer only accepts 6–8 alphanumerics, while legacy SQL allows 4–8; obtain an approved aggregate check of canonical lengths and duplicates before retiring legacy code formats. Avoid auto-rotating any existing codes.

## 12. Execution order

1. Capture authoritative DDL/ACLs and migration history; record schema fingerprints for existing environments.
2. Build and verify the reproducible baseline on a fresh Supabase stack.
3. Reconcile existing environments via an explicitly approved baseline-history strategy. Create additive corrections, inspect aggregate preflights and rehearse forward and recovery paths.
4. Coordinate grants, RLS, membership transaction and client compatibility. Install and verify the quota RPC before opening paid operations. Preserve fail-closed application behavior.
5. Validate RAG/Storage/Realtime permissions and indexing compatibility. Add or validate constraints and evidence-driven indexes once staging behavior and data quality permit.
6. Run the full isolated fixture suite before requesting any hosted migration approval.

## 13. Backup and version control

There is no Git metadata. First make a timestamped restricted backup of the current workspace, including Phase 1 code and reports, omitting generated caches and dependency trees. Keep credentials outside source archives or in a separate encrypted secret backup. Verify the archive restores into a different directory. Then compare with the authoritative repository in a **separate checkout**. Establish a new private branch from the intended baseline and copy or reconcile reviewed changes without overwriting this working tree. Scan staged files for credentials and keep env files and private schema exports out of source control.

For database approvals use a provider recovery checkpoint and separately reviewed encrypted backup, including Storage and Auth dependencies if needed. Rehearse restoration to a new isolated environment. Do not replace production with an old snapshot or drop old structures as a rollback shortcut. Prefer application rollback to a compatible secure revision or a forward correction. A restore over live data can erase subsequent writes and requires approval.

## 14. Integration test plan and results

[Local database suite](../tests/integration/database/phase-2.test.mjs) covers twelve scenario groups when run against prepared synthetic fixtures (see [fixture and execution instructions](../tests/integration/database/README.md)). Coverage includes direct ACLs, capacity and quotas under concurrency, expiration, vectors, note shares, DMs, Storage, Postgres changes and session/analytics actor scope. Additional staging scenarios cover editor column restrictions, private Broadcast/Presence, private code expiry after the invite design is finalized and idempotent session closure after the closure interface exists. Test results are pending. The JS file passed a syntax check. No authorized isolated environment was provided. No code, application configuration or Phase 1 tests were changed.

## 15. Manual action required

Run the schema-only export from a machine that can resolve the database, review/redact it and supply the metadata files and migration version inventory. Confirm the intended public profile/social fields, any existing private invite semantics and the authorized isolated test environment. Keep credentials outside chat and the repository. The DB export must include existing Auth-related lifecycle triggers and Storage/Realtime managed policy metadata.

## 16. Remaining blockers

No authoritative catalog, migration history, live policy test, extended privilege inventory or representative staging schema. No permission to alter hosted data or policies. Compatibility of owner triggers, active room relations, vector versions, quota objects, existing invite codes and allowlisted column grants is unknown.

## 17. Updated production readiness assessment

**Production readiness remains blocked.** The original 34/100 predates Phase 1. Phase 1 provides 23 passed mocked checks, a passing build and lint, and substantive application controls. Phase 2 adds design and verification assets, with zero confirmed hosted DB objects or database integration passes. I did not issue a new numeric score from design artifacts alone. The decision changes after a current schema is reproduced in an isolated environment, access/privilege and concurrency tests pass there, and the secure rollout and recovery paths are rehearsed.
