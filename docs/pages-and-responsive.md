# Pages, Routes & Responsive Design

## Route Map

| Route | Sidebar Section | Primary Backend Integration |
|---|---|---|
| `/` | Main -> Overview | `/documents`, `/conversations`, `/evaluations`, `/rag/config`, `/health/ready` |
| `/chat` | Main -> AI Chat | `POST /chat/stream`, `/conversations/*`, `/documents` |
| `/documents` | Main -> Documents | `/documents/upload`, `/documents`, `/documents/{id}`, `/reprocess` |
| `/playground` | RAG Playground -> Pipeline Explorer | `POST /chat` (renders 9-stage `PipelineTimeline`) |
| `/playground/query-rewriting` | RAG Playground -> Query Rewriting | `POST /chat` (2-turn or existing conversation), `/conversations` |
| `/playground/query-decomposition` | RAG Playground -> Query Decomposition | `POST /chat` (`strategy="multi_hop"`) |
| `/playground/hyde` | RAG Playground -> HyDE | `POST /chat` (`strategy="hyde"`) |
| `/playground/hybrid-search` | RAG Playground -> Hybrid Search | `POST /retrieval/compare` (`vector`, `keyword`, `hybrid`) |
| `/playground/multi-hop` | RAG Playground -> Multi-hop Retrieval | `POST /chat` (`strategy="multi_hop"`), `/rag/config` |
| `/playground/reranking` | RAG Playground -> Reranking | `POST /retrieval/compare` (`hybrid`, `hybrid_rerank`) |
| `/evaluations` | Evaluation -> Evaluation Dashboard | `/evaluations`, `/evaluations/{id}`, `/evaluations/{id}/run` |
| `/evaluations/benchmarks` | Evaluation -> Benchmark Comparisons | `/evaluations`, `/evaluations/{id}` + Recharts |
| `/health` | System -> System Health | `/health`, `/health/ready` |
| `/settings` | System -> Settings | `GET /rag/config`, `PATCH /rag/config` |

## Responsive Breakpoints
- **Desktop (`>= 1024px / lg`):** Persistent collapsible sidebar (`252px` expanded, `68px` icon-only with Radix tooltips), multi-column KPI/chart grids, split-pane AI Chat (3-col history + 9-col thread).
- **Tablet (`640px–1023px`):** Mobile slide-over navigation drawer triggered from Topbar, 2-column card grids, horizontally scrollable data tables (`overflow-x-auto`).
- **Mobile (`< 640px`):** Single-column layout, touch-friendly controls, responsive chat composer, compact Topbar hiding secondary status pills into `/health`.
