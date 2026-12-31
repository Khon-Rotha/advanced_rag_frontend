"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { EvaluationStrategySummary } from "@/lib/api/types";
import { formatStrategyLabel } from "@/lib/utils/format";

export function EvaluationCharts({
  byStrategy,
}: {
  byStrategy: Record<string, EvaluationStrategySummary>;
}) {
  const entries = Object.entries(byStrategy);
  if (entries.length === 0) return null;

  const retrievalData = entries.map(([strategy, stats]) => ({
    strategy: formatStrategyLabel(strategy),
    "Precision@K": stats.retrieval.precision_at_k ?? 0,
    "Recall@K": stats.retrieval.recall_at_k ?? 0,
    MRR: stats.retrieval.mrr ?? 0,
    "NDCG@K": stats.retrieval.ndcg_at_k ?? 0,
  }));

  const answerData = entries.map(([strategy, stats]) => ({
    strategy: formatStrategyLabel(strategy),
    Faithfulness: stats.answer.faithfulness ?? 0,
    "Answer Rel.": stats.answer.answer_relevance ?? 0,
    "Context Rel.": stats.answer.context_relevance ?? 0,
    Citations: stats.answer.citation_correctness ?? 0,
  }));

  const latencyData = entries.map(([strategy, stats]) => ({
    strategy: formatStrategyLabel(strategy),
    "Embedding (ms)": Math.round(stats.latency_ms.avg_embedding_ms ?? 0),
    "Retrieval (ms)": Math.round(stats.latency_ms.avg_retrieval_ms ?? 0),
    "Generation (ms)": Math.round(stats.latency_ms.avg_generation_ms ?? 0),
  }));

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Retrieval Quality (IR Metrics)</CardTitle>
          <CardDescription>Automated Precision@K, Recall@K, MRR, and NDCG@K (0.0 – 1.0)</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={retrievalData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="strategy" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
              <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Precision@K" fill="#16A34A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Recall@K" fill="#1E293B" radius={[4, 4, 0, 0]} />
              <Bar dataKey="MRR" fill="#475569" radius={[4, 4, 0, 0]} />
              <Bar dataKey="NDCG@K" fill="#F59E0B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Answer Quality (Automated Scoring)</CardTitle>
          <CardDescription>
            Automated faithfulness, relevance, and citation correctness (human review not included)
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={answerData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="strategy" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
              <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Faithfulness" fill="#16A34A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Answer Rel." fill="#1E293B" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Context Rel." fill="#64748B" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Citations" fill="#F59E0B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader>
          <CardTitle>Latency Breakdown by Strategy</CardTitle>
          <CardDescription>Average embedding, retrieval, and generation latency (ms)</CardDescription>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={latencyData} margin={{ top: 8, right: 12, left: -6, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="strategy" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
              <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Embedding (ms)" stackId="a" fill="#F59E0B" />
              <Bar dataKey="Retrieval (ms)" stackId="a" fill="#16A34A" />
              <Bar dataKey="Generation (ms)" stackId="a" fill="#1E293B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
