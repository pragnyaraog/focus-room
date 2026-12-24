# AI FocusRoom

AI FocusRoom is a collaborative study workspace built with Next.js, Supabase, and Gemini. It combines live study rooms with personal learning tools and keeps room, document, and AI access behind server-side authorization and database policies.

## Features

- **Accounts and privacy:** Supabase Auth, email confirmation, MFA for sensitive actions, session recovery, and row-level security.
- **Study rooms:** public and private rooms, capacity-aware joining, friend invitations, persistent chat, shared whiteboard, focus timer, and live presence.
- **AI learning:** private document ingestion and retrieval, cited grounded answers, tutoring, quizzes, flashcards with spaced repetition, saved study notes, room summaries, and personalized revision plans.
- **Personal workspace:** dashboard, notes, planner, progress views, dynamic user-created subjects, and friend discovery.
- **Safety controls:** bounded Gemini calls, per-user quotas, source authorization checks, and validation before generated material is saved or shown.

## Architecture

```mermaid
flowchart LR
  Browser[Next.js browser UI] -->|authenticated session| App[Next.js server actions and routes]
  App --> Auth[Supabase Auth]
  App --> DB[(Supabase Postgres + RLS)]
  App --> Storage[Private Supabase Storage]
  DB --> Realtime[Supabase Realtime]
  App --> AI[Gemini client + LangGraph]
  AI -->|bounded generation and embeddings| Gemini[Google Gemini]
  DB -->|authorized retrieval, quotas, provenance| App
```

The `app/` tree contains routes, server actions, and API handlers. `components/` contains the UI, while `lib/`, `services/`, and `repositories/` hold security, AI, and data-access logic. Database changes are forward SQL migrations under `supabase/migrations/`; the `fresh/` and `managed/` directories have separate setup and execution requirements documented in [the migration guide](supabase/migrations/README.md). Keep provider secrets and service-role credentials on the server.

More detail: [architecture](docs/architecture.md), [AI system](docs/ai-system.md), [API reference](docs/api-reference.md), [design system](docs/design-system.md), and [deployment checklist](docs/deployment.md).

## Setup

### Requirements

- Node.js 24 and npm.
- A Supabase project with the approved migrations applied. For local database and browser integration tests, use Docker Desktop, the Supabase CLI, and an isolated local staging project. Follow [the database setup guide](tests/integration/database/README.md); do not point fixture tests at hosted or personal data.
- A Gemini API key only when intentionally using live AI features. Offline unit tests and mocked browser verification do not need one.

Install dependencies and create a private local environment file:

```bash
npm ci
cp -n .env.example .env.local
```

Set the values in `.env.local` for the intended Supabase project. For local development, get the loopback URL and local keys from `supabase status` for the isolated staging project. Do not paste CLI output into source files, issue trackers, or shell transcripts. `NEXT_PUBLIC_SUPABASE_ANON_KEY` is the browser-safe publishable key; `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `FOCUSROOM_AUTH_SECRET`, and `FOCUSROOM_TURN_SECRET` are server-only. Generate `FOCUSROOM_AUTH_SECRET` with `openssl rand -hex 32`.

Supabase Auth email delivery and SMTP credentials are configured in the Supabase project, not in the Next.js environment file. Configure production email templates, redirect URLs, Storage policies, MFA, quotas, and RLS separately before release.

Start the app after migrations and environment values are ready:

```bash
npm run dev
```

Open `http://localhost:3000`. Never use `supabase db reset` against a staging database. The repository’s consolidated local release-candidate checks are documented in [the Phase 5H runbook](docs/phase5h/runbook.md); it checks an existing named local stack and intentionally stops when its identity or Docker access cannot be verified.

### Common checks

```bash
npm test
npm run lint
npm run build
```

Database, authentication, collaboration, and mocked browser suites require the isolated local setup described by the integration suite documentation and `verify.sh` files. The real Gemini evaluation and cross-network WebRTC testing remain separate release gates; do not run paid provider evaluation without authorization.

## Configuration reference

See [.env.example](.env.example) for the sanitized variable list. `DATABASE_URL` is for explicitly invoked local inspection tooling; the web application uses the Supabase URL and keys. TURN is optional for local media, but production cross-network rooms need approved TURN infrastructure and verification.

## Security and contribution notes

- Never commit `.env`, `.env.local`, credentials, local database exports, private logs, or provider keys.
- Keep service-role keys and provider credentials server-side; do not add a `NEXT_PUBLIC_` prefix to secrets.
- Preserve RLS, MFA, authorization checks, quota enforcement, and migration history. Use a new forward migration for approved schema changes.
- Add tests for changes and run the common checks above. Use mocked providers for routine tests.
