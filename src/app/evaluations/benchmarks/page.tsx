"use client";

import * as React from "react";
import Link from "next/link";
import { GitBranch } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/primitives";
import { EvaluationCharts } from "@/components/charts/evaluation-charts";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/states";
import { useEvaluationDetail, useEvaluations } from "@/hooks/use-evaluations";

export default function BenchmarkComparisonsPage() {
  const evalsQuery = useEvaluations(50, 0);
  const completed = React.useMemo(
    () => (evalsQuery.data?.items ?? []).filter((e) => e.status === "completed"),
    [evalsQuery.data?.items]
  );

  const [selectedId, setSelectedId] = React.useState<string>("");

  React.useEffect(() => {
    if (!selectedId && completed.length > 0 && completed[0]) {
      setSelectedId(completed[0].id);
    }
  }, [completed, selectedId]);

  const detailQuery = useEvaluationDetail(selectedId || null);
  const byStrategy = detailQuery.data?.summary_metrics?.by_strategy ?? {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Benchmark Comparisons"
        description="Visual side-by-side comparison of Basic, Hybrid, Hybrid + Reranking, HyDE, and Multi-hop retrieval strategies."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/evaluations">Manage Evaluations</Link>
          </Button>
        }
      />

      {evalsQuery.isError ? (
        <ErrorState
          title="Failed to load benchmarks"
          message={evalsQuery.error.message}
          onRetry={() => evalsQuery.refetch()}
        />
      ) : evalsQuery.isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : completed.length === 0 ? (
        <EmptyState
          icon={GitBranch}
          title="No completed benchmark runs yet"
          description="Create and run an evaluation suite in the Evaluation Dashboard to populate strategy comparison charts."
          action={
            <Button asChild size="sm">
              <Link href="/evaluations">Go to Evaluation Dashboard</Link>
            </Button>
          }
        />
      ) : (
        <>
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Selected Benchmark Run</CardTitle>
                <CardDescription>
                  Switch between completed evaluation suites to compare measured strategy metrics
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="h-9 rounded-lg border border-[var(--input)] bg-[var(--card)] px-3 text-sm"
                >
                  {completed.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name} ({ev.dataset.length} Qs)
                    </option>
                  ))}
                </select>
                <Badge variant="amber">Automated Metrics</Badge>
              </div>
            </CardHeader>
            <CardContent className="text-xs text-[var(--muted-foreground)]">
              Dataset size: {detailQuery.data?.dataset.length ?? 0} questions · Top-K:{" "}
              {detailQuery.data?.summary_metrics?.top_k ?? 5} · Strategies compared:{" "}
              {detailQuery.data?.strategies.join(", ") ?? "—"}
            </CardContent>
          </Card>

          {detailQuery.isLoading ? (
            <Skeleton className="h-80 w-full" />
          ) : (
            <EvaluationCharts byStrategy={byStrategy} />
          )}
        </>
      )}
    </div>
  );
}
