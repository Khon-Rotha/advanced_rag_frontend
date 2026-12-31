"use client";

import * as React from "react";
import { CheckCircle2, CircleDashed, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ChatResponse } from "@/lib/api/types";
import { formatMs, formatStrategyLabel } from "@/lib/utils/format";

interface StageItem {
  step: number;
  title: string;
  active: boolean;
  summary: string;
  detail?: string;
  latency?: string;
}

export function PipelineTimeline({ response }: { response: ChatResponse }) {
  const trace = response.trace ?? {};
  const lat = trace.latencies_ms ?? {};
  const stratMeta = (trace.strategy_metadata ?? {}) as Record<string, unknown>;
  const subQuestions = Array.isArray(stratMeta.sub_questions)
    ? (stratMeta.sub_questions as string[])
    : [];

  const stages: StageItem[] = [
    {
      step: 1,
      title: "Original Question",
      active: true,
      summary: response.question,
    },
    {
      step: 2,
      title: "Query Understanding",
      active: Boolean(trace.query_rewrite?.performed || (trace.expanded_terms?.length ?? 0) > 0),
      summary:
        trace.expanded_terms && trace.expanded_terms.length > 0
          ? `Expanded terms: ${trace.expanded_terms.join(", ")}`
          : `Rewrite check: ${trace.query_rewrite?.reason ?? "no history / skipped"}`,
    },
    {
      step: 3,
      title: "Query Rewriting / Decomposition",
      active: Boolean(response.rewritten_query || subQuestions.length > 1),
      summary: response.rewritten_query
        ? `Rewritten: "${response.rewritten_query}"`
        : subQuestions.length > 1
          ? `Decomposed into ${subQuestions.length} sub-questions`
          : "Executed directly without rewriting or splitting",
      detail: subQuestions.length > 1 ? subQuestions.join(" | ") : undefined,
    },
    {
      step: 4,
      title: "Query Routing",
      active: true,
      summary: `Selected: ${formatStrategyLabel(trace.selected_strategy || response.strategy_used)}`,
      detail: trace.routing_reason ? `Policy reason: ${trace.routing_reason}` : undefined,
    },
    {
      step: 5,
      title: "Retrieval",
      active: (trace.retrieved_chunk_ids?.length ?? 0) > 0,
      summary: `${trace.retrieved_chunk_ids?.length ?? 0} chunk(s) selected across ${trace.hops ?? 1} hop(s)`,
      detail:
        lat.embedding_ms !== undefined
          ? `Embedding: ${formatMs(lat.embedding_ms)} · Retrieval: ${formatMs(lat.retrieval_ms)}`
          : undefined,
      latency: formatMs((lat.embedding_ms ?? 0) + (lat.retrieval_ms ?? 0)),
    },
    {
      step: 6,
      title: "Reranking",
      active: Boolean(trace.reranking_applied),
      summary: trace.reranking_applied
        ? "Cross-Encoder reranking applied"
        : `Skipped (${trace.reranking_note ?? "disabled"})`,
      latency: lat.rerank_ms ? formatMs(lat.rerank_ms) : undefined,
    },
    {
      step: 7,
      title: "Context Assembly",
      active: (trace.context_tokens ?? 0) > 0,
      summary: `${trace.context_tokens ?? 0} est. tokens · ${response.citations.length} source(s)`,
      detail:
        trace.truncated_chunks && trace.truncated_chunks > 0
          ? `${trace.truncated_chunks} lower-priority chunk(s) omitted by token budget`
          : undefined,
    },
    {
      step: 8,
      title: "LLM Generation",
      active: !response.insufficient_context,
      summary: response.insufficient_context
        ? "Short-circuited (insufficient retrieved evidence)"
        : `Model: ${trace.model ?? "configured Ollama model"}`,
      detail:
        trace.token_usage?.total_tokens !== undefined && trace.token_usage?.total_tokens !== null
          ? `Tokens: ${trace.token_usage.prompt_tokens ?? "—"} prompt + ${trace.token_usage.completion_tokens ?? "—"} completion`
          : undefined,
      latency: lat.generation_ms !== undefined ? formatMs(lat.generation_ms) : undefined,
    },
    {
      step: 9,
      title: "Final Grounded Answer",
      active: true,
      summary: response.insufficient_context
        ? "Returned insufficient-context notice"
        : `${response.answer.length} chars · ${response.citations.length} citation(s)`,
      latency: lat.total_ms !== undefined ? formatMs(lat.total_ms) : undefined,
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle>9-Stage Pipeline Execution Trace</CardTitle>
        {lat.total_ms !== undefined ? (
          <Badge variant="default" className="font-mono">
            <Clock className="h-3 w-3" />
            Total {formatMs(lat.total_ms)}
          </Badge>
        ) : null}
      </CardHeader>
      <CardContent>
        <ol className="relative space-y-4 border-l border-[var(--border)] pl-5">
          {stages.map((stage) => (
            <li key={stage.step} className="relative">
              <span className="absolute -left-[27px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--card)]">
                {stage.active ? (
                  <CheckCircle2 className="h-4 w-4 text-[var(--brand-primary)]" />
                ) : (
                  <CircleDashed className="h-4 w-4 text-[var(--subtle-foreground)]" />
                )}
              </span>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[var(--slate-primary)]">
                  {stage.step}. {stage.title}
                </div>
                {stage.latency ? (
                  <span className="font-mono text-xs text-[var(--muted-foreground)]">
                    {stage.latency}
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs text-[var(--foreground)]">{stage.summary}</p>
              {stage.detail ? (
                <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{stage.detail}</p>
              ) : null}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
