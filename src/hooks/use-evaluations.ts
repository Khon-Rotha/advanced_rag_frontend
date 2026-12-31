import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ApiClientError } from "@/lib/api/client";
import type { EvaluationCreateRequest, EvaluationRunRequest } from "@/lib/api/types";
import { evaluationService } from "@/services/evaluation.service";

export const evaluationKeys = {
  all: ["evaluations"] as const,
  list: (limit: number, offset: number) => ["evaluations", "list", { limit, offset }] as const,
  detail: (id: string) => ["evaluations", "detail", id] as const,
};

export function useEvaluations(limit = 50, offset = 0) {
  return useQuery({
    queryKey: evaluationKeys.list(limit, offset),
    queryFn: () => evaluationService.list(limit, offset),
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      return items.some((ev) => ev.status === "running") ? 2_500 : false;
    },
  });
}

export function useEvaluationDetail(evaluationId: string | null) {
  return useQuery({
    queryKey: evaluationKeys.detail(evaluationId ?? ""),
    queryFn: () => evaluationService.getById(evaluationId!),
    enabled: Boolean(evaluationId),
    refetchInterval: (query) => {
      return query.state.data?.status === "running" ? 2_500 : false;
    },
  });
}

export function useCreateEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: EvaluationCreateRequest) => evaluationService.create(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: evaluationKeys.all });
      toast.success("Evaluation dataset created", { description: created.name });
    },
    onError: (err: ApiClientError) => {
      toast.error("Failed to create evaluation", { description: err.message });
    },
  });
}

export function useRunEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      evaluationId,
      payload,
    }: {
      evaluationId: string;
      payload?: EvaluationRunRequest;
    }) => evaluationService.run(evaluationId, payload, { background: true }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: evaluationKeys.all });
      queryClient.setQueryData(evaluationKeys.detail(result.id), result);
      if (result.status === "running") {
        toast.info("Evaluation started", {
          description: "Running in the background — progress and results update automatically.",
        });
      } else {
        toast.success("Evaluation completed", {
          description: `Evaluated ${result.results.length} strategy-question runs.`,
        });
      }
    },
    onError: (err: ApiClientError) => {
      toast.error("Evaluation run failed", { description: err.message });
    },
  });
}
