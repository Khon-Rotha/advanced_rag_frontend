"use client";

import * as React from "react";
import { Clock, Layers, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/states";
import { useRetrievalCompare } from "@/hooks/use-retrieval";
import type { RetrievalCompareResponse } from "@/lib/api/types";
import { formatMs, formatPercent, formatScore, formatStrategyLabel } from "@/lib/utils/format";

export default function HybridSearchPlaygroundPage() {
  const [query, setQuery] = React.useState("PostgreSQL pgvector HNSW full-text search GIN");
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
          methods: ["vector", "keyword", "hybrid"],
          top_k: topK,
        },
      });
      setResult(res);
    } catch {
      // Handled by compareMutation.isError and toast notification
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hybrid Search Playground"
        description="Compare dense pgvector search, PostgreSQL Full-Text Search, and weighted Reciprocal Rank Fusion (RRF) side-by-side."
      />

      <Card>
        <CardHeader>
          <CardTitle>Compare Retrieval Methods</CardTitle>
          <CardDescription>Calls POST /api/v1/retrieval/compare with vector, keyword, and hybrid</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRun} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-medium text-[var(--slate-secondary)]">
                Search Query
              </label>
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter search terms or technical identifiers…"
              />
            </div>
            <div className="w-24">
              <label className="mb-1.5 block text-xs font-medium text-[var(--slate-secondary)]">
                Top-K
              </label>
              <Input
                type="number"
                min={1}
                max={30}
                value={topK}
                onChange={(e) => setTopK(Number(e.target.value) || 5)}
              />
            </div>
            <Button type="submit" disabled={compareMutation.isPending || !query.trim()}>
              <Play className="h-4 w-4" />
              {compareMutation.isPending ? "Comparing…" : "Compare"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {compareMutation.isError ? (
        <ErrorState title="Comparison failed" message={compareMutation.error.message} />
      ) : null}

      {result ? (
        <div className="space-y-5">
          {/* Overlap Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {Object.entries(result.pairwise_overlap).map(([pair, overlap]) => (
              <Card key={pair}>
                <CardContent className="p-4">
                  <div className="text-xs text-[var(--muted-foreground)]">
                    Jaccard Overlap ({pair.replace(/_/g, " ")})
                  </div>
                  <div className="mt-1 text-xl font-semibold text-[var(--slate-primary)]">
                    {formatPercent(overlap)}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Method Results Tabs */}
          <Tabs defaultValue="hybrid">
            <TabsList>
              {result.comparisons.map((entry) => (
                <TabsTrigger key={entry.method} value={entry.method}>
                  {formatStrategyLabel(entry.method)} ({entry.total_results})
                </TabsTrigger>
              ))}
            </TabsList>

            {result.comparisons.map((entry) => (
              <TabsContent key={entry.method} value={entry.method}>
                <Card>
                  <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                    <div>
                      <CardTitle>{formatStrategyLabel(entry.method)} Ranked Results</CardTitle>
                      <CardDescription>
                        Preserved vector, keyword, and RRF fusion scores from the backend
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <Badge variant="outline">
                        <Clock className="h-3 w-3" />
                        Embed: {formatMs(entry.embedding_latency_ms)}
                      </Badge>
                      <Badge variant="outline">
                        Search: {formatMs(entry.retrieval_latency_ms)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {entry.results.length === 0 ? (
                      <EmptyState
                        title={`No ${entry.method} matches found`}
                        description="Upload documents or try broader search terms."
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[700px] text-left text-xs">
                          <thead>
                            <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                              <th className="pb-2 font-medium">Rank</th>
                              <th className="pb-2 font-medium">Document &amp; Chunk</th>
                              <th className="pb-2 font-medium">Vector Score</th>
                              <th className="pb-2 font-medium">Keyword Score</th>
                              <th className="pb-2 font-medium">RRF Score</th>
                              <th className="pb-2 font-medium">Excerpt</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border)]">
                            {entry.results.map((chunk, idx) => (
                              <tr key={chunk.chunk_id} className="align-top hover:bg-[var(--muted)]/35">
                                <td className="py-3 pr-3 font-semibold text-[var(--brand-primary)]">
                                  #{idx + 1}
                                </td>
                                <td className="py-3 pr-3">
                                  <div className="font-medium text-[var(--slate-primary)]">
                                    {chunk.document_filename}
                                  </div>
                                  <div className="text-[var(--muted-foreground)]">
                                    Page {chunk.page_number ?? "—"} · Chunk #{chunk.chunk_index}
                                  </div>
                                </td>
                                <td className="py-3 pr-3 font-mono">
                                  {formatScore(chunk.vector_score, 4)}
                                </td>
                                <td className="py-3 pr-3 font-mono">
                                  {formatScore(chunk.keyword_score, 4)}
                                </td>
                                <td className="py-3 pr-3 font-mono font-semibold text-[var(--brand-primary-hover)] dark:text-[var(--brand-primary)]">
                                  {formatScore(chunk.fusion_score, 5)}
                                </td>
                                <td className="py-3 text-[var(--muted-foreground)] max-w-md">
                                  <p className="line-clamp-3">{chunk.content}</p>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            ))}
          </Tabs>
        </div>
      ) : (
        <EmptyState
          icon={Layers}
          title="No retrieval comparison run yet"
          description="Submit a query above to inspect vector search, PostgreSQL FTS keyword search, and RRF fusion rankings."
        />
      )}
    </div>
  );
}
