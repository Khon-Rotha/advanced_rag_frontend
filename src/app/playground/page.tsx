"use client";

import * as React from "react";
import { FlaskConical, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import { CitationPanel } from "@/components/chat/citation-panel";
import { PipelineTimeline } from "@/components/playground/pipeline-timeline";
import { MarkdownRenderer } from "@/components/shared/markdown-renderer";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/states";
import { useSendChat } from "@/hooks/use-chat";
import type { ChatResponse, RetrievalStrategyName } from "@/lib/api/types";

export default function PlaygroundExplorerPage() {
  const [question, setQuestion] = React.useState(
    "Compare RAG and fine-tuning and explain when to use each."
  );
  const [strategy, setStrategy] = React.useState<RetrievalStrategyName>("auto");
  const [topK, setTopK] = React.useState(8);
  const [enableReranking, setEnableReranking] = React.useState(true);
  const [result, setResult] = React.useState<ChatResponse | null>(null);

  const chatMutation = useSendChat();

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    try {
      const res = await chatMutation.mutateAsync({
        request: {
          question: question.trim(),
          strategy,
          top_k: topK,
          enable_reranking: enableReranking,
        },
      });
      setResult(res);
    } catch {
      // Handled by chatMutation.isError and toast notification
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="RAG Pipeline Explorer"
        description="Run any strategy end-to-end and inspect every actual backend pipeline stage, timing, and citation."
      />

      <Card>
        <CardHeader>
          <CardTitle>Execute Pipeline Query</CardTitle>
          <CardDescription>Calls POST /api/v1/chat and inspects returned pipeline trace metadata</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRun} className="space-y-4">
            <Textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Enter a technical question to trace across all 9 RAG stages…"
              rows={3}
            />
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-[var(--slate-secondary)]">Strategy</span>
                <select
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value as RetrievalStrategyName)}
                  className="h-9 rounded-lg border border-[var(--input)] bg-[var(--card)] px-2.5 text-sm"
                >
                  <option value="auto">Auto Router</option>
                  <option value="basic">Basic Vector</option>
                  <option value="keyword">Keyword (FTS)</option>
                  <option value="hybrid">Hybrid (RRF)</option>
                  <option value="hybrid_rerank">Hybrid + Rerank</option>
                  <option value="hyde">HyDE</option>
                  <option value="multi_hop">Multi-hop</option>
                  <option value="iterative">Iterative</option>
                </select>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-[var(--slate-secondary)]">Top-K</span>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value) || 5)}
                  className="w-20"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--slate-secondary)]">
                <Switch checked={enableReranking} onCheckedChange={setEnableReranking} />
                Enable Reranking
              </label>

              <Button type="submit" disabled={chatMutation.isPending || !question.trim()} className="ml-auto">
                <Play className="h-4 w-4" />
                {chatMutation.isPending ? "Running pipeline…" : "Run Pipeline"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {chatMutation.isError ? (
        <ErrorState title="Pipeline execution failed" message={chatMutation.error.message} />
      ) : null}

      {result ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <PipelineTimeline response={result} />
          </div>
          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardHeader>
                <CardTitle>Final Grounded Answer</CardTitle>
                <CardDescription>
                  Strategy used: {result.strategy_used} · Trace ID: {result.trace?.trace_id ?? "—"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <MarkdownRenderer content={result.answer} />
                <CitationPanel citations={result.citations} />
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={FlaskConical}
          title="No pipeline trace yet"
          description="Submit a question above to inspect all 9 live execution stages returned by the FastAPI backend."
        />
      )}
    </div>
  );
}
