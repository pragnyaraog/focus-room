# Phase 5F.4 · Collaborative session summaries

## Using summaries

Open **Session summaries** in the study room or on the dashboard. Pick one of your latest 30 eligible room sessions. **Generate and save** creates a private recap for that session. **View saved summary** reloads it without Gemini. **Update saved summary** replaces the previous selection. The room view filters to that room. The dashboard includes sessions across active rooms where your original membership still exists.

A recap uses the requesting member's server-recorded session window. Other members' personal session records, private doubts, notes, attendance and inferred learning outcomes are excluded. The model receives only numbered persistent text messages when the user requests generation. It never receives sender IDs, board strokes, audio or video. There is no transcription pipeline.

The two-step LangGraph flow asks Gemini for up to 12 short excerpts and verifies each against its message before publication. It rejects missing, unknown or duplicated references, extra fields, fabricated wording and invalid categories. The app groups the excerpts by topic, important concept, discussion and review. A condensed excerpt can be expanded to inspect its full message. Chat statements may themselves be inaccurate. The selection does not establish factual correctness.

Prefix a chat message with `Resolved:`, `Open:` or `Unresolved:` to mark its status explicitly. Other question marks indicate questions with unconfirmed resolution. The app suggests up to four revision activities linked to chat evidence. It does not assign tasks or mark them complete.

Completed sessions require a duration matching the database start and end timestamps. Live captures require a valid room connection and the latest session in that room. Elapsed time describes the recorded window only. The chat count covers included messages. Long windows show a partial coverage notice. Board data has no stroke timestamps or text layer. Live captures count non-hidden pen and eraser operations on the entire board and record its revision. A preview uses the existing canvas renderer only while the revision matches. A finished session without a prior snapshot cannot reconstruct a historical board. Updating a live recap after completion replaces that snapshot.

## Security and limits

The additive migration is `supabase/migrations/20261218000100_session_summaries.sql`. It depends on the existing authentication, room collaboration, session and quota migrations. The RLS-protected table has no direct app grants. Only authenticated callers may use the workspace RPC. Only the service role can publish. The private window function has no app grants. MFA, ownership, active room status and membership are checked at access and publication. The table stores a session reference, membership, cutoff, fingerprint, board counts and message references with Unicode character offsets. It stores no chat transcripts or drawing coordinates. Removing membership cascades to saved references. A changed evidence fingerprint blocks reopening. Already delivered text cannot be recalled.

Input is bounded to 40 recent complete messages of at most 2,000 characters each and 12,000 characters total. The Gemini wrapper allows 10,000 input tokens and 4,096 output tokens. The request deadline is 45 seconds with a 30-second provider deadline. Empty chat skips the model. Each nonempty generation reserves two units for one token count and one structured generation. The actor limit is two requests per minute and ten units per day. Both the shared application cap and operation cap apply. The operation cap starts unset and generation fails closed until configured.

## Local verification

Use the isolated local staging stack with Docker available and port 3000 free. Keep other quota users idle. The runner verifies the named database container and its port before SQL. If no browser tools directory is configured, the browser stage installs isolated Playwright and Chromium. It starts a local production build with a synthetic Gemini key and requires the mock challenge before testing.

```bash
cd "$(git rev-parse --show-toplevel)"
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq@17)/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export SUPABASE_TELEMETRY_DISABLED=1
verify=tests/integration/session-summaries/verify.sh
supabase start --workdir "$FOCUSROOM_STAGE_DIR" &&
bash "$verify" preflight &&
bash "$verify" migrate &&
bash "$verify" postflight &&
bash "$verify" database &&
bash "$verify" browser
```

The migrate step repeats preflight and applies only the new SQL file. After a successful commit, resume at postflight or the failing test checkpoint. The database stage also runs the existing collaboration integration suite. The browser stage restores both prior quota caps on exit, failure, HUP, INT or TERM without resetting consumption. Forced termination or loss of database access can interrupt cleanup.

The application suite passed 93 tests. Lint and the production build passed. Both integration modules, provider mock and shell runner passed syntax checks. A simulated quota preflight failure preserved exit code 42 and invoked restoration with the original NULL operation cap and numeric shared cap. The sandbox denied Docker socket access before SQL preflight. Migration, live database checks, Chromium workflow and actual cap restoration remain unverified. No paid Gemini evaluation was performed.
