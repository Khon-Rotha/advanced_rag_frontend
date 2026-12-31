import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  DocumentDeleteResponse,
  DocumentListResponse,
  DocumentResponse,
  DocumentUploadResponse,
} from "@/lib/api/types";

export interface ListDocumentsParams {
  limit?: number;
  offset?: number;
  status?: string;
  file_type?: string;
}

export interface UploadDocumentOptions {
  processSync?: boolean;
  forceDuplicate?: boolean;
  onUploadProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export const documentsService = {
  async list(params: ListDocumentsParams = {}): Promise<DocumentListResponse> {
    const { data } = await apiClient.get<DocumentListResponse>(API_ENDPOINTS.documents, {
      params,
    });
    return data;
  },

  async getById(documentId: string): Promise<DocumentResponse> {
    const { data } = await apiClient.get<DocumentResponse>(API_ENDPOINTS.documentById(documentId));
    return data;
  },

  async upload(file: File, options: UploadDocumentOptions = {}): Promise<DocumentUploadResponse> {
    const formData = new FormData();
    formData.append("file", file);

    const { data } = await apiClient.post<DocumentUploadResponse>(
      API_ENDPOINTS.documentUpload,
      formData,
      {
        params: {
          process_sync: options.processSync ?? false,
          force_duplicate: options.forceDuplicate ?? false,
        },
        signal: options.signal,
        onUploadProgress: (evt) => {
          if (evt.total && options.onUploadProgress) {
            options.onUploadProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
      }
    );
    return data;
  },

  async remove(documentId: string): Promise<DocumentDeleteResponse> {
    const { data } = await apiClient.delete<DocumentDeleteResponse>(
      API_ENDPOINTS.documentById(documentId)
    );
    return data;
  },

  async reprocess(documentId: string, processSync = false): Promise<DocumentUploadResponse> {
    const { data } = await apiClient.post<DocumentUploadResponse>(
      API_ENDPOINTS.documentReprocess(documentId),
      null,
      {
        params: { process_sync: processSync },
      }
    );
    return data;
  },
};
