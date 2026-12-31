/**
 * Centralized API endpoint paths matching backend/app/api/v1/*.py.
 */

export const API_ENDPOINTS = {
  health: "/health",
  healthReady: "/health/ready",

  documents: "/documents",
  documentUpload: "/documents/upload",
  documentById: (id: string) => `/documents/${id}`,
  documentReprocess: (id: string) => `/documents/${id}/reprocess`,

  chat: "/chat",
  chatStream: "/chat/stream",
  conversations: "/conversations",
  conversationById: (id: string) => `/conversations/${id}`,
  conversationMessages: (id: string) => `/conversations/${id}/messages`,

  retrievalSearch: "/retrieval/search",
  retrievalCompare: "/retrieval/compare",

  ragConfig: "/rag/config",

  evaluations: "/evaluations",
  evaluationById: (id: string) => `/evaluations/${id}`,
  evaluationRun: (id: string) => `/evaluations/${id}/run`,
} as const;
