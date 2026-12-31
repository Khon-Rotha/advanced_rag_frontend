import { apiClient, extractApiError } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { HealthResponse, ReadinessResponse } from "@/lib/api/types";

export const healthService = {
  async getHealth(): Promise<HealthResponse> {
    const { data } = await apiClient.get<HealthResponse>(API_ENDPOINTS.health, {
      timeout: 5_000,
    });
    return data;
  },

  async getReadiness(): Promise<ReadinessResponse> {
    try {
      const response = await apiClient.get<ReadinessResponse>(API_ENDPOINTS.healthReady, {
        timeout: 10_000,
        validateStatus: (status) => status === 200 || status === 503,
      });
      return response.data;
    } catch (error) {
      throw extractApiError(error);
    }
  },
};
