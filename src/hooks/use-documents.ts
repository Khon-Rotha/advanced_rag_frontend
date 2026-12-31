import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ApiClientError } from "@/lib/api/client";
import {
  documentsService,
  type ListDocumentsParams,
  type UploadDocumentOptions,
} from "@/services/documents.service";

export const documentKeys = {
  all: ["documents"] as const,
  list: (params: ListDocumentsParams) => ["documents", "list", params] as const,
  detail: (id: string) => ["documents", "detail", id] as const,
};

export function useDocuments(params: ListDocumentsParams = { limit: 100, offset: 0 }) {
  return useQuery({
    queryKey: documentKeys.list(params),
    queryFn: () => documentsService.list(params),
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      const hasInFlight = items.some(
        (doc) => doc.status === "pending" || doc.status === "processing"
      );
      return hasInFlight ? 3_000 : false;
    },
  });
}

export function useDocumentDetail(documentId: string | null) {
  return useQuery({
    queryKey: documentKeys.detail(documentId ?? ""),
    queryFn: () => documentsService.getById(documentId!),
    enabled: Boolean(documentId),
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, options }: { file: File; options?: UploadDocumentOptions }) =>
      documentsService.upload(file, options),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: documentKeys.all });
      if (res.duplicate_detected) {
        toast.info("Duplicate detected", { description: res.message });
      } else {
        toast.success("Document uploaded", { description: res.message });
      }
    },
    onError: (err: ApiClientError) => {
      toast.error("Upload failed", { description: err.message });
    },
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (documentId: string) => documentsService.remove(documentId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: documentKeys.all });
      toast.success("Document deleted", { description: res.message });
    },
    onError: (err: ApiClientError) => {
      toast.error("Delete failed", { description: err.message });
    },
  });
}

export function useReprocessDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ documentId, processSync }: { documentId: string; processSync?: boolean }) =>
      documentsService.reprocess(documentId, processSync),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: documentKeys.all });
      toast.success("Document reprocessing started", { description: res.message });
    },
    onError: (err: ApiClientError) => {
      toast.error("Reprocess failed", { description: err.message });
    },
  });
}
