/**
 * Strict TypeScript definitions mirroring FastAPI Pydantic v2 schemas in backend/app/schemas/*.py.
 */

export type RetrievalStrategyName =
  | "basic"
  | "vector"
  | "keyword"
  | "hybrid"
  | "hybrid_rerank"
  | "hyde"
  | "multi_hop"
  | "iterative"
  | "auto";

export type RetrievalSearchMode = "vector" | "keyword" | "hybrid" | "hybrid_rerank";

export type EvaluationStrategyName =
  | "basic"
  | "keyword"
  | "hybrid"
  | "hybrid_rerank"
  | "hyde"
  | "multi_hop"
  | "iterative";

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

// --- Health ---
export interface DependencyStatus {
  status: "ok" | "degraded" | "unavailable";
  detail: string;
}

export interface HealthResponse {
  status: "ok";
  app_name: string;
  environment: string;
}

export interface ReadinessResponse {
  status: "ready" | "degraded" | "not_ready";
  dependencies: {
    database?: DependencyStatus;
    redis?: DependencyStatus;
    ollama?: DependencyStatus;
    [key: string]: DependencyStatus | undefined;
  };
}

// --- Documents ---
export interface IngestionJobResponse {
  id: string;
  document_id: string;
  task_id: string | null;
  status: string;
  stage: string | null;
  total_chunks: number;
  processed_chunks: number;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentResponse {
  id: string;
  filename: string;
  file_type: string;
  mime_type: string | null;
  file_size: number;
  content_hash: string;
  status: "pending" | "processing" | "completed" | "failed" | string;
  error_message: string | null;
  title: string | null;
  author: string | null;
  page_count: number | null;
  chunk_count: number;
  metadata: Record<string, unknown>;
  latest_job: IngestionJobResponse | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentListResponse {
  items: DocumentResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface DocumentUploadResponse {
  document: DocumentResponse;
  job: IngestionJobResponse | null;
  duplicate_detected: boolean;
  message: string;
}

export interface DocumentDeleteResponse {
  document_id: string;
  deleted: boolean;
  message: string;
}

// --- Chat & Conversations ---
export interface CitationSchema {
  citation_number: number;
  chunk_id: string;
  document_id: string;
  document_filename: string;
  document_title: string | null;
  page_number: number | null;
  chunk_index: number;
  snippet: string;
  score: number;
  rerank_score: number | null;
}

export interface PipelineIntermediateStep {
  hop: number;
  query: string;
  retrieved_count: number;
  chunk_ids: string[];
  notes: string | null;
}

export interface PipelineTraceMetadata {
  trace_id?: string;
  original_question?: string;
  rewritten_query?: string | null;
  query_rewrite?: {
    performed?: boolean;
    reason?: string;
  };
  expanded_terms?: string[];
  selected_strategy?: string;
  routing_reason?: string;
  hops?: number;
  intermediate_steps?: PipelineIntermediateStep[];
  retrieved_chunk_ids?: string[];
  retrieval_scores?: Record<string, number>;
  reranking_applied?: boolean;
  reranking_note?: string | null;
  rerank_scores?: Record<string, number>;
  context_tokens?: number;
  truncated_chunks?: number;
  insufficient_evidence?: boolean;
  model?: string;
  latencies_ms?: {
    embedding_ms?: number;
    retrieval_ms?: number;
    rerank_ms?: number;
    pre_generation_total_ms?: number;
    generation_ms?: number;
    total_ms?: number;
  };
  token_usage?: {
    prompt_tokens?: number | null;
    completion_tokens?: number | null;
    total_tokens?: number | null;
  };
  strategy_metadata?: Record<string, unknown>;
  errors?: string[];
}

export interface ChatRequest {
  question: string;
  conversation_id?: string | null;
  strategy?: RetrievalStrategyName | null;
  document_ids?: string[] | null;
  file_types?: string[] | null;
  top_k?: number | null;
  enable_reranking?: boolean | null;
  temperature?: number | null;
}

export interface ChatResponse {
  conversation_id: string;
  message_id: string;
  question: string;
  rewritten_query: string | null;
  answer: string;
  strategy_used: string;
  insufficient_context: boolean;
  citations: CitationSchema[];
  trace: PipelineTraceMetadata;
}

export interface MessageResponse {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system" | string;
  content: string;
  rewritten_query: string | null;
  strategy_used: string | null;
  citations: CitationSchema[];
  trace_metadata: PipelineTraceMetadata;
  created_at: string;
}

export interface ConversationResponse {
  id: string;
  title: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ConversationDetailResponse extends ConversationResponse {
  message_count: number;
}

export interface ConversationListResponse {
  items: ConversationResponse[];
  total: number;
  limit: number;
  offset: number;
}

// --- Retrieval ---
export interface RetrievalChunkResponse {
  chunk_id: string;
  document_id: string;
  document_filename: string;
  document_title: string | null;
  chunk_index: number;
  content: string;
  contextual_prefix: string | null;
  page_number: number | null;
  metadata: Record<string, unknown>;
  score: number;
  vector_score: number | null;
  keyword_score: number | null;
  fusion_score: number | null;
  rerank_score: number | null;
  retrieval_method: string;
}

export interface RetrievalSearchRequest {
  query: string;
  method?: RetrievalSearchMode;
  top_k?: number;
  enable_reranking?: boolean;
  vector_weight?: number | null;
  keyword_weight?: number | null;
  rrf_k?: number | null;
  document_ids?: string[] | null;
  file_types?: string[] | null;
  page_number?: number | null;
}

export interface RetrievalSearchResponse {
  query: string;
  method: string;
  reranking_applied: boolean;
  reranking_note: string | null;
  total_results: number;
  embedding_latency_ms: number;
  retrieval_latency_ms: number;
  rerank_latency_ms: number;
  results: RetrievalChunkResponse[];
}

export interface RetrievalCompareRequest {
  query: string;
  methods?: RetrievalSearchMode[];
  top_k?: number;
  document_ids?: string[] | null;
  file_types?: string[] | null;
}

export interface MethodComparisonEntry {
  method: string;
  reranking_applied: boolean;
  reranking_note: string | null;
  total_results: number;
  embedding_latency_ms: number;
  retrieval_latency_ms: number;
  rerank_latency_ms: number;
  results: RetrievalChunkResponse[];
}

export interface RetrievalCompareResponse {
  query: string;
  comparisons: MethodComparisonEntry[];
  pairwise_overlap: Record<string, number>;
}

// --- RAG Runtime Configuration ---
export interface RAGRuntimeConfig {
  default_retrieval_strategy: RetrievalStrategyName;
  vector_top_k: number;
  keyword_top_k: number;
  hybrid_vector_weight: number;
  hybrid_keyword_weight: number;
  rrf_k: number;
  rerank_top_k: number;
  reranker_model: string;
  enable_query_rewriting: boolean;
  enable_query_expansion: boolean;
  enable_hyde: boolean;
  enable_multi_hop: boolean;
  enable_iterative_retrieval: boolean;
  enable_reranking: boolean;
  enable_contextual_retrieval: boolean;
  enable_auto_routing: boolean;
  max_retrieval_hops: number;
  max_iterative_steps: number;
  max_context_tokens: number;
  chunk_size: number;
  chunk_overlap: number;
  llm_temperature: number;
}

export type RAGConfigPatchRequest = Partial<RAGRuntimeConfig>;

// --- Evaluation ---
export interface EvaluationDatasetItem {
  question: string;
  expected_answer?: string | null;
  relevant_document_ids?: string[];
  relevant_chunk_ids?: string[];
}

export interface EvaluationCreateRequest {
  name: string;
  description?: string | null;
  dataset: EvaluationDatasetItem[];
  strategies?: EvaluationStrategyName[];
}

export interface EvaluationRunRequest {
  top_k?: number;
  use_llm_judge?: boolean;
}

export interface EvaluationStrategySummary {
  evaluated_questions: number;
  failed_questions: number;
  retrieval: {
    precision_at_k: number | null;
    recall_at_k: number | null;
    mrr: number | null;
    ndcg_at_k: number | null;
  };
  answer: {
    evaluation_type?: string;
    faithfulness: number | null;
    answer_relevance: number | null;
    context_relevance: number | null;
    citation_correctness: number | null;
  };
  latency_ms: {
    avg_total_ms: number | null;
    avg_retrieval_ms: number | null;
    avg_generation_ms: number | null;
    avg_embedding_ms: number | null;
  };
}

export interface EvaluationProgress {
  completed_runs: number;
  total_runs: number;
  current_strategy: string | null;
  current_question_index: number;
}

export interface EvaluationSummaryMetrics {
  metric_source?: string;
  human_evaluation_included?: boolean;
  dataset_size?: number;
  top_k?: number;
  progress?: EvaluationProgress;
  by_strategy?: Record<string, EvaluationStrategySummary>;
}

export interface EvaluationResultResponse {
  id: string;
  evaluation_id: string;
  strategy: string;
  question: string;
  expected_answer: string | null;
  generated_answer: string | null;
  retrieved_chunk_ids: string[];
  retrieved_document_ids: string[];
  relevant_document_ids: string[];
  citations: CitationSchema[];
  retrieval_metrics: {
    k?: number;
    granularity?: string;
    ground_truth_provided?: boolean;
    precision_at_k?: number | null;
    recall_at_k?: number | null;
    mrr?: number | null;
    ndcg_at_k?: number | null;
    evaluation_type?: string;
  };
  answer_metrics: {
    evaluation_type?: string;
    human_evaluation_completed?: boolean;
    scoring_method?: string;
    faithfulness?: number | null;
    answer_relevance?: number | null;
    context_relevance?: number | null;
    citation_correctness?: number | null;
  };
  latency_metrics: {
    total_ms?: number;
    retrieval_ms?: number;
    generation_ms?: number;
    embedding_ms?: number;
    rerank_ms?: number;
  };
  error_message: string | null;
  created_at: string;
}

export interface EvaluationResponse {
  id: string;
  name: string;
  description: string | null;
  dataset: EvaluationDatasetItem[];
  strategies: string[];
  status: "created" | "running" | "completed" | "failed" | string;
  summary_metrics: EvaluationSummaryMetrics;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface EvaluationDetailResponse extends EvaluationResponse {
  results: EvaluationResultResponse[];
}

export interface EvaluationListResponse {
  items: EvaluationResponse[];
  total: number;
  limit: number;
  offset: number;
}
