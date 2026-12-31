# Component Architecture & State Management

## UI Primitives (`src/components/ui/`)
Built on accessible **Radix UI** primitives (`@radix-ui/react-dialog`, `react-switch`, `react-tabs`, `react-tooltip`, `react-slot`) styled with `class-variance-authority` and `tailwind-merge`:
- `Button` (`default`, `secondary`, `outline`, `ghost`, `soft`, `destructive`)
- `Card` (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`)
- `Badge` (`default`, `secondary`, `amber`, `destructive`, `outline`)
- `Input`, `Textarea`, `Switch`, `Tabs`, `Dialog`, `Tooltip`, `Skeleton`

## Server State: TanStack Query (`src/hooks/`)
All backend resources are cached and synchronized via TanStack Query:
- `useHealth()` & `useReadiness()` — polls `/api/v1/health` and `/api/v1/health/ready` every 30s to power live Topbar badges and System Health diagnostics.
- `useDocuments()` — automatically polls every 3s **only** while any document is in `pending` or `processing` state, stopping once all documents settle to `completed` or `failed`.
- `useUploadDocument()`, `useDeleteDocument()`, `useReprocessDocument()` — invalidate `documentKeys.all` and emit Sonner toasts.
- `useConversations()`, `useConversationMessages()`, `useSendChat()` — manage multi-turn chat persistence.
- `useRagConfig()`, `useUpdateRagConfig()` — live sync with `GET/PATCH /api/v1/rag/config`.
- `useEvaluations()`, `useEvaluationDetail()`, `useCreateEvaluation()`, `useRunEvaluation()` — manage benchmark suites and runs.

## Client UI State: Zustand (`src/stores/ui-store.ts`)
`useUIStore` manages lightweight UI-only state:
- `sidebarCollapsed` (persisted in `localStorage`)
- `mobileNavOpen` (ephemeral mobile drawer state)
- `activeConversationId` (currently viewed AI Chat thread)
