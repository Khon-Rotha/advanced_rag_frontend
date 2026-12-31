import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  EvaluationCreateRequest,
  EvaluationDetailResponse,
  EvaluationListResponse,
  EvaluationResponse,
  EvaluationRunRequest,
} from "@/lib/api/types";

export const evaluationService = {
  async list(limit = 50, offset = 0): Promise<EvaluationListResponse> {
    const { data } = await apiClient.get<EvaluationListResponse>(API_ENDPOINTS.evaluations, {
      params: { limit, offset },
    });
    return data;
  },

  async getById(evaluationId: string): Promise<EvaluationDetailResponse> {
    const { data } = await apiClient.get<EvaluationDetailResponse>(
      API_ENDPOINTS.evaluationById(evaluationId)
    );
    return data;
  },

  async create(payload: EvaluationCreateRequest): Promise<EvaluationResponse> {
    const { data } = await apiClient.post<EvaluationResponse>(API_ENDPOINTS.evaluations, payload);
    return data;
  },

  async run(
    evaluationId: string,
    payload: EvaluationRunRequest = { top_k: 5, use_llm_judge: false },
    options: { background?: boolean } = { background: true }
  ): Promise<EvaluationDetailResponse> {
    const { data } = await apiClient.post<EvaluationDetailResponse>(
      API_ENDPOINTS.evaluationRun(evaluationId),
      payload,
      {
        params: { background: options.background ?? true },
      }
    );
    return data;
  },
};
