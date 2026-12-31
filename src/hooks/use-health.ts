import { useQuery } from "@tanstack/react-query";
import { healthService } from "@/services/health.service";

export const healthKeys = {
  all: ["health"] as const,
  liveness: ["health", "liveness"] as const,
  readiness: ["health", "readiness"] as const,
};

export function useHealth() {
  return useQuery({
    queryKey: healthKeys.liveness,
    queryFn: () => healthService.getHealth(),
    refetchInterval: 30_000,
    retry: 1,
  });
}

export function useReadiness() {
  return useQuery({
    queryKey: healthKeys.readiness,
    queryFn: () => healthService.getReadiness(),
    refetchInterval: 30_000,
    retry: 1,
  });
}
