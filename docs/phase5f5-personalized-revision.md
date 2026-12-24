# Phase 5F.5 · Personalized revision

The dashboard's **Today’s revision** panel shows up to four tasks, a time budget, progress, due reviews and reasons for each recommendation. Open a resource to study, then check off the task on the dashboard. Checkmarks are self-reported and reversible. They do not affect grades, card scheduling, achievements or recorded study time.

## Evidence and rules

- Each quiz contributes only its latest completed attempt. The displayed score uses correct answers divided by all questions. A separate calculation groups answers by the actual source document of each question. A source appears under review areas when fewer than 70% of at least two attempted questions were correct. Skips can trigger a retake but never count as incorrect evidence for a topic. Source titles are used because a verified taxonomy of concepts is unavailable.
- Only reviewed cards whose due timestamp has arrived count as due. The latest recorded rating at each card's current revision supplies the Again and Hard counts. These are self-assessments. New cards and future reviews remain distinct. Due decks rank first. Lower scoring quizzes with wrong answers receive higher retake priority. A short review can share a day with a longer retake.
- A study note gets priority when its selected documents overlap a weak source or a deck rated difficult. Other choices include unattempted quizzes, new cards, authorized room summaries with chat, cited study notes and personal notes. Summary links recheck source fingerprints and membership before opening. The dashboard receives no raw transcripts, document passages, quiz answer keys or note bodies from the revision RPC.
- The budget starts at 25 minutes. With three or more completed sessions over the current and preceding six UTC days, the planner uses the median duration rounded to five minutes and bounded to 20–40 minutes. Only records from one minute through four hours whose stored duration matches the recorded timestamps qualify. The budget is a ceiling. With no resources, three five-minute starter tasks cover topic selection, gathering material and active recall.
- The RPC examines up to 30 quizzes by last attempt or creation, 30 decks with due decks first, 20 recent study notes, 20 personal notes with pinned notes first and 10 saved session summaries. Invalid or inaccessible sources are excluded. The plan is recalculated on refresh, return to the tab and UTC day rollover. Highlight counts reflect this bounded set.
- Completions are keyed by authenticated user, UTC date and resource or starter key. Each resource can be checked once per day. Previously checked accessible items are prioritized within the daily budget. A revoked resource disappears from the visible plan. The database rejects stale days and unavailable resource keys. Client roles cannot access the RLS-protected completion table directly. The only RPC grant is to authenticated users with the existing MFA gate inside the function.
- The daily plan uses deterministic calculations and short explanations built from recorded values. It makes zero Gemini requests and consumes no provider quota. Existing generation and quota policies remain unchanged.

## Local verification

Use the existing isolated stage with the Phase 5F.1–5F.4 schema installed, Docker running and port 3000 free. Preflight checks dependencies and stops on any missing object. If earlier phases are pending, follow their local migration procedures before this one. The migration stage applies only `supabase/migrations/20261219000100_daily_revision.sql`. After commit resume from postflight or the failed test stage.

```bash
cd "$(git rev-parse --show-toplevel)"
export PATH="$(brew --prefix node@24)/bin:$(brew --prefix libpq@17)/bin:$PATH"
export FOCUSROOM_STAGE_DIR="$HOME/focusroom-phase2-stage"
export SUPABASE_TELEMETRY_DISABLED=1
verify=tests/integration/revision/verify.sh
supabase start --workdir "$FOCUSROOM_STAGE_DIR" &&
bash "$verify" preflight &&
bash "$verify" migrate &&
bash "$verify" postflight &&
bash "$verify" database &&
bash "$verify" browser
```

The database stage runs quiz, flashcard, study note, session summary and revision suites with isolated users. The browser stage launches the isolated production-mode app and verifies the local mock challenge. It checks the starter plan, another user's isolation, persistence after reload, undo and a personal note link. It does not change quota caps or counters.

Application verification passed on Node 24 with 102 tests, clean lint and a successful production build. The database and browser tests and Bash runner passed syntax checks. The Docker socket denied access before SQL preflight in this sandbox. The new migration and live integration workflows remain unverified.
