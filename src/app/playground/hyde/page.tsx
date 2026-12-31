"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Clock, Play, Sparkles } from "lucide-react";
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

export default function HyDEPlaygroundPage() {
  const [question, setQuestion] = React.useState(
    "Explain how semantic similarity retrieval improves grounded generation quality."
  );
  const [result, setResult] = React.useState<ChatResponse | null>(null);

  const chatMutation = useSendChat();

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    try {
      const res = await chatMutation.mutateAsync({
        request: { question: question.trim(), strategy: "hyde" },
      });
      setResult(res);
    } catch {
      // Handled by chatMutation.isError and toast notification
    }
  };

  const meta = (result?.trace?.strategy_metadata ?? {}) as Record<string, unknown>;
  const hypotheticalUsed = Boolean(meta.hypothetical_used);
  const hypMs = typeof meta.hypothetical_generation_ms === "number" ? meta.hypothetical_generation_ms : null;
  const hypChars = typeof meta.hypothetical_char_length === "number" ? meta.hypothetical_char_length : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="HyDE Playground"
        description="Hypothetical Document Embeddings: generate a hypothetical passage strictly for embedding retrieval, then ground the final answer ONLY in real chunks."
      />

      <Card>
        <CardHeader>
          <CardTitle>Run HyDE Retrieval</CardTitle>
          <CardDescription>Executes POST /api/v1/chat with strategy=&quot;hyde&quot;</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRun} className="space-y-3">
            <Textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={3}
              placeholder="Enter a conceptual or explanatory question…"
            />
            <Button type="submit" disabled={chatMutation.isPending || !question.trim()}>
              <Play className="h-4 w-4" />
              {chatMutation.isPending ? "Running HyDE…" : "Execute HyDE"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {chatMutation.isError ? (
        <ErrorState title="HyDE execution failed" message={chatMutation.error.message} />
      ) : null}

      {result ? (
        <div className="space-y-5">
          {/* Distinction Banner: Hypothetical Embedding vs Real Evidence */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="border-[var(--amber-primary)]/40">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Hypothetical Passage Stage (Non-Evidence)</CardTitle>
                  <Badge variant="amber">
                    <AlertCircle className="h-3 w-3" />
                    Not Factual Evidence
                  </Badge>
                </div>
                <CardDescription>
                  Used strictly to compute a dense search vector, then discarded before generation
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-[var(--amber-light)]/50 p-3">
                  <div>
                    <div className="text-[var(--muted-foreground)]">Status</div>
                    <div className="mt-0.5 font-semibold text-[var(--slate-primary)]">
                      {hypotheticalUsed ? "Embedded" : "Direct Fallback"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--muted-foreground)]">Draft Length</div>
                    <div className="mt-0.5 font-mono font-semibold text-[var(--slate-primary)]">
                      {hypChars} chars
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--muted-foreground)]">Draft Latency</div>
                    <div className="mt-0.5 font-mono font-semibold text-[var(--slate-primary)]">
                      {formatMs(hypMs)}
                    </div>
                  </div>
                </div>
                <p className="text-[var(--muted-foreground)]">
                  By backend security &amp; grounding design (<code>HyDERAGStrategy</code>), the
                  hypothetical text is discarded after embedding and is not exposed as retrieved
                  evidence.
                </p>
              </CardContent>
            </Card>

            <Card className="border-[var(--brand-primary)]/40">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Real Retrieved Evidence</CardTitle>
                  <Badge variant="default">
                    <CheckCircle2 className="h-3 w-3" />
                    {result.citations.length} Real Chunk(s)
                  </Badge>
                </div>
                <CardDescription>
                  Actual indexed chunks retrieved from PostgreSQL pgvector using the HyDE vector
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="font-mono">
                    <Clock className="h-3 w-3" />
                    Embed: {formatMs(result.trace?.latencies_ms?.embedding_ms)}
                  </Badge>
                  <Badge variant="outline" className="font-mono">
                    Search: {formatMs(result.trace?.latencies_ms?.retrieval_ms)}
                  </Badge>
                  <Badge variant="outline" className="font-mono">
                    Total: {formatMs(result.trace?.latencies_ms?.total_ms)}
                  </Badge>
                </div>
                <p className="text-[var(--muted-foreground)]">
                  Note:{" "}
                  {result.trace?.intermediate_steps?.[0]?.notes ??
                    "Retrieved real chunks from pgvector"}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Final Grounded Answer (From Real Chunks Only)</CardTitle>
            </CardHeader>
            <CardContent>
              <MarkdownRenderer content={result.answer} />
              <CitationPanel citations={result.citations} />
            </CardContent>
          </Card>
        </div>
      ) : (
        <EmptyState
          icon={Sparkles}
          title="Ready to run HyDE"
          description="Submit a conceptual question above to inspect hypothetical embedding telemetry alongside real retrieved document chunks."
        />
      )}
    </div>
  );
}
