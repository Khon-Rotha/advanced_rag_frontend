"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Clock, Minus, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/states";
import { useRetrievalCompare } from "@/hooks/use-retrieval";
import type { RetrievalCompareResponse } from "@/lib/api/types";
import { formatMs, formatScore } from "@/lib/utils/format";

export default function RerankingPlaygroundPage() {
  const [query, setQuery] = React.useState("How does Cross-Encoder reranking improve precision?");
  const [topK, setTopK] = React.useState(5);
  const [result, setResult] = React.useState<RetrievalCompareResponse | null>(null);

  const compareMutation = useRetrievalCompare();

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    try {
      const res = await compareMutation.mutateAsync({
        request: {
          query: query.trim(),
          methods: ["hybrid", "hybrid_rerank"],
          top_k: topK,
        },
      });
      setResult(res);
    } catch {
      // Handled by compareMutation.isError and toast notification
    }
  };

  const beforeEntry = result?.comparisons.find((c) => c.method === "hybrid");
  const afterEntry = result?.comparisons.find((c) => c.method === "hybrid_rerank");

  const beforeRankMap = new Map<string, number>();
  beforeEntry?.results.forEach((c, idx) => beforeRankMap.set(c.chunk_id, idx + 1));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reranking Playground"
        description="Inspect before-and-after candidate rankings using the backend Cross-Encoder reranking engine."
      />

      <Card>
        <CardHeader>
          <CardTitle>Compare Hybrid vs. Hybrid + Cross-Encoder Reranking</CardTitle>
          <CardDescription>
            Calls POST /api/v1/retrieval/compare with methods=[&quot;hybrid&quot;, &quot;hybrid_rerank&quot;]
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRun} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-medium text-[var(--slate-secondary)]">
                Query
              </label>
              <Input value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="w-24">
              <label className="mb-1.5 block text-xs font-medium text-[var(--slate-secondary)]">
                Top-K
              </label>
              <Input
                type="number"
                min={1}
                max={20}
                value={topK}
                onChange={(e) => setTopK(Number(e.target.value) || 5)}
              />
            </div>
            <Button type="submit" disabled={compareMutation.isPending || !query.trim()}>
              <Play className="h-4 w-4" />
              {compareMutation.isPending ? "Reranking…" : "Run Reranking Comparison"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {compareMutation.isError ? (
        <ErrorState title="Reranking comparison failed" message={compareMutation.error.message} />
      ) : null}

      {afterEntry ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={afterEntry.reranking_applied ? "default" : "amber"}>
              {afterEntry.reranking_applied
                ? "Cross-Encoder Applied"
                : `Fallback Mode (${afterEntry.reranking_note ?? "disabled"})`}
            </Badge>
            <Badge variant="outline" className="font-mono">
              <Clock className="h-3 w-3" />
              Rerank Latency: {formatMs(afterEntry.rerank_latency_ms)}
            </Badge>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Before vs. After Ranking Table</CardTitle>
              <CardDescription>
                Shows original Hybrid rank, final Cross-Encoder rank, rank delta, and preserved scores
              </CardDescription>
            </CardHeader>
            <CardContent>
              {afterEntry.results.length === 0 ? (
                <EmptyState
                  title="No candidates returned"
                  description="Upload and index documents before testing reranking."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                        <th className="pb-2 font-medium">Final Rank</th>
                        <th className="pb-2 font-medium">Before Rank</th>
                        <th className="pb-2 font-medium">Shift</th>
                        <th className="pb-2 font-medium">Document</th>
                        <th className="pb-2 font-medium">Hybrid RRF</th>
                        <th className="pb-2 font-medium">Cross-Encoder Score</th>
                        <th className="pb-2 font-medium">Chunk Preview</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {afterEntry.results.map((chunk, idx) => {
                        const finalRank = idx + 1;
                        const prevRank = beforeRankMap.get(chunk.chunk_id);
                        const delta = prevRank ? prevRank - finalRank : null;
                        return (
                          <tr key={chunk.chunk_id} className="align-top hover:bg-[var(--muted)]/35">
                            <td className="py-3 pr-3 font-semibold text-[var(--brand-primary)]">
                              #{finalRank}
                            </td>
                            <td className="py-3 pr-3 font-mono text-[var(--muted-foreground)]">
                              {prevRank ? `#${prevRank}` : "New"}
                            </td>
                            <td className="py-3 pr-3">
                              {delta === null ? (
                                <Badge variant="default">Promoted</Badge>
                              ) : delta > 0 ? (
                                <Badge variant="default">
                                  <ArrowUp className="h-3 w-3" />+{delta}
                                </Badge>
                              ) : delta < 0 ? (
                                <Badge variant="amber">
                                  <ArrowDown className="h-3 w-3" />
                                  {delta}
                                </Badge>
                              ) : (
                                <Badge variant="secondary">
                                  <Minus className="h-3 w-3" />0
                                </Badge>
                              )}
                            </td>
                            <td className="py-3 pr-3">
                              <div className="font-medium text-[var(--slate-primary)]">
                                {chunk.document_filename}
                              </div>
                              <div className="text-[var(--muted-foreground)]">
                                p.{chunk.page_number ?? "—"} · #{chunk.chunk_index}
                              </div>
                            </td>
                            <td className="py-3 pr-3 font-mono">
                              {formatScore(chunk.fusion_score ?? chunk.score, 5)}
                            </td>
                            <td className="py-3 pr-3 font-mono font-semibold text-[var(--slate-primary)]">
                              {formatScore(chunk.rerank_score, 4)}
                            </td>
                            <td className="py-3 max-w-md text-[var(--muted-foreground)]">
                              <p className="line-clamp-3">{chunk.content}</p>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <EmptyState
          icon={ArrowUpDown}
          title="No reranking comparison run yet"
          description="Submit a query above to inspect how Cross-Encoder scoring reorders hybrid retrieval candidates."
        />
      )}
    </div>
  );
}
