import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ApiClientError } from "@/lib/api/client";
import type {
  RAGConfigPatchRequest,
  RetrievalCompareRequest,
  RetrievalSearchRequest,
} from "@/lib/api/types";
import { retrievalService } from "@/services/retrieval.service";

export const retrievalKeys = {
  config: ["rag-config"] as const,
};

export function useRagConfig() {
  return useQuery({
    queryKey: retrievalKeys.config,
    queryFn: () => retrievalService.getConfig(),
  });
}

export function useUpdateRagConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: RAGConfigPatchRequest) => retrievalService.updateConfig(patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(retrievalKeys.config, updated);
      toast.success("Configuration saved", {
        description: "Runtime RAG settings updated on the backend.",
      });
    },
    onError: (err: ApiClientError) => {
      toast.error("Failed to update configuration", { description: err.message });
    },
  });
}

export function useRetrievalSearch() {
  return useMutation({
    mutationFn: ({
      request,
      signal,
    }: {
      request: RetrievalSearchRequest;
      signal?: AbortSignal;
    }) => retrievalService.search(request, signal),
    onError: (err: ApiClientError) => {
      toast.error("Retrieval search failed", { description: err.message });
    },
  });
}

export function useRetrievalCompare() {
  return useMutation({
    mutationFn: ({
      request,
      signal,
    }: {
      request: RetrievalCompareRequest;
      signal?: AbortSignal;
    }) => retrievalService.compare(request, signal),
    onError: (err: ApiClientError) => {
      toast.error("Retrieval comparison failed", { description: err.message });
    },
  });
}
