"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, BarChart3, Loader2, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Skeleton,
  Switch,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/primitives";
import { EvaluationCharts } from "@/components/charts/evaluation-charts";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/states";
import { useDocuments } from "@/hooks/use-documents";
import {
  evaluationKeys,
  useCreateEvaluation,
  useEvaluationDetail,
  useEvaluations,
  useRunEvaluation,
} from "@/hooks/use-evaluations";
import type { EvaluationStrategyName } from "@/lib/api/types";
import {
  formatMs,
  formatPercent,
  formatRelativeDate,
  formatStrategyLabel,
} from "@/lib/utils/format";

const ALL_EVAL_STRATEGIES: EvaluationStrategyName[] = [
  "basic",
  "hybrid",
  "hybrid_rerank",
  "hyde",
  "multi_hop",
];

const createEvalSchema = z.object({
  name: z.string().min(2, "Provide an evaluation name"),
  description: z.string().optional(),
  strategies: z.array(z.string()).min(1, "Select at least one strategy"),
  dataset: z
    .array(
      z.object({
        question: z.string().min(3, "Question is required"),
        expected_answer: z.string().optional(),
        relevant_doc_id: z.string().optional(),
      })
    )
    .min(1, "Add at least one evaluation question"),
});

type CreateEvalFormValues = z.infer<typeof createEvalSchema>;

export function EvaluationDashboard() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = React.useState<string | null>(searchParams.get("id"));
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [useLlmJudge, setUseLlmJudge] = React.useState(false);
  const prevStatusRef = React.useRef<{ id: string; status: string } | null>(null);

  const evalsQuery = useEvaluations(50, 0);
  const detailQuery = useEvaluationDetail(selectedId);
  const docsQuery = useDocuments({ limit: 100, status: "completed" });
  const createMutation = useCreateEvaluation();
  const runMutation = useRunEvaluation();

  React.useEffect(() => {
    const items = evalsQuery.data?.items ?? [];
    if (!selectedId && items.length > 0 && items[0]) {
      setSelectedId(items[0].id);
    }
  }, [evalsQuery.data?.items, selectedId]);

  const form = useForm<CreateEvalFormValues>({
    resolver: zodResolver(createEvalSchema),
    defaultValues: {
      name: "RAG Strategy Comparison",
      description: "Compare Basic, Hybrid, Reranked, HyDE, and Multi-hop retrieval",
      strategies: ["basic", "hybrid", "hybrid_rerank", "hyde", "multi_hop"],
      dataset: [{ question: "", expected_answer: "", relevant_doc_id: "" }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "dataset",
  });

  const onSubmit = async (values: CreateEvalFormValues) => {
    try {
      const created = await createMutation.mutateAsync({
        name: values.name,
        description: values.description || null,
        strategies: values.strategies as EvaluationStrategyName[],
        dataset: values.dataset.map((item) => ({
          question: item.question,
          expected_answer: item.expected_answer || null,
          relevant_document_ids: item.relevant_doc_id ? [item.relevant_doc_id] : [],
        })),
      });
      setSelectedId(created.id);
      setDialogOpen(false);
      form.reset();
    } catch {
      // Handled by createMutation toast
    }
  };

  const selectedStrategies = form.watch("strategies");
  const toggleStrategy = (strat: string) => {
    const next = selectedStrategies.includes(strat)
      ? selectedStrategies.filter((s) => s !== strat)
      : [...selectedStrategies, strat];
    form.setValue("strategies", next, { shouldValidate: true });
  };

  const activeEval = detailQuery.data;
  const byStrategy = activeEval?.summary_metrics?.by_strategy ?? {};
  const progress = activeEval?.summary_metrics?.progress;
  const completedRuns = progress?.completed_runs ?? 0;
  const totalRuns =
    progress?.total_runs ??
    (activeEval ? activeEval.strategies.length * activeEval.dataset.length : 0);
  const progressPercent =
    totalRuns > 0 ? Math.min(100, Math.round((completedRuns / totalRuns) * 100)) : 0;
  const isRunning = runMutation.isPending || activeEval?.status === "running";

  React.useEffect(() => {
    if (!activeEval) {
      return;
    }
    const prev = prevStatusRef.current;
    if (
      prev &&
      prev.id === activeEval.id &&
      prev.status === "running" &&
      activeEval.status !== "running"
    ) {
      queryClient.invalidateQueries({ queryKey: evaluationKeys.all });
      if (activeEval.status === "completed") {
        toast.success("Evaluation completed", {
          description: `Evaluated ${activeEval.results.length} strategy-question runs.`,
        });
      } else if (activeEval.status === "failed") {
        toast.error("Evaluation failed", {
          description: activeEval.error_message || "Check backend logs for details.",
        });
      }
    }
    prevStatusRef.current = { id: activeEval.id, status: activeEval.status };
  }, [activeEval, queryClient]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evaluation Dashboard"
        description="Create benchmark datasets, execute multi-strategy evaluations, and inspect automated IR, grounding, and latency metrics."
        actions={
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                New Evaluation Suite
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create Evaluation Dataset</DialogTitle>
                <DialogDescription>
                  Define benchmark questions, optional reference answers, and relevant source
                  documents to compare strategies objectively.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Suite Name</label>
                    <Input {...form.register("name")} />
                    {form.formState.errors.name ? (
                      <p className="mt-1 text-xs text-[var(--destructive)]">
                        {form.formState.errors.name.message}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Description</label>
                    <Input {...form.register("description")} placeholder="Optional notes…" />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium">Strategies to Compare</label>
                  <div className="flex flex-wrap gap-2">
                    {ALL_EVAL_STRATEGIES.map((strat) => {
                      const checked = selectedStrategies.includes(strat);
                      return (
                        <button
                          key={strat}
                          type="button"
                          onClick={() => toggleStrategy(strat)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            checked
                              ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-hover)] dark:text-[var(--brand-primary)]"
                              : "border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)]"
                          }`}
                        >
                          {formatStrategyLabel(strat)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium">Benchmark Questions</label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        append({ question: "", expected_answer: "", relevant_doc_id: "" })
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Question
                    </Button>
                  </div>

                  {fields.map((field, index) => (
                    <div
                      key={field.id}
                      className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--slate-primary)]">
                          Question #{index + 1}
                        </span>
                        {fields.length > 1 ? (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-[var(--destructive)]"
                            onClick={() => remove(index)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                      <Textarea
                        {...form.register(`dataset.${index}.question`)}
                        rows={2}
                        placeholder="Enter benchmark question…"
                      />
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Input
                          {...form.register(`dataset.${index}.expected_answer`)}
                          placeholder="Expected answer (optional)"
                        />
                        <select
                          {...form.register(`dataset.${index}.relevant_doc_id`)}
                          className="h-9 rounded-lg border border-[var(--input)] bg-[var(--card)] px-2.5 text-xs"
                        >
                          <option value="">Relevant document (optional)</option>
                          {(docsQuery.data?.items ?? []).map((doc) => (
                            <option key={doc.id} value={doc.id}>
                              {doc.title || doc.filename}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Creating…" : "Create Suite"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {evalsQuery.isError ? (
        <ErrorState
          title="Failed to load evaluations"
          message={evalsQuery.error.message}
          onRetry={() => evalsQuery.refetch()}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Evaluation History List */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Evaluation Suites ({evalsQuery.data?.total ?? 0})</CardTitle>
            <CardDescription>Select a suite to run or inspect</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {evalsQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : (evalsQuery.data?.items ?? []).length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No evaluations yet"
                description="Click 'New Evaluation Suite' to create your first benchmark dataset."
              />
            ) : (
              (evalsQuery.data?.items ?? []).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedId(ev.id)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                    ev.id === selectedId
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]"
                      : "border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-[var(--slate-primary)]">
                      {ev.name}
                    </span>
                    <Badge
                      variant={
                        ev.status === "completed"
                          ? "default"
                          : ev.status === "failed"
                            ? "destructive"
                            : "amber"
                      }
                    >
                      {ev.status}
                    </Badge>
                  </div>
                  <div className="mt-1 text-xs text-[var(--muted-foreground)]">
                    {ev.dataset.length} Qs · {ev.strategies.length} strategies ·{" "}
                    {formatRelativeDate(ev.updated_at)}
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* Selected Evaluation Detail */}
        <div className="space-y-6 lg:col-span-8">
          {!selectedId ? (
            <EmptyState
              icon={BarChart3}
              title="Select or create an evaluation suite"
              description="Run benchmarks to compare Basic, Hybrid, Reranked, HyDE, and Multi-hop retrieval."
            />
          ) : detailQuery.isLoading ? (
            <Skeleton className="h-72 w-full" />
          ) : activeEval ? (
            <>
              <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle>{activeEval.name}</CardTitle>
                      <Badge variant={activeEval.status === "completed" ? "default" : "amber"}>
                        {activeEval.status}
                      </Badge>
                    </div>
                    <CardDescription>
                      {activeEval.description || `${activeEval.dataset.length} questions across ${activeEval.strategies.length} strategies`}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--slate-secondary)]">
                          <Switch checked={useLlmJudge} onCheckedChange={setUseLlmJudge} />
                          LLM Judge (slower)
                        </label>
                      </TooltipTrigger>
                      <TooltipContent>
                        Adds an extra Ollama judge call per strategy-question run. Disable for fast
                        lexical scoring.
                      </TooltipContent>
                    </Tooltip>
                    <Button
                      size="sm"
                      disabled={isRunning}
                      onClick={() =>
                        runMutation.mutate({
                          evaluationId: activeEval.id,
                          payload: { top_k: 5, use_llm_judge: useLlmJudge },
                        })
                      }
                    >
                      {isRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      {isRunning
                        ? totalRuns > 0
                          ? `Running (${completedRuns}/${totalRuns})…`
                          : "Running…"
                        : "Run Evaluation"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {activeEval.status === "running" ? (
                    <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Running evaluation in background
                          {progress?.current_strategy
                            ? ` — ${formatStrategyLabel(progress.current_strategy)}`
                            : ""}
                        </span>
                        <span className="font-mono text-amber-800 dark:text-amber-300">
                          {completedRuns}/{totalRuns} ({progressPercent}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-amber-500/20">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all duration-500"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[var(--muted-foreground)]">
                        Results appear automatically as each strategy-question pair finishes. Local
                        Ollama models may take several seconds per step.
                      </p>
                    </div>
                  ) : null}

                  {activeEval.status === "failed" && activeEval.error_message ? (
                    <div className="flex items-start gap-2 rounded-lg border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 p-3 text-xs text-[var(--destructive)]">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-semibold">Evaluation failed</p>
                        <p className="mt-0.5 opacity-90">{activeEval.error_message}</p>
                      </div>
                    </div>
                  ) : null}

                  {Object.keys(byStrategy).length === 0 ? (
                    activeEval.status === "running" ? null : (
                      <EmptyState
                        title="Not yet executed"
                        description="Click 'Run Evaluation' to compute Precision@K, Recall@K, MRR, NDCG@K, automated answer metrics, and latencies."
                      />
                    )
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Badge variant="amber">
                          Metric Source: {activeEval.summary_metrics.metric_source ?? "automated"}
                        </Badge>
                        <Badge variant="secondary">
                          Human Evaluation:{" "}
                          {activeEval.summary_metrics.human_evaluation_included
                            ? "Included"
                            : "Not yet performed"}
                        </Badge>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[680px] text-left text-xs">
                          <thead>
                            <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                              <th className="pb-2 font-medium">Strategy</th>
                              <th className="pb-2 font-medium">Precision@K</th>
                              <th className="pb-2 font-medium">Recall@K</th>
                              <th className="pb-2 font-medium">MRR</th>
                              <th className="pb-2 font-medium">NDCG</th>
                              <th className="pb-2 font-medium">Faithfulness</th>
                              <th className="pb-2 font-medium">Citations</th>
                              <th className="pb-2 text-right font-medium">Avg Latency</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border)]">
                            {Object.entries(byStrategy).map(([strat, stats]) => (
                              <tr key={strat} className="hover:bg-[var(--muted)]/35">
                                <td className="py-2.5 pr-3 font-semibold text-[var(--slate-primary)]">
                                  {formatStrategyLabel(strat)}
                                </td>
                                <td className="py-2.5 pr-3 font-mono">
                                  {formatPercent(stats.retrieval.precision_at_k)}
                                </td>
                                <td className="py-2.5 pr-3 font-mono">
                                  {formatPercent(stats.retrieval.recall_at_k)}
                                </td>
                                <td className="py-2.5 pr-3 font-mono">
                                  {formatPercent(stats.retrieval.mrr)}
                                </td>
                                <td className="py-2.5 pr-3 font-mono">
                                  {formatPercent(stats.retrieval.ndcg_at_k)}
                                </td>
                                <td className="py-2.5 pr-3 font-mono">
                                  {formatPercent(stats.answer.faithfulness)}
                                </td>
                                <td className="py-2.5 pr-3 font-mono">
                                  {formatPercent(stats.answer.citation_correctness)}
                                </td>
                                <td className="py-2.5 text-right font-mono">
                                  {formatMs(stats.latency_ms.avg_total_ms)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {Object.keys(byStrategy).length > 0 ? (
                <EvaluationCharts byStrategy={byStrategy} />
              ) : null}

              {/* Per-Question Results Table */}
              {activeEval.results.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Individual Test Results ({activeEval.results.length})</CardTitle>
                    <CardDescription>Per-question generated answers, scores, and errors</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {activeEval.results.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="default">{formatStrategyLabel(r.strategy)}</Badge>
                            <span className="font-semibold text-[var(--slate-primary)]">
                              {r.question}
                            </span>
                          </div>
                          <span className="font-mono text-[var(--muted-foreground)]">
                            {formatMs(r.latency_metrics?.total_ms)}
                          </span>
                        </div>
                        {r.error_message ? (
                          <p className="mt-2 text-[var(--destructive)]">Error: {r.error_message}</p>
                        ) : (
                          <>
                            <p className="mt-2 leading-relaxed text-[var(--foreground)]">
                              {r.generated_answer || "—"}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2 font-mono text-[11px] text-[var(--muted-foreground)]">
                              <span>
                                Recall@K: {formatPercent(r.retrieval_metrics?.recall_at_k)}
                              </span>
                              <span>
                                Faithfulness: {formatPercent(r.answer_metrics?.faithfulness)}
                              </span>
                              <span>
                                Citations: {formatPercent(r.answer_metrics?.citation_correctness)}
                              </span>
                              <span>Method: {r.answer_metrics?.scoring_method ?? "automated"}</span>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
