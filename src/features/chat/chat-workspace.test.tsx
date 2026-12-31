import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { create } from "zustand";
import { ChatWorkspace } from "@/features/chat/chat-workspace";
import type { StreamCallbacks } from "@/services/chat.service";

const streamMock = vi.fn();
const useConversationMessagesMock = vi.fn();

const mockUIStore = create<{
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
}>((set) => ({
  activeConversationId: null,
  setActiveConversationId: (id) => set({ activeConversationId: id }),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/stores/ui-store", () => ({
  useUIStore: () => mockUIStore(),
}));

vi.mock("@/hooks/use-chat", () => ({
  chatKeys: {
    all: ["conversations"] as const,
    messages: (id: string) => ["conversations", "messages", id] as const,
  },
  useConversations: () => ({
    data: { items: [], total: 0, limit: 50, offset: 0 },
    isLoading: false,
    isError: false,
  }),
  useConversationMessages: (id: string | null) => useConversationMessagesMock(id),
}));

vi.mock("@/hooks/use-documents", () => ({
  useDocuments: () => ({
    data: { items: [], total: 0, limit: 100, offset: 0 },
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/services/chat.service", () => ({
  chatService: {
    stream: (...args: unknown[]) => streamMock(...args),
  },
}));

function renderWorkspace() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ChatWorkspace />
    </QueryClientProvider>
  );
}

describe("ChatWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUIStore.setState({ activeConversationId: null });
    useConversationMessagesMock.mockReturnValue({
      data: undefined,
      dataUpdatedAt: 0,
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it("keeps the user question visible and shows processing state in a new conversation", async () => {
    streamMock.mockImplementation(() => new Promise(() => {}));

    renderWorkspace();

    const input = screen.getByPlaceholderText(/Ask a question about your uploaded documents/i);
    fireEvent.change(input, { target: { value: "What are the main findings?" } });
    fireEvent.click(screen.getByRole("button", { name: /Send message/i }));

    expect(await screen.findByText("What are the main findings?")).toBeInTheDocument();
    expect(screen.getByText(/Searching documents & selecting strategy/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/Ask grounded questions across your documents/i)
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Stop streaming/i })).toBeInTheDocument();
  });

  it("streams tokens after metadata sets a new conversation id and retains the answer after done", async () => {
    let capturedCallbacks: StreamCallbacks | null = null;
    let resolveStream: (() => void) | null = null;

    streamMock.mockImplementation((_req: unknown, callbacks: StreamCallbacks) => {
      capturedCallbacks = callbacks;
      return new Promise<void>((resolve) => {
        resolveStream = resolve;
      });
    });

    renderWorkspace();

    fireEvent.click(
      screen.getByRole("button", { name: /Summarize the main topics in the uploaded documents\./i })
    );

    expect(
      await screen.findByText("Summarize the main topics in the uploaded documents.")
    ).toBeInTheDocument();

    act(() => {
      capturedCallbacks?.onMetadata?.({
        conversation_id: "conv-123",
        rewritten_query: null,
        strategy_used: "hybrid",
        hops: 1,
      });
    });

    expect(await screen.findByText(/Generating grounded answer/i)).toBeInTheDocument();

    act(() => {
      capturedCallbacks?.onToken?.("RAG combines ");
      capturedCallbacks?.onToken?.("retrieval and generation [1].");
    });

    expect(screen.getByText(/RAG combines retrieval and generation/)).toBeInTheDocument();

    await act(async () => {
      capturedCallbacks?.onDone?.({
        conversation_id: "conv-123",
        message_id: "msg-456",
        strategy_used: "hybrid",
        insufficient_context: false,
        trace: { hops: 1, latencies_ms: { total_ms: 420 } },
      });
      resolveStream?.();
    });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Send message/i })).toBeInTheDocument();
    });
    expect(
      screen.getByText("Summarize the main topics in the uploaded documents.")
    ).toBeInTheDocument();
    expect(screen.getByText(/RAG combines retrieval and generation/)).toBeInTheDocument();
  });

  it("keeps the user question visible when stopped before metadata arrives", async () => {
    let capturedSignal: AbortSignal | undefined;

    streamMock.mockImplementation(
      (_req: unknown, _callbacks: StreamCallbacks, signal?: AbortSignal) => {
        capturedSignal = signal;
        return new Promise<void>((_resolve, reject) => {
          signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      }
    );

    renderWorkspace();

    const input = screen.getByPlaceholderText(/Ask a question about your uploaded documents/i);
    fireEvent.change(input, { target: { value: "Explain hybrid search" } });
    fireEvent.click(screen.getByRole("button", { name: /Send message/i }));

    expect(await screen.findByText("Explain hybrid search")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Stop streaming/i }));

    expect(capturedSignal?.aborted).toBe(true);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Send message/i })).toBeInTheDocument();
    });
    expect(screen.getByText("Explain hybrid search")).toBeInTheDocument();
  });

  it("collapses reasoning blocks, opens citations on inline pill click, and copies only the clean answer", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    let capturedCallbacks: StreamCallbacks | null = null;
    streamMock.mockImplementation((_req: unknown, callbacks: StreamCallbacks) => {
      capturedCallbacks = callbacks;
      return Promise.resolve();
    });

    renderWorkspace();

    const input = screen.getByPlaceholderText(/Ask a question about your uploaded documents/i);
    fireEvent.change(input, { target: { value: "What are the types of blockchain?" } });
    fireEvent.click(screen.getByRole("button", { name: /Send message/i }));

    await waitFor(() => expect(capturedCallbacks).not.toBeNull());

    await act(async () => {
      capturedCallbacks?.onMetadata?.({
        conversation_id: "conv-bc",
        rewritten_query: null,
        strategy_used: "hybrid",
        hops: 1,
      });
      capturedCallbacks?.onCitations?.([
        {
          citation_number: 4,
          chunk_id: "chunk-4",
          document_id: "doc-1",
          document_filename: "blockchain.pdf",
          document_title: "Blockchain Fundamentals",
          page_number: 7,
          chunk_index: 3,
          snippet: "The four main types are Public, Private, Consortium, and Hybrid.",
          score: 0.92,
          rerank_score: null,
        },
      ]);
      capturedCallbacks?.onToken?.(
        "Let me analyze the retrieved context.\n</think>\n\nThere are four main types of blockchain [4]."
      );
      capturedCallbacks?.onDone?.({
        conversation_id: "conv-bc",
        message_id: "msg-bc",
        strategy_used: "hybrid",
        insufficient_context: false,
        trace: { hops: 1, latencies_ms: { total_ms: 300 } },
      });
    });

    // Reasoning is collapsed by default
    expect(screen.getByText(/Thought Process/i)).toBeInTheDocument();
    expect(screen.queryByText(/Let me analyze the retrieved context/i)).not.toBeInTheDocument();

    // Clean answer is shown with clickable citation pill [4]
    expect(screen.getByText(/There are four main types of blockchain/)).toBeInTheDocument();
    const pill = screen.getByRole("button", { name: /Source \[4\]: Blockchain Fundamentals/i });
    fireEvent.click(pill);

    // Clicking pill expands CitationPanel and displays snippet
    expect(
      await screen.findByText(/The four main types are Public, Private, Consortium, and Hybrid\./i)
    ).toBeInTheDocument();

    // Copy button copies only the clean answer without reasoning
    fireEvent.click(screen.getByRole("button", { name: /^Copy$/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        "There are four main types of blockchain [4]."
      );
    });
  });
});
