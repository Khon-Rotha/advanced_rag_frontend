"use client";

import * as React from "react";
import { ArrowRight, Clock, Play, RefreshCcw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/states";
import { useConversations } from "@/hooks/use-chat";
import { chatService } from "@/services/chat.service";
import type { ChatResponse } from "@/lib/api/types";
import { formatMs } from "@/lib/utils/format";

export default function QueryRewritingPlaygroundPage() {
  const [contextPrompt, setContextPrompt] = React.useState(
    "Explain Retrieval-Augmented Generation."
  );
  const [followUp, setFollowUp] = React.useState("What are its advantages?");
  const [selectedConvId, setSelectedConvId] = React.useState<string>("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<ChatResponse | null>(null);

  const convsQuery = useConversations(30, 0);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUp.trim()) return;
    setLoading(true);
    setError(null);

    try {
      let conversationId = selectedConvId || null;

      // If no existing conversation is chosen, seed turn 1 with the user's prior context
      if (!conversationId && contextPrompt.trim()) {
        const turn1 = await chatService.send({
          question: contextPrompt.trim(),
          strategy: "hybrid",
          enable_reranking: false,
        });
        conversationId = turn1.conversation_id;
      }

      const turn2 = await chatService.send({
        question: followUp.trim(),
        conversation_id: conversationId,
        strategy: "hybrid",
        enable_reranking: false,
      });
      setResult(turn2);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Query rewriting test failed.";
      setError(msg);
      toast.error("Query rewriting failed", { description: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Query Rewriting Playground"
        description="Test how the backend QueryRewriter resolves ambiguous follow-up questions using conversation history."
      />

      <Card>
        <CardHeader>
          <CardTitle>Configure Follow-up Scenario</CardTitle>
          <CardDescription>
            Either pick an existing conversation or enter a prior turn to run a real 2-turn request
            against POST /api/v1/chat.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRun} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--slate-secondary)]">
                Use Existing Conversation (Optional)
              </label>
              <select
                value={selectedConvId}
                onChange={(e) => setSelectedConvId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[var(--input)] bg-[var(--card)] px-3 text-sm"
              >
                <option value="">Create fresh 2-turn test using prior context below</option>
                {(convsQuery.data?.items ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title || c.id}
                  </option>
                ))}
              </select>
            </div>

            {!selectedConvId ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--slate-secondary)]">
                  Turn 1 — Conversation Context
                </label>
                <Textarea
                  value={contextPrompt}
                  onChange={(e) => setContextPrompt(e.target.value)}
                  rows={2}
                  placeholder="e.g., Explain Retrieval-Augmented Generation."
                />
              </div>
            ) : null}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--slate-secondary)]">
                Turn 2 — Follow-up Question to Rewrite
              </label>
              <Textarea
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
                rows={2}
                placeholder='e.g., "What are its advantages?"'
              />
            </div>

            <Button type="submit" disabled={loading || !followUp.trim()}>
              <Play className="h-4 w-4" />
              {loading ? "Running Query Rewriter…" : "Test Query Rewriting"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error ? <ErrorState title="Execution error" message={error} /> : null}

      {result ? (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Original vs. Rewritten Query</CardTitle>
              <CardDescription>
                Backend rewrite status: {result.trace?.query_rewrite?.reason ?? "evaluated"}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={result.rewritten_query ? "default" : "secondary"}>
                {result.rewritten_query ? "Rewritten" : "Kept Standalone"}
              </Badge>
              <Badge variant="outline" className="font-mono">
                <Clock className="h-3 w-3" />
                {formatMs(result.trace?.latencies_ms?.total_ms)}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-11">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-4 md:col-span-5">
                <div className="text-xs font-medium text-[var(--muted-foreground)]">
                  Original Question
                </div>
                <p className="mt-1.5 text-sm font-medium text-[var(--slate-primary)]">
                  {result.question}
                </p>
              </div>
              <div className="flex justify-center md:col-span-1">
                <ArrowRight className="h-5 w-5 text-[var(--brand-primary)]" />
              </div>
              <div className="rounded-lg border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] p-4 md:col-span-5">
                <div className="text-xs font-medium text-[var(--brand-primary-hover)] dark:text-[var(--brand-primary)]">
                  Backend Rewritten Query
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[var(--slate-primary)]">
                  {result.rewritten_query ?? result.question}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={RefreshCcw}
          title="Ready to inspect query rewriting"
          description="Run the scenario above to compare the raw follow-up question against the rewritten standalone query returned by FastAPI."
        />
      )}
    </div>
  );
}
