"use client";

import * as React from "react";
import { Clock, Network, Play, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { CitationPanel } from "@/components/chat/citation-panel";
import { MarkdownRenderer } from "@/components/shared/markdown-renderer";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/states";
import { useSendChat } from "@/hooks/use-chat";
import { useRagConfig } from "@/hooks/use-retrieval";
import type { ChatResponse } from "@/lib/api/types";
import { formatMs } from "@/lib/utils/format";

export default function MultiHopPlaygroundPage() {
  const [question, setQuestion] = React.useState(
    "Compare vector search and keyword search, and explain how hybrid search fuses them."
  );
  const [result, setResult] = React.useState<ChatResponse | null>(null);

  const configQuery = useRagConfig();
  const chatMutation = useSendChat();

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    try {
      const res = await chatMutation.mutateAsync({
        request: { question: question.trim(), strategy: "multi_hop" },
      });
      setResult(res);
    } catch {
      // Handled by chatMutation.isError and toast notification
    }
  };

  const stratMeta = (result?.trace?.strategy_metadata ?? {}) as Record<string, unknown>;
  const stopReason = typeof stratMeta.stop_reason === "string" ? stratMeta.stop_reason : null;
  const maxHops =
    typeof stratMeta.max_hops === "number"
      ? stratMeta.max_hops
      : (configQuery.data?.max_retrieval_hops ?? 3);
  const steps = result?.trace?.intermediate_steps ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Multi-hop Retrieval Playground"
        description="Inspect each bounded retrieval hop, sub-question, gap-fill query, and stopping condition executed by MultiHopRAGStrategy."
        actions={
          <Badge variant="secondary" className="h-8 px-3">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
            Max Hops Configured: {maxHops}
          </Badge>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Run Multi-hop Query</CardTitle>
          <CardDescription>
            Calls POST /api/v1/chat with strategy=&quot;multi_hop&quot;. Displays only actual hops executed by the backend.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRun} className="space-y-3">
            <Textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={3}
              placeholder="Ask a multi-document synthesis or comparison question…"
            />
            <Button type="submit" disabled={chatMutation.isPending || !question.trim()}>
              <Play className="h-4 w-4" />
              {chatMutation.isPending ? "Executing Hops…" : "Run Multi-hop Retrieval"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {chatMutation.isError ? (
        <ErrorState title="Multi-hop execution failed" message={chatMutation.error.message} />
      ) : null}

      {result ? (
        <div className="space-y-5">
          {/* Execution Summary */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">Hops Executed: {result.trace?.hops ?? 1}</Badge>
            <Badge variant="secondary">Max Hops: {maxHops}</Badge>
            {stopReason ? <Badge variant="amber">Stop Reason: {stopReason}</Badge> : null}
            <Badge variant="outline" className="font-mono">
              <Clock className="h-3 w-3" />
              {formatMs(result.trace?.latencies_ms?.total_ms)}
            </Badge>
          </div>

          {/* Per-Hop Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {steps.map((step, idx) => (
              <Card key={`${step.hop}-${idx}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <Badge variant={step.hop === 1 ? "default" : "amber"}>Hop {step.hop}</Badge>
                    <Badge variant="secondary">{step.retrieved_count} chunk(s)</Badge>
                  </div>
                  <CardTitle className="mt-2 text-sm">{step.query}</CardTitle>
                  {step.notes ? <CardDescription>{step.notes}</CardDescription> : null}
                </CardHeader>
                <CardContent className="text-xs text-[var(--muted-foreground)]">
                  {step.chunk_ids.length > 0 ? (
                    <div className="space-y-1">
                      <div className="font-medium text-[var(--slate-secondary)]">
                        Retrieved Chunk IDs:
                      </div>
                      <div className="flex flex-wrap gap-1 font-mono text-[11px]">
                        {step.chunk_ids.slice(0, 6).map((cid) => (
                          <span
                            key={cid}
                            className="rounded bg-[var(--muted)] px-1.5 py-0.5 text-[var(--foreground)]"
                          >
                            {cid.slice(0, 8)}…
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <span>No matching chunks retrieved on this step.</span>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Final Grounded Answer */}
          <Card>
            <CardHeader>
              <CardTitle>Synthesized Grounded Answer</CardTitle>
            </CardHeader>
            <CardContent>
              <MarkdownRenderer content={result.answer} />
              <CitationPanel citations={result.citations} />
            </CardContent>
          </Card>
        </div>
      ) : (
        <EmptyState
          icon={Network}
          title="No multi-hop trace yet"
          description="Run a complex question above to inspect every actual hop, intermediate query, and loop-prevention stop reason."
        />
      )}
    </div>
  );
}
