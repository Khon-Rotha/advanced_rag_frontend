# API Integration & SSE Streaming

## Centralized Client (`src/lib/api/`)
- **Base URL:** Configured via `NEXT_PUBLIC_API_URL` (default `http://localhost:8000/api/v1`) in `src/lib/api/client.ts`.
- **Error Normalization:** `extractApiError()` parses FastAPI's `{ error: { code, message, details } }` envelope into typed `ApiClientError` instances across all Axios and Fetch requests.
- **Upload Progress:** `documentsService.upload()` forwards Axios `onUploadProgress` percentage updates to the upload progress bar in `DocumentsWorkspace`.

## OpenAPI Endpoint Coverage (`src/lib/api/endpoints.ts`)
All 20 FastAPI `/api/v1` endpoints are integrated through dedicated services:
- `healthService`: `/health`, `/health/ready`
- `documentsService`: `/documents`, `/documents/upload`, `/documents/{id}`, `/documents/{id}/reprocess`
- `chatService`: `/chat`, `/chat/stream`, `/conversations`, `/conversations/{id}`, `/conversations/{id}/messages`
- `retrievalService`: `/retrieval/search`, `/retrieval/compare`, `/rag/config`
- `evaluationService`: `/evaluations`, `/evaluations/{id}`, `/evaluations/{id}/run`

## Server-Sent Events (SSE) Streaming (`src/services/chat.service.ts`)
Because `EventSource` only supports `GET` requests, `chatService.stream()` uses native `fetch()` with `POST /api/v1/chat/stream`, an `AbortController` (enabling the **Stop** button), and incremental `ReadableStream` decoding parsed by `parseSseBlock()`:
1. `event: metadata` -> captures `conversation_id`, `rewritten_query`, `strategy_used`, `hops`.
2. `event: citations` -> immediately renders source chips before tokens complete.
3. `event: token` -> appends `delta` incrementally into the live `MarkdownRenderer`.
4. `event: done` -> commits final `message_id`, `trace`, and refreshes TanStack Query caches.
5. `event: error` -> surfaces backend stream errors via inline alert + Sonner toast.

## Transparent Backend Integration Notes
1. **HyDE Hypothetical Text:** By backend grounding design (`HyDERAGStrategy`), the hypothetical passage is embedded and immediately discarded so it never enters factual evidence. The HyDE Playground displays the real backend telemetry (`hypothetical_used`, `hypothetical_generation_ms`, `hypothetical_char_length`) alongside real retrieved chunks without fabricating hypothetical prose.
2. **Query Rewriting Playground:** Because `QueryRewriter` runs inside `POST /api/v1/chat` using persisted conversation history (no standalone `/query/rewrite` endpoint exists), the playground either reuses a selected conversation or sends a real 2-turn request (turn 1 context -> turn 2 follow-up) so the actual backend rewriter executes.
3. **Overview Latency & Query Metrics:** Calculated strictly from real completed evaluation runs returned by `/api/v1/evaluations`; displays `—` until evaluations have run rather than inventing numbers.
