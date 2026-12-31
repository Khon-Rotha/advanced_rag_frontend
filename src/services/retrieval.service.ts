import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  RAGConfigPatchRequest,
  RAGRuntimeConfig,
  RetrievalCompareRequest,
  RetrievalCompareResponse,
  RetrievalSearchRequest,
  RetrievalSearchResponse,
} from "@/lib/api/types";

export const retrievalService = {
  async search(
    request: RetrievalSearchRequest,
    signal?: AbortSignal
  ): Promise<RetrievalSearchResponse> {
    const { data } = await apiClient.post<RetrievalSearchResponse>(
      API_ENDPOINTS.retrievalSearch,
      request,
      { signal }
    );
    return data;
  },

  async compare(
    request: RetrievalCompareRequest,
    signal?: AbortSignal
  ): Promise<RetrievalCompareResponse> {
    const { data } = await apiClient.post<RetrievalCompareResponse>(
      API_ENDPOINTS.retrievalCompare,
      request,
      { signal }
    );
    return data;
  },

  async getConfig(): Promise<RAGRuntimeConfig> {
    const { data } = await apiClient.get<RAGRuntimeConfig>(API_ENDPOINTS.ragConfig);
    return data;
  },

  async updateConfig(patch: RAGConfigPatchRequest): Promise<RAGRuntimeConfig> {
    const { data } = await apiClient.patch<RAGRuntimeConfig>(API_ENDPOINTS.ragConfig, patch);
    return data;
  },
};
