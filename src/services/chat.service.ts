import { API_BASE_URL, ApiClientError, apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  ChatRequest,
  ChatResponse,
  CitationSchema,
  ConversationDetailResponse,
  ConversationListResponse,
  MessageResponse,
  PipelineTraceMetadata,
} from "@/lib/api/types";

export interface StreamMetadataEvent {
  conversation_id: string;
  rewritten_query: string | null;
  strategy_used: string;
  hops: number;
}

export interface StreamDoneEvent {
  conversation_id: string;
  message_id: string;
  strategy_used: string;
  insufficient_context: boolean;
  trace: PipelineTraceMetadata;
}

export interface StreamCallbacks {
  onMetadata?: (data: StreamMetadataEvent) => void;
  onCitations?: (citations: CitationSchema[]) => void;
  onToken?: (delta: string) => void;
  onDone?: (data: StreamDoneEvent) => void;
  onError?: (error: { code: string; message: string }) => void;
}

export function parseSseBlock(block: string): { event: string; data: string } | null {
  const lines = block.split(/\r?\n/);
  let event = "message";
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }
  if (dataLines.length === 0) return null;
  return { event, data: dataLines.join("\n") };
}

export const chatService = {
  async send(request: ChatRequest, signal?: AbortSignal): Promise<ChatResponse> {
    const { data } = await apiClient.post<ChatResponse>(API_ENDPOINTS.chat, request, { signal });
    return data;
  },

  async stream(
    request: ChatRequest,
    callbacks: StreamCallbacks,
    signal?: AbortSignal
  ): Promise<void> {
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.chatStream}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(request),
      signal,
    });

    if (!response.ok) {
      let message = `Streaming request failed (${response.status})`;
      let code = "stream_http_error";
      try {
        const json = await response.json();
        if (json?.error?.message) message = json.error.message;
        if (json?.error?.code) code = json.error.code;
      } catch {
        // Ignore JSON parse errors on non-JSON error responses
      }
      throw new ApiClientError(message, response.status, code);
    }

    if (!response.body) {
      throw new ApiClientError("Streaming response body is empty.", 500, "empty_stream");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        if (!frame.trim()) continue;
        const parsed = parseSseBlock(frame);
        if (!parsed) continue;

        let payload: Record<string, unknown>;
        try {
          payload = JSON.parse(parsed.data) as Record<string, unknown>;
        } catch {
          continue;
        }

        if (parsed.event === "metadata") {
          callbacks.onMetadata?.(payload as unknown as StreamMetadataEvent);
        } else if (parsed.event === "citations") {
          callbacks.onCitations?.((payload.citations as CitationSchema[]) ?? []);
        } else if (parsed.event === "token") {
          callbacks.onToken?.(String(payload.delta ?? ""));
        } else if (parsed.event === "done") {
          callbacks.onDone?.(payload as unknown as StreamDoneEvent);
        } else if (parsed.event === "error") {
          callbacks.onError?.({
            code: String(payload.code ?? "stream_error"),
            message: String(payload.message ?? "Streaming failed"),
          });
        }
      }
    }
  },

  async listConversations(limit = 50, offset = 0): Promise<ConversationListResponse> {
    const { data } = await apiClient.get<ConversationListResponse>(API_ENDPOINTS.conversations, {
      params: { limit, offset },
    });
    return data;
  },

  async getConversation(conversationId: string): Promise<ConversationDetailResponse> {
    const { data } = await apiClient.get<ConversationDetailResponse>(
      API_ENDPOINTS.conversationById(conversationId)
    );
    return data;
  },

  async getMessages(conversationId: string, limit = 100, offset = 0): Promise<MessageResponse[]> {
    const { data } = await apiClient.get<MessageResponse[]>(
      API_ENDPOINTS.conversationMessages(conversationId),
      { params: { limit, offset } }
    );
    return data;
  },
};
