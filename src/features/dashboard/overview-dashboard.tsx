"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Clock,
  Database,
  FileText,
  FlaskConical,
  Layers,
  MessageSquare,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/primitives";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/states";
import { useDocuments } from "@/hooks/use-documents";
import { useConversations } from "@/hooks/use-chat";
import { useEvaluations } from "@/hooks/use-evaluations";
import { useReadiness } from "@/hooks/use-health";
import { useRagConfig } from "@/hooks/use-retrieval";
import {
  formatBytes,
  formatMs,
  formatPercent,
  formatRelativeDate,
  formatStrategyLabel,
} from "@/lib/utils/format";

function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  loading,
}: {
  label: string;
  value: string;
  subtext: string;
  icon: React.ComponentType<{ className?: string }>;
  loading?: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--muted-foreground)]">{label}</p>
            {loading ? (
              <Skeleton className="mt-2 h-7 w-20" />
            ) : (
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--slate-primary)]">
                {value}
              </p>
            )}
            <p className="mt-1 truncate text-xs text-[var(--muted-foreground)]">{subtext}</p>
          </div>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]">
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function statusBadge(status: string) {
  switch (status) {
    case "completed":
    case "ok":
    case "ready":
      return <Badge variant="default">{status}</Badge>;
    case "processing":
    case "pending":
    case "running":
    case "degraded":
      return <Badge variant="amber">{status}</Badge>;
    case "failed":
    case "unavailable":
    case "not_ready":
      return <Badge variant="destructive">{status}</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

export function OverviewDashboard() {
  const docsQuery = useDocuments({ limit: 100, offset: 0 });
  const convsQuery = useConversations(50, 0);
  const evalsQuery = useEvaluations(20, 0);
  const readinessQuery = useReadiness();
  const configQuery = useRagConfig();

  const docs = docsQuery.data?.items ?? [];
  const totalDocs = docsQuery.data?.total ?? 0;
  const totalChunks = docs.reduce((sum, doc) => sum + (doc.chunk_count || 0), 0);
  const completedDocs = docs.filter((d) => d.status === "completed").length;

  const conversations = convsQuery.data?.items ?? [];
  const totalConversations = convsQuery.data?.total ?? 0;

  const evaluations = evalsQuery.data?.items ?? [];
  const completedEvals = evaluations.filter((e) => e.status === "completed");

  // Compute real average latency & evaluated query count from completed evaluation summaries
  const strategyLatencies: number[] = [];
  let totalEvaluatedQueries = 0;
  const strategyCounts: Record<string, number> = {};

  for (const ev of completedEvals) {
    const byStrat = ev.summary_metrics?.by_strategy ?? {};
    for (const [strat, stats] of Object.entries(byStrat)) {
      totalEvaluatedQueries += stats.evaluated_questions || 0;
      strategyCounts[strat] = (strategyCounts[strat] ?? 0) + (stats.evaluated_questions || 0);
      if (typeof stats.latency_ms?.avg_total_ms === "number") {
        strategyLatencies.push(stats.latency_ms.avg_total_ms);
      }
    }
  }

  const avgLatencyMs =
    strategyLatencies.length > 0
      ? strategyLatencies.reduce((a, b) => a + b, 0) / strategyLatencies.length
      : null;

  const topStrategyEntry = Object.entries(strategyCounts).sort((a, b) => b[1] - a[1])[0];
  const activeStrategyLabel = topStrategyEntry
    ? formatStrategyLabel(topStrategyEntry[0])
    : formatStrategyLabel(configQuery.data?.default_retrieval_strategy);

  const anyNetworkError = docsQuery.isError && convsQuery.isError;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview Dashboard"
        description="Live operational view of your indexed corpus, retrieval strategies, evaluations, and backend services."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/playground">
                <FlaskConical className="h-4 w-4" />
                Open Playground
              </Link>
            </Button>
            <Button asChild>
              <Link href="/documents">
                <Upload className="h-4 w-4" />
                Upload Documents
              </Link>
            </Button>
          </>
        }
      />

      {anyNetworkError ? (
        <ErrorState
          title="Backend API unreachable"
          message={
            docsQuery.error?.message ??
            "Ensure FastAPI is running on the configured NEXT_PUBLIC_API_URL."
          }
          onRetry={() => {
            docsQuery.refetch();
            convsQuery.refetch();
            evalsQuery.refetch();
            readinessQuery.refetch();
          }}
        />
      ) : null}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Documents"
          value={String(totalDocs)}
          subtext={`${completedDocs} indexed and searchable`}
          icon={FileText}
          loading={docsQuery.isLoading}
        />
        <StatCard
          label="Total Indexed Chunks"
          value={totalChunks.toLocaleString()}
          subtext={
            configQuery.data
              ? `Chunk size ${configQuery.data.chunk_size} / overlap ${configQuery.data.chunk_overlap}`
              : "Stored in PostgreSQL pgvector"
          }
          icon={Database}
          loading={docsQuery.isLoading}
        />
        <StatCard
          label="Total Conversations"
          value={String(totalConversations)}
          subtext="Persisted multi-turn chat sessions"
          icon={MessageSquare}
          loading={convsQuery.isLoading}
        />
        <StatCard
          label="Evaluated Queries"
          value={totalEvaluatedQueries > 0 ? String(totalEvaluatedQueries) : "—"}
          subtext={
            totalEvaluatedQueries > 0
              ? `Across ${completedEvals.length} completed benchmark run(s)`
              : "Run an evaluation to record query metrics"
          }
          icon={BarChart3}
          loading={evalsQuery.isLoading}
        />
        <StatCard
          label="Average Query Latency"
          value={avgLatencyMs !== null ? formatMs(avgLatencyMs) : "—"}
          subtext={
            avgLatencyMs !== null
              ? "Measured from completed benchmark runs"
              : "No measured benchmark latency yet"
          }
          icon={Clock}
          loading={evalsQuery.isLoading}
        />
        <StatCard
          label="Active Retrieval Strategy"
          value={activeStrategyLabel}
          subtext={
            configQuery.data
              ? `Auto-routing: ${configQuery.data.enable_auto_routing ? "On" : "Off"} · Rerank: ${configQuery.data.enable_reranking ? "On" : "Off"}`
              : "Configured via /api/v1/rag/config"
          }
          icon={Layers}
          loading={configQuery.isLoading}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Documents */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Documents</CardTitle>
              <CardDescription>Latest uploaded files and indexing status</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/documents">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {docsQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : docs.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No documents uploaded yet"
                description="Upload PDF, DOCX, TXT, or Markdown files to populate the pgvector and Full-Text Search index."
                action={
                  <Button asChild size="sm">
                    <Link href="/documents">Upload first document</Link>
                  </Button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                      <th className="pb-2.5 font-medium">Document</th>
                      <th className="pb-2.5 font-medium">Type</th>
                      <th className="pb-2.5 font-medium">Chunks</th>
                      <th className="pb-2.5 font-medium">Status</th>
                      <th className="pb-2.5 text-right font-medium">Uploaded</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {docs.slice(0, 6).map((doc) => (
                      <tr key={doc.id} className="hover:bg-[var(--muted)]/40">
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-[var(--slate-primary)] truncate max-w-[240px]">
                            {doc.title || doc.filename}
                          </div>
                          <div className="text-xs text-[var(--muted-foreground)]">
                            {formatBytes(doc.file_size)}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-xs uppercase text-[var(--muted-foreground)]">
                          {doc.file_type}
                        </td>
                        <td className="py-2.5 pr-3 text-xs font-medium">{doc.chunk_count}</td>
                        <td className="py-2.5 pr-3">{statusBadge(doc.status)}</td>
                        <td className="py-2.5 text-right text-xs text-[var(--muted-foreground)]">
                          {formatRelativeDate(doc.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Backend Service Health */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Backend Service Health</CardTitle>
              <CardDescription>Live readiness from /api/v1/health/ready</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/health">Details</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {readinessQuery.isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : readinessQuery.isError ? (
              <ErrorState
                title="Readiness unavailable"
                message="Could not query /api/v1/health/ready."
                onRetry={() => readinessQuery.refetch()}
              />
            ) : (
              Object.entries(readinessQuery.data?.dependencies ?? {}).map(([key, dep]) => (
                <div
                  key={key}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Activity className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                      <span className="text-sm font-medium capitalize text-[var(--slate-primary)]">
                        {key}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)] break-words">
                      {dep?.detail ?? "Unknown"}
                    </p>
                  </div>
                  {statusBadge(dep?.status ?? "unavailable")}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Recent Conversations & Evaluation Performance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Conversations</CardTitle>
              <CardDescription>Resume grounded Q&A sessions</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/chat">
                Open Chat <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {convsQuery.isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            ) : conversations.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title="No conversations yet"
                description="Ask your first question in AI Chat to start a grounded conversation with inline citations."
                action={
                  <Button asChild size="sm">
                    <Link href="/chat">Start chatting</Link>
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {conversations.slice(0, 5).map((conv) => (
                  <li
                    key={conv.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <Link
                      href={`/chat?conversation=${conv.id}`}
                      className="truncate font-medium text-[var(--slate-primary)] hover:text-[var(--brand-primary)]"
                    >
                      {conv.title || "Untitled conversation"}
                    </Link>
                    <span className="shrink-0 text-xs text-[var(--muted-foreground)]">
                      {formatRelativeDate(conv.updated_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Evaluation Performance</CardTitle>
              <CardDescription>Latest automated benchmark suites</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/evaluations">
                Evaluations <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {evalsQuery.isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : evaluations.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No evaluations created yet"
                description="Create a benchmark dataset to compare Basic, Hybrid, Reranked, HyDE, and Multi-hop strategies."
                action={
                  <Button asChild size="sm">
                    <Link href="/evaluations">Create evaluation</Link>
                  </Button>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {evaluations.slice(0, 4).map((ev) => {
                  const firstStrategy = Object.entries(ev.summary_metrics?.by_strategy ?? {})[0];
                  return (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-[var(--slate-primary)]">
                            {ev.name}
                          </span>
                          {statusBadge(ev.status)}
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                          {ev.dataset.length} question(s) · {ev.strategies.length} strategies
                          {firstStrategy
                            ? ` · ${formatStrategyLabel(firstStrategy[0])} Recall@K ${formatPercent(firstStrategy[1].retrieval.recall_at_k)}`
                            : ""}
                        </p>
                      </div>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/evaluations?id=${ev.id}`}>Inspect</Link>
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
