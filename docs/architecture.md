# Frontend Architecture

The frontend is built with **Next.js 15 App Router**, **React 19**, **strict TypeScript**, and **Tailwind CSS v4** (`frontend/`).

## Folder Organization

```text
frontend/src/
├── app/                     # Next.js App Router pages & root layout
│   ├── layout.tsx           # Google Sans + JetBrains Mono + AppProviders + AppShell
│   ├── globals.css          # Semantic CSS custom properties (Light & Dark tokens)
│   ├── page.tsx             # Overview Dashboard
│   ├── chat/page.tsx        # Streaming AI Chat
│   ├── documents/page.tsx   # Document Management
│   ├── playground/          # Unified Explorer + 6 dedicated RAG Playgrounds
│   ├── evaluations/         # Evaluation Dashboard + Benchmark Comparisons
│   ├── health/page.tsx      # System Health Diagnostics
│   └── settings/page.tsx    # Live RAG Runtime Configuration
├── components/
│   ├── ui/                  # shadcn/ui-style Radix + Tailwind primitives
│   ├── layout/              # AppShell
│   ├── navigation/          # Collapsible Sidebar, Mobile Drawer, Live Topbar
│   ├── chat/                # CitationPanel
│   ├── playground/          # 9-stage PipelineTimeline
│   ├── charts/              # Recharts EvaluationCharts
│   ├── providers/           # ThemeProvider, QueryClientProvider, Sonner, TooltipProvider
│   └── shared/              # EmptyState, ErrorState, CopyButton, PageHeader, MarkdownRenderer (Shiki)
├── features/                # Focused domain workspace containers (dashboard, documents, chat, evaluation)
├── hooks/                   # TanStack Query hooks (use-documents, use-chat, use-retrieval, use-evaluations, use-health)
├── services/                # Typed backend service modules (*.service.ts)
├── stores/                  # Zustand persisted client UI store (ui-store.ts)
└── lib/
    ├── api/                 # Centralized Axios client, endpoints, and strict Pydantic-matched TS types
    └── utils/               # cn(), byte/latency/percent/strategy formatters
```

## Architectural Principles
- **No authentication:** Opens directly to `/` (Overview Dashboard).
- **Thin App Router pages:** Route files delegate feature workflows to modular components under `src/features/` and `src/components/`.
- **Strict API honesty:** No mock data replaces backend APIs; unavailable metrics render honest empty states (`—` or instructional empty state).
