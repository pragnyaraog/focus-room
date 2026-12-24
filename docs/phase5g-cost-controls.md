# Phase 5G cost controls

The existing policy uses UTC daily provider-operation units. A count and a generation reserve two units. Each embedding costs one unit in the ledger. Units are conservative admission limits. They do not predict the invoice or account for pricing differences between requests.

| Feature | Requests per actor per minute | Daily actor units | Reservation | Maximum input / output tokens per generation | Operation deadline |
| --- | ---: | ---: | --- | --- | --- |
| Room AI | 6 | 80 | 2 | 4,096 / 768 | 22 s |
| Note summary | 3 | 48 | 2 per part and merge, up to 8 | 6,500 / 650 per part or 1,100 for merge | 25 s |
| Doubt Solver | 6 | 90 | 2 without documents, 3 when retrieval is eligible | 12,000 / 2,300 | 45 s |
| Document indexing | 2 | 60 | 1–20 valid chunks | 1,200 characters per chunk | 60 s |
| Quiz | 2 | 12 | 2 | 12,000 / 8,192 | 45 s |
| Flashcards | 2 | 10 | 2 | 12,000 / 8,192 | 45 s |
| Study notes | 2 | 10 | 2 | 12,000 / 8,192 | 45 s |
| Session summary | 2 | 10 | 2 with chat, 0 without | 10,000 / 4,096 | 45 s |
| Revision plan | — | — | 0 | deterministic | — |

## Changes and operating limits

- Previously a one-chunk upload reserved all 20 embedding units. It now reserves one. A rejected file consumes no embedding units. A separate atomic parser counter allows two attempts per minute and 60 per UTC day per actor under the current policy. This counter also applies when provider budgets are closed. Two workers per process, 96 MiB old and 16 MiB young V8 heap limits, 10 seconds extraction, 10 MiB upload, 100 PDF pages and 20,000 extracted characters bound the workload. Heap limits do not bound total native memory.
- An empty authorized collection skips the query embedding and saves one reservation unit. Clarification and deterministic paths avoid generation where supported. The full anticipated budget is reserved before provider calls. Failed, cancelled or partially used reservations are retained. A manual retry may consume a new reservation.
- Generation uses the existing gemini-flash-latest alias. This alias can change upstream. The token precheck includes instructions, data and serialized schema, with a 64,000-character guard. Counts are estimates of the formatted request. Token counting has a seven-second ceiling. Non-streaming generation has a 30-second ceiling subject to shorter parent deadlines. Embedding uses gemini-embedding-2 with exactly 768 dimensions for both indexing and retrieval, a 12-second ceiling and eight seconds per indexing chunk. Changing the embedding model requires coordinated reindexing and SQL changes.
- The reservation RPC enforces actor, operation-wide and shared application budgets atomically. Missing required global or shared caps block provider access. No production caps were chosen or changed. Set provider-side spend alerts and review actual token usage before authorizing live traffic. These tests use synthetic outputs and establish no dollar savings or live model quality.
- The isolated browser runner allows headroom for one indexing unit, 15 tutoring and grounding units, and two each for the four artifact generators, totaling 24 shared units. It snapshots and restores only policy caps, including nulls. It never resets the usage windows.

[Verification commands](phase5g-verification.md)
