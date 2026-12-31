"use client";

import * as React from "react";
import { ArrowDown, Clock, Play, Split } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { CitationPanel } from "@/components/chat/citation-panel";
import { MarkdownRenderer } from "@/components/shared/markdown-renderer";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/states";
import { useSendChat } from "@/hooks/use-chat";
import type { ChatResponse } from "@/lib/api/types";
import { formatMs } from "@/lib/utils/format";

export default function QueryDecompositionPlaygroundPage() {
  const [question, setQuestion] = React.useState(
    "Compare RAG and fine-tuning and explain when to use each."
  );
  const [result, setResult] = React.useState<ChatResponse | null>(null);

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
  const subQuestions = Array.isArray(stratMeta.sub_questions)
    ? (stratMeta.sub_questions as string[])
    : [];
  const hop1Steps = (result?.trace?.intermediate_steps ?? []).filter((s) => s.hop === 1);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Query Decomposition Playground"
        description="Inspect how QueryDecomposer breaks complex questions into independently searchable sub-questions."
      />

      <Card>
        <CardHeader>
          <CardTitle>Complex Question Input</CardTitle>
          <CardDescription>
            Executes POST /api/v1/chat with strategy=&quot;multi_hop&quot; to invoke QueryDecomposer
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRun} className="space-y-3">
            <Textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={3}
              placeholder="Enter a multi-part or comparative question…"
            />
            <Button type="submit" disabled={chatMutation.isPending || !question.trim()}>
              <Play className="h-4 w-4" />
              {chatMutation.isPending ? "Decomposing & Retrieving…" : "Decompose Query"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {chatMutation.isError ? (
        <ErrorState title="Decomposition request failed" message={chatMutation.error.message} />
      ) : null}

      {result ? (
        <div className="space-y-5">
          {/* Visual Decomposition Flow */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Decomposition Flow</CardTitle>
                <CardDescription>
                  Decomposed: {stratMeta.decomposed ? "Yes (complex query)" : "No (single query)"}
                </CardDescription>
              </div>
              <Badge variant="outline" className="font-mono">
                <Clock className="h-3 w-3" />
                {formatMs(result.trace?.latencies_ms?.total_ms)}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] p-3.5 text-sm font-medium text-[var(--slate-primary)]">
                Original Question: {result.question}
              </div>

              <div className="flex justify-center">
                <ArrowDown className="h-5 w-5 text-[var(--brand-primary)]" />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {(hop1Steps.length > 0
                  ? hop1Steps
                  : subQuestions.map((q) => ({
                      hop: 1,
                      query: q,
                      retrieved_count: 0,
                      chunk_ids: [],
                      notes: null,
                    }))
                ).map((step, idx) => (
                  <div
                    key={`${step.query}-${idx}`}
                    className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="default">Sub-question #{idx + 1}</Badge>
                      <Badge variant="secondary">{step.retrieved_count} chunk(s)</Badge>
                    </div>
                    <p className="mt-2 text-sm font-medium text-[var(--slate-primary)]">
                      {step.query}
                    </p>
                    {step.chunk_ids.length > 0 ? (
                      <p className="mt-1.5 truncate font-mono text-[11px] text-[var(--muted-foreground)]">
                        Chunks: {step.chunk_ids.slice(0, 3).join(", ")}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Combined Answer */}
          <Card>
            <CardHeader>
              <CardTitle>Combined Grounded Answer</CardTitle>
            </CardHeader>
            <CardContent>
              <MarkdownRenderer content={result.answer} />
              <CitationPanel citations={result.citations} />
            </CardContent>
          </Card>
        </div>
      ) : (
        <EmptyState
          icon={Split}
          title="No decomposition executed yet"
          description="Enter a comparative or multi-part question above to inspect generated sub-questions and retrieved chunks."
        />
      )}
    </div>
  );
}
