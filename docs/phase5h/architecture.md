# Final Phase 5 architecture and completion matrix

The Next.js workspaces use server actions and the room streaming route. Authenticated Supabase clients enforce identity, recovery restrictions and database policy. Private tables and narrow RPCs separate user reads from privileged claims, budget reservations and publication. The server constructs the actor and document scope. The model has no database credentials or authority to select a user.

```mermaid
flowchart TD
  UI[Room, dashboard, notes and study tools] --> A[Server actions and room route]
  A --> U[Authenticated Supabase client]
  U --> R[Assurance, membership, RLS and source RPCs]
  A --> C[Server-only claims and quota reservations]
  R --> W[Storage version and bounded document worker]
  W --> E[Validated chunks]
  E --> G[Server-only Gemini client]
  G --> V[768-dimensional pgvector records]
  R --> T[LangGraph tutoring and session planning]
  V --> T
  T --> G
  R --> B[Selected evidence for assessments and notes]
  B --> G
  G --> P[Output validation and provenance checks]
  P --> S[Transactional publication and user-scoped reads]
  S --> D[Recorded performance and deterministic daily plan]
  D --> UI
```

The diagram shows dependencies. Provider work requires a successful reservation. Uploads take a processing lease and parser admission before extraction, then reserve per chunk. Indexing and query embeddings share gemini-embedding-2. Search uses the existing PostgreSQL vector extension, authorized scope, cosine similarity and bounded evidence packing. A selected-document miss abstains. General chat may use explicitly labeled general knowledge.

The graph validates the request, classifies the task, checks scope, resolves eligible follow-up history, reserves usage, retrieves, generates and verifies. Evidence IDs are local to a turn. Publication maps excerpts to source fingerprints. Reading a persisted citation requires a fresh check against the answer revision and current source. Regeneration does not authorize arbitrary client history.

Quiz, deck and generated-note workflows validate selected indexed sources and recheck after a claim. Publication checks the current identity and source snapshot. Answer keys and scoring stay in database functions. Flashcard events apply scheduling and revision checks on the server. Session summaries use a bounded window, persisted chat, available board state and measured activity. Media is outside this pathway. Revision consumes recorded facts and completion keys without a provider request.

## Feature completion

All listed features have application code. The last column describes missing evidence for this combined release.

| Feature | Implementation and offline evidence | Pending verification |
| --- | --- | --- |
| Ingestion | documents action, extraction worker, manifest and lease. PDF, malformed input, vectors, cancellation and retry cases | Storage ownership/version, lease contention, atomic publication and recovery |
| Semantic retrieval | retrieval module and scoped RPC. Six deterministic queries, selected-ID and malformed-result tests | pgvector rankings, cross-user and room access under RLS, real embeddings |
| Grounded answers | grounded-answer validator, answer writer and citation reader. Excerpt, markup and fabricated reference tests | Persistent reopen, replacement, revoked source and semantic relevance |
| LangGraph tutoring | doubt-solver graph, intent planner and preference persistence. Mocked route and operation checks | Multi-user thread persistence and human explanation review |
| Quiz | evidence selection, schema checks and server attempt RPC. Mock answer keys checked against fixtures | Live scoring, key secrecy, concurrent submissions and real question quality |
| Flashcards | deck validation and database review scheduler. Mock pairs and translated schedule fixtures | Native timing arithmetic, event replay, due queue and learning quality |
| AI study notes | concise, detailed and exam-focused formats. Multi-document excerpt checks and export tests | Persistent edits, sharing boundaries, revoked sources and browser export |
| Session summaries | selection graph and deterministic rendering. Forged references, offsets, empty chat and abort checks | Live room access, changing snapshots, saved duration, chat and board |
| Personalized revision | daily revision RPC and deterministic planner. Cold start, ranking and weakness thresholds | Cross-user completion isolation, date rollover, reload and usefulness |
| Room AI and note summaries | bounded streaming and note share rechecks. Cancellation, duplicate and revocation tests | Real transport interruption, concurrent instances and browser state |

See the [security review](../phase5g-security.md) and [budget table](../phase5g-cost-controls.md) for specific runtime limits.
