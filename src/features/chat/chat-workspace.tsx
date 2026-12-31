"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  Clock,
  Layers,
  MessageSquare,
  Plus,
  RefreshCcw,
  RotateCcw,
  Send,
  Square,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Skeleton, Switch } from "@/components/ui/primitives";
import { CitationPanel } from "@/components/chat/citation-panel";
import { MarkdownRenderer } from "@/components/shared/markdown-renderer";
import { CopyButton, EmptyState, ErrorState } from "@/components/shared/states";
import { chatKeys, useConversationMessages, useConversations } from "@/hooks/use-chat";
import { useDocuments } from "@/hooks/use-documents";
import { chatService } from "@/services/chat.service";
import type {
  CitationSchema,
  PipelineTraceMetadata,
  RetrievalStrategyName,
} from "@/lib/api/types";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils/cn";
import { formatMs, formatRelativeDate, formatStrategyLabel } from "@/lib/utils/format";
import { parseAssistantResponse } from "@/lib/utils/parse-response";

interface LocalChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  rewritten_query?: string | null;
  strategy_used?: string | null;
  citations?: CitationSchema[];
  trace?: PipelineTraceMetadata;
  streaming?: boolean;
  error?: string;
}

const STRATEGIES: { value: RetrievalStrategyName; label: string }[] = [
  { value: "auto", label: "Auto Router" },
  { value: "hybrid", label: "Hybrid (RRF)" },
  { value: "hybrid_rerank", label: "Hybrid + Rerank" },
  { value: "basic", label: "Basic Vector" },
  { value: "keyword", label: "Keyword (FTS)" },
  { value: "hyde", label: "HyDE" },
  { value: "multi_hop", label: "Multi-hop" },
  { value: "iterative", label: "Iterative" },
];

export function ChatWorkspace() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { activeConversationId, setActiveConversationId } = useUIStore();

  const [strategy, setStrategy] = React.useState<RetrievalStrategyName>("auto");
  const [enableReranking, setEnableReranking] = React.useState(true);
  const [selectedDocId, setSelectedDocId] = React.useState<string>("");
  const [question, setQuestion] = React.useState("");
  const [messages, setMessages] = React.useState<LocalChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [highlightedCitations, setHighlightedCitations] = React.useState<
    Record<string, { num: number; signal: number }>
  >({});

  const abortRef = React.useRef<AbortController | null>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const isStreamingRef = React.useRef(false);
  const streamConvIdRef = React.useRef<string | null>(null);
  const streamEndedAtRef = React.useRef<number>(0);
  const prevConvIdRef = React.useRef<string | null>(activeConversationId);

  const convsQuery = useConversations(50, 0);
  const docsQuery = useDocuments({ limit: 100, status: "completed" });
  const msgsQuery = useConversationMessages(activeConversationId);

  // Sync ?conversation= query parameter
  React.useEffect(() => {
    const fromUrl = searchParams.get("conversation");
    if (fromUrl) {
      setActiveConversationId(fromUrl);
    }
  }, [searchParams, setActiveConversationId]);

  // Clear local messages only when the user actually switches conversations
  React.useEffect(() => {
    if (activeConversationId === prevConvIdRef.current) {
      return;
    }
    prevConvIdRef.current = activeConversationId;

    if (!activeConversationId) {
      if (!isStreamingRef.current) {
        setMessages([]);
      }
      return;
    }

    if (activeConversationId !== streamConvIdRef.current) {
      streamConvIdRef.current = null;
      streamEndedAtRef.current = 0;
      setMessages([]);
    }
  }, [activeConversationId]);

  // Hydrate messages from server without clobbering active or just-finished streams
  React.useEffect(() => {
    if (!activeConversationId || isStreaming || isStreamingRef.current || !msgsQuery.data) {
      return;
    }
    if (
      activeConversationId === streamConvIdRef.current &&
      (msgsQuery.isFetching || msgsQuery.dataUpdatedAt <= streamEndedAtRef.current)
    ) {
      return;
    }
    setMessages(
      msgsQuery.data
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          content: m.content,
          rewritten_query: m.rewritten_query,
          strategy_used: m.strategy_used,
          citations: m.citations ?? [],
          trace: m.trace_metadata ?? {},
        }))
    );
  }, [
    activeConversationId,
    msgsQuery.data,
    msgsQuery.dataUpdatedAt,
    msgsQuery.isFetching,
    isStreaming,
  ]);

  const lastMessageContent = messages[messages.length - 1]?.content ?? "";
  React.useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages.length, isStreaming, lastMessageContent]);

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    isStreamingRef.current = false;
    setIsStreaming(false);
  };

  const runPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;

    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now()}`;

    isStreamingRef.current = true;
    streamConvIdRef.current = activeConversationId;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: trimmed },
      {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        citations: [],
        streaming: true,
      },
    ]);
    setQuestion("");
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    let resolvedConversationId = activeConversationId;

    try {
      await chatService.stream(
        {
          question: trimmed,
          conversation_id: activeConversationId,
          strategy,
          enable_reranking: enableReranking,
          document_ids: selectedDocId ? [selectedDocId] : null,
        },
        {
          onMetadata: (meta) => {
            resolvedConversationId = meta.conversation_id;
            streamConvIdRef.current = meta.conversation_id;
            if (!activeConversationId) {
              setActiveConversationId(meta.conversation_id);
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      rewritten_query: meta.rewritten_query,
                      strategy_used: meta.strategy_used,
                    }
                  : m
              )
            );
          },
          onCitations: (citations) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, citations } : m))
            );
          },
          onToken: (delta) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: m.content + delta } : m
              )
            );
          },
          onDone: (done) => {
            resolvedConversationId = done.conversation_id;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      id: done.message_id || m.id,
                      strategy_used: done.strategy_used,
                      trace: done.trace,
                      streaming: false,
                    }
                  : m
              )
            );
          },
          onError: (err) => {
            toast.error("Generation error", { description: err.message });
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, streaming: false, error: err.message }
                  : m
              )
            );
          },
        },
        controller.signal
      );
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const msg = err instanceof Error ? err.message : "Failed to stream answer.";
        toast.error("Chat request failed", { description: msg });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, streaming: false, error: msg } : m
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, streaming: false } : m))
        );
      }
    } finally {
      streamEndedAtRef.current = Date.now();
      isStreamingRef.current = false;
      setIsStreaming(false);
      abortRef.current = null;
      queryClient.invalidateQueries({ queryKey: chatKeys.all });
      if (resolvedConversationId) {
        queryClient.invalidateQueries({
          queryKey: chatKeys.messages(resolvedConversationId),
        });
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runPrompt(question);
  };

  const lastUserQuestion = React.useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (m && m.role === "user") return m.content;
    }
    return null;
  }, [messages]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Conversation History Sidebar */}
      <Card className="flex flex-col lg:col-span-3 lg:h-[calc(100vh-8.5rem)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] p-3.5">
          <span className="text-sm font-semibold text-[var(--slate-primary)]">Conversations</span>
          <Button
            size="sm"
            variant="soft"
            onClick={() => {
              handleStopStreaming();
              streamConvIdRef.current = null;
              streamEndedAtRef.current = 0;
              setActiveConversationId(null);
              setMessages([]);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 max-h-56 lg:max-h-none">
          {convsQuery.isLoading ? (
            <div className="space-y-2 p-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : convsQuery.isError ? (
            <div className="p-2 text-xs text-[var(--destructive)]">
              Failed to load conversations.
            </div>
          ) : (convsQuery.data?.items ?? []).length === 0 ? (
            <div className="p-4 text-center text-xs text-[var(--muted-foreground)]">
              No saved conversations yet. Start asking questions on the right.
            </div>
          ) : (
            <ul className="space-y-1">
              {(convsQuery.data?.items ?? []).map((conv) => {
                const active = conv.id === activeConversationId;
                return (
                  <li key={conv.id}>
                    <button
                      type="button"
                      onClick={() => {
                        handleStopStreaming();
                        streamConvIdRef.current = null;
                        streamEndedAtRef.current = 0;
                        setActiveConversationId(conv.id);
                      }}
                      className={cn(
                        "w-full rounded-lg px-3 py-2 text-left transition-colors cursor-pointer",
                        active
                          ? "bg-[var(--brand-primary-soft)] text-[var(--brand-primary-hover)] dark:text-[var(--brand-primary)]"
                          : "text-[var(--foreground)] hover:bg-[var(--muted)]"
                      )}
                    >
                      <div className="truncate text-xs font-medium">
                        {conv.title || "Untitled conversation"}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                        {formatRelativeDate(conv.updated_at)}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Card>

      {/* Main Chat Panel */}
      <Card className="flex flex-col lg:col-span-9 lg:h-[calc(100vh-8.5rem)]">
        {/* Controls Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as RetrievalStrategyName)}
              aria-label="Retrieval strategy"
              className="h-8 rounded-lg border border-[var(--input)] bg-[var(--background)] px-2.5 text-xs font-medium text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
            >
              {STRATEGIES.map((s) => (
                <option key={s.value} value={s.value}>
                  Strategy: {s.label}
                </option>
              ))}
            </select>

            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              aria-label="Filter by document"
              className="h-8 max-w-[200px] rounded-lg border border-[var(--input)] bg-[var(--background)] px-2.5 text-xs text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
            >
              <option value="">All indexed documents</option>
              {(docsQuery.data?.items ?? []).map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title || doc.filename}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--slate-secondary)]">
              <Switch checked={enableReranking} onCheckedChange={setEnableReranking} />
              Rerank
            </label>
          </div>

          {lastUserQuestion && !isStreaming ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => runPrompt(lastUserQuestion)}
              title="Regenerate answer for the last question"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Regenerate
            </Button>
          ) : null}
        </div>

        {/* Messages Thread */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 min-h-[380px]">
          {msgsQuery.isLoading && activeConversationId && messages.length === 0 ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-2/3 ml-auto" />
              <Skeleton className="h-28 w-4/5" />
            </div>
          ) : msgsQuery.isError ? (
            <ErrorState
              title="Failed to load conversation messages"
              message={msgsQuery.error.message}
              onRetry={() => msgsQuery.refetch()}
            />
          ) : messages.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="Ask grounded questions across your documents"
              description="Answers stream in real time via Server-Sent Events (SSE) with inline citations, source chunks, strategy metadata, and latency telemetry."
              className="my-10"
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {[
                    "Summarize the main topics in the uploaded documents.",
                    "Compare RAG and fine-tuning and explain when to use each.",
                  ].map((example) => (
                    <Button
                      key={example}
                      variant="outline"
                      size="sm"
                      onClick={() => runPrompt(example)}
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                      {example}
                    </Button>
                  ))}
                </div>
              }
            />
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex flex-col",
                  msg.role === "user" ? "items-end" : "items-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-full rounded-xl px-4 py-3 sm:max-w-[88%]",
                    msg.role === "user"
                      ? "bg-[var(--brand-primary)] text-white"
                      : "w-full border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]"
                  )}
                >
                  {msg.role === "user" ? (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>
                  ) : (
                    <>
                      {/* Metadata Header Chips */}
                      {(msg.strategy_used ||
                        (msg.trace?.hops !== undefined && msg.trace.hops > 1) ||
                        msg.trace?.reranking_applied ||
                        msg.trace?.latencies_ms?.total_ms !== undefined ||
                        (msg.content && !msg.streaming)) ? (
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {msg.strategy_used ? (
                              <Badge variant="default">
                                <Layers className="h-3 w-3" />
                                {formatStrategyLabel(msg.strategy_used)}
                              </Badge>
                            ) : null}
                            {msg.trace?.hops && msg.trace.hops > 1 ? (
                              <Badge variant="amber">{msg.trace.hops} hops</Badge>
                            ) : null}
                            {msg.trace?.reranking_applied ? (
                              <Badge variant="secondary">Reranked</Badge>
                            ) : null}
                            {msg.trace?.latencies_ms?.total_ms !== undefined ? (
                              <Badge variant="outline" className="font-mono text-[11px]">
                                <Clock className="h-3 w-3" />
                                {formatMs(msg.trace.latencies_ms.total_ms)}
                              </Badge>
                            ) : null}
                          </div>
                          {msg.content && !msg.streaming ? (
                            <CopyButton
                              text={parseAssistantResponse(msg.content).answer || msg.content}
                              size="sm"
                              label="Copy"
                            />
                          ) : null}
                        </div>
                      ) : null}

                      {msg.rewritten_query ? (
                        <div className="mb-2.5 flex items-start gap-1.5 rounded-md bg-[var(--brand-primary-soft)] px-2.5 py-1.5 text-xs text-[var(--brand-primary-hover)] dark:text-[var(--brand-primary)]">
                          <RefreshCcw className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>
                            <strong>Rewritten query:</strong> {msg.rewritten_query}
                          </span>
                        </div>
                      ) : null}

                      {msg.error ? (
                        <div className="rounded-md bg-[var(--destructive-light)] p-2.5 text-xs text-[var(--destructive)]">
                          {msg.error}
                        </div>
                      ) : msg.content ? (
                        <MarkdownRenderer
                          content={msg.content}
                          citations={msg.citations}
                          streaming={Boolean(msg.streaming)}
                          onCitationClick={(num) =>
                            setHighlightedCitations((prev) => ({
                              ...prev,
                              [msg.id]: { num, signal: (prev[msg.id]?.signal ?? 0) + 1 },
                            }))
                          }
                        />
                      ) : msg.streaming ? (
                        <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                          <span className="h-2 w-2 animate-ping rounded-full bg-[var(--brand-primary)]" />
                          {msg.strategy_used
                            ? "Generating grounded answer…"
                            : "Searching documents & selecting strategy…"}
                        </div>
                      ) : null}

                      {msg.citations && msg.citations.length > 0 ? (
                        <CitationPanel
                          citations={msg.citations}
                          highlightedCitation={highlightedCitations[msg.id]?.num ?? null}
                          expandedSignal={highlightedCitations[msg.id]?.signal ?? 0}
                        />
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Prompt Composer */}
        <form onSubmit={handleSubmit} className="border-t border-[var(--border)] p-3.5">
          <div className="flex items-end gap-2">
            <Textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  runPrompt(question);
                }
              }}
              placeholder="Ask a question about your uploaded documents… (Enter to send, Shift+Enter for newline)"
              className="min-h-[44px] max-h-36 resize-none"
              disabled={isStreaming}
            />
            {isStreaming ? (
              <Button
                type="button"
                variant="destructive"
                onClick={handleStopStreaming}
                aria-label="Stop streaming"
              >
                <Square className="h-4 w-4" />
                Stop
              </Button>
            ) : (
              <Button type="submit" disabled={!question.trim()} aria-label="Send message">
                <Send className="h-4 w-4" />
                Send
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
