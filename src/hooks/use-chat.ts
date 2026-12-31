import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ApiClientError } from "@/lib/api/client";
import { chatService } from "@/services/chat.service";
import type { ChatRequest } from "@/lib/api/types";

export const chatKeys = {
  all: ["conversations"] as const,
  list: (limit: number, offset: number) => ["conversations", "list", { limit, offset }] as const,
  detail: (id: string) => ["conversations", "detail", id] as const,
  messages: (id: string) => ["conversations", "messages", id] as const,
};

export function useConversations(limit = 50, offset = 0) {
  return useQuery({
    queryKey: chatKeys.list(limit, offset),
    queryFn: () => chatService.listConversations(limit, offset),
  });
}

export function useConversationMessages(conversationId: string | null) {
  return useQuery({
    queryKey: chatKeys.messages(conversationId ?? ""),
    queryFn: () => chatService.getMessages(conversationId!),
    enabled: Boolean(conversationId),
  });
}

export function useSendChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ request, signal }: { request: ChatRequest; signal?: AbortSignal }) =>
      chatService.send(request, signal),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: chatKeys.all });
      queryClient.invalidateQueries({ queryKey: chatKeys.messages(res.conversation_id) });
    },
    onError: (err: ApiClientError) => {
      toast.error("Request failed", { description: err.message });
    },
  });
}
