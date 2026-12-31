import axios, { AxiosError, type AxiosInstance } from "axios";
import type { ApiErrorEnvelope } from "@/lib/api/types";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code = "api_error",
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function extractApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ApiErrorEnvelope>;
    const status = axiosErr.response?.status ?? 0;
    const envelope = axiosErr.response?.data?.error;
    if (envelope) {
      return new ApiClientError(
        envelope.message || axiosErr.message,
        status,
        envelope.code || "api_error",
        envelope.details
      );
    }
    if (axiosErr.code === "ERR_CANCELED") {
      return new ApiClientError("Request was cancelled.", 0, "cancelled");
    }
    if (axiosErr.code === "ECONNABORTED" || axiosErr.message.toLowerCase().includes("timeout")) {
      return new ApiClientError(
        "Request timed out while waiting for the backend/Ollama model. Try a simpler strategy (e.g., Hybrid or Basic) or wait for the local model to warm up.",
        408,
        "timeout"
      );
    }
    if (status === 0) {
      return new ApiClientError(
        `Cannot reach backend API at ${API_BASE_URL}. Ensure FastAPI is running and CORS allows this origin.`,
        0,
        "network_error"
      );
    }
    return new ApiClientError(axiosErr.message || "Request failed", status, "http_error");
  }
  if (error instanceof Error) {
    return new ApiClientError(error.message, 0, "unknown_error");
  }
  return new ApiClientError("An unexpected error occurred.", 0, "unknown_error");
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 300_000,
  headers: {
    Accept: "application/json",
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(extractApiError(error))
);
