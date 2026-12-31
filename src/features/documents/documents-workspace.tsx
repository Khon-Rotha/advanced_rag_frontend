"use client";

import * as React from "react";
import {
  AlertTriangle,
  Eye,
  FileText,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Skeleton,
  Switch,
} from "@/components/ui/primitives";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/states";
import {
  useDeleteDocument,
  useDocuments,
  useReprocessDocument,
  useUploadDocument,
} from "@/hooks/use-documents";
import type { DocumentResponse } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { formatBytes, formatRelativeDate } from "@/lib/utils/format";

const ACCEPTED_EXT = ".pdf,.docx,.txt,.md,.markdown";

function statusBadge(status: string) {
  switch (status) {
    case "completed":
      return <Badge variant="default">Completed</Badge>;
    case "processing":
      return <Badge variant="amber">Processing</Badge>;
    case "pending":
      return <Badge variant="secondary">Pending</Badge>;
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

export function DocumentsWorkspace() {
  const [searchTerm, setSearchTerm] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("");
  const [processSync, setProcessSync] = React.useState(true);
  const [dragActive, setDragActive] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);
  const [uploadingFileName, setUploadingFileName] = React.useState<string | null>(null);

  const [selectedDoc, setSelectedDoc] = React.useState<DocumentResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<DocumentResponse | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const docsQuery = useDocuments({
    limit: 100,
    offset: 0,
    status: statusFilter || undefined,
    file_type: typeFilter || undefined,
  });

  const uploadMutation = useUploadDocument();
  const deleteMutation = useDeleteDocument();
  const reprocessMutation = useReprocessDocument();

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      setUploadingFileName(file.name);
      setUploadProgress(0);
      try {
        await uploadMutation.mutateAsync({
          file,
          options: {
            processSync,
            onUploadProgress: (pct) => setUploadProgress(pct),
          },
        });
      } catch {
        // Error toast handled in mutation
      } finally {
        setUploadingFileName(null);
        setUploadProgress(null);
      }
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const filteredDocs = React.useMemo(() => {
    const items = docsQuery.data?.items ?? [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (doc) =>
        doc.filename.toLowerCase().includes(q) ||
        (doc.title ?? "").toLowerCase().includes(q) ||
        doc.file_type.toLowerCase().includes(q)
    );
  }, [docsQuery.data?.items, searchTerm]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Document Management"
        description="Upload, inspect, reprocess, and manage PDF, DOCX, TXT, and Markdown documents indexed in PostgreSQL."
        actions={
          <Button variant="outline" size="sm" onClick={() => docsQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      {/* Drag & Drop Upload Zone */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Upload Documents</CardTitle>
            <CardDescription>
              Supported formats: PDF, DOCX, TXT, Markdown (SHA-256 duplicate protection enabled)
            </CardDescription>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--slate-secondary)]">
            <Switch checked={processSync} onCheckedChange={setProcessSync} />
            Wait for indexing (process_sync)
          </label>
        </CardHeader>
        <CardContent>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={cn(
              "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
              dragActive
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]"
                : "border-[var(--border)] bg-[var(--background)] hover:border-[var(--brand-primary)]/60"
            )}
          >
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-primary-light)] text-[var(--brand-primary)]">
              <Upload className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-[var(--slate-primary)]">
              Drag and drop documents here, or browse from your computer
            </p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              PDF, DOCX, TXT, MD · Extracted, cleaned, chunked, and embedded via Ollama
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXT}
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <Button
              type="button"
              size="sm"
              className="mt-4"
              disabled={uploadMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadMutation.isPending ? "Uploading…" : "Select Files"}
            </Button>
          </div>

          {uploadingFileName !== null ? (
            <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="truncate text-[var(--slate-primary)]">
                  {uploadingFileName} {processSync ? "(uploading & indexing…)" : "(uploading…)"}
                </span>
                <span className="text-[var(--brand-primary)]">{uploadProgress ?? 0}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                <div
                  className="h-full bg-[var(--brand-primary)] transition-all"
                  style={{ width: `${uploadProgress ?? 10}%` }}
                />
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Filters & Document Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle>Indexed Knowledge Base ({docsQuery.data?.total ?? 0})</CardTitle>
              <CardDescription>Search and filter uploaded documents by type or status</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--muted-foreground)]" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search filename or title…"
                  className="pl-8"
                  aria-label="Search documents"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                aria-label="Filter by file type"
                className="h-9 rounded-lg border border-[var(--input)] bg-[var(--card)] px-2.5 text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
              >
                <option value="">All types</option>
                <option value="pdf">PDF</option>
                <option value="docx">DOCX</option>
                <option value="txt">TXT</option>
                <option value="md">Markdown</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by processing status"
                className="h-9 rounded-lg border border-[var(--input)] bg-[var(--card)] px-2.5 text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
              >
                <option value="">All statuses</option>
                <option value="completed">Completed</option>
                <option value="processing">Processing</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {docsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : docsQuery.isError ? (
            <ErrorState
              title="Failed to load documents"
              message={docsQuery.error.message}
              onRetry={() => docsQuery.refetch()}
            />
          ) : filteredDocs.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No matching documents"
              description={
                docsQuery.data?.total === 0
                  ? "Upload your first PDF, DOCX, TXT, or Markdown file above to start indexing."
                  : "Adjust your search or status/type filters to see uploaded documents."
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                    <th className="pb-2.5 font-medium">Document</th>
                    <th className="pb-2.5 font-medium">Type</th>
                    <th className="pb-2.5 font-medium">Size</th>
                    <th className="pb-2.5 font-medium">Pages</th>
                    <th className="pb-2.5 font-medium">Chunks</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 font-medium">Updated</th>
                    <th className="pb-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredDocs.map((doc) => (
                    <tr key={doc.id} className="hover:bg-[var(--muted)]/35">
                      <td className="py-3 pr-3">
                        <div className="font-medium text-[var(--slate-primary)]">
                          {doc.title || doc.filename}
                        </div>
                        <div className="text-xs text-[var(--muted-foreground)]">{doc.filename}</div>
                        {doc.error_message ? (
                          <div className="mt-1 flex items-center gap-1 text-xs text-[var(--destructive)]">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span className="truncate max-w-xs">{doc.error_message}</span>
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs uppercase text-[var(--muted-foreground)]">
                        {doc.file_type}
                      </td>
                      <td className="py-3 pr-3 text-xs text-[var(--muted-foreground)]">
                        {formatBytes(doc.file_size)}
                      </td>
                      <td className="py-3 pr-3 text-xs">{doc.page_count ?? "—"}</td>
                      <td className="py-3 pr-3 text-xs font-medium">{doc.chunk_count}</td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-col gap-1">
                          {statusBadge(doc.status)}
                          {doc.latest_job?.stage && doc.status !== "completed" ? (
                            <span className="text-[11px] text-[var(--muted-foreground)]">
                              Stage: {doc.latest_job.stage}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-xs text-[var(--muted-foreground)]">
                        {formatRelativeDate(doc.updated_at)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Inspect ${doc.filename}`}
                            onClick={() => setSelectedDoc(doc)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Reprocess ${doc.filename}`}
                            disabled={reprocessMutation.isPending}
                            onClick={() =>
                              reprocessMutation.mutate({
                                documentId: doc.id,
                                processSync,
                              })
                            }
                          >
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${doc.filename}`}
                            className="text-[var(--destructive)] hover:bg-[var(--destructive-light)]"
                            onClick={() => setDeleteTarget(doc)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Document Details Modal */}
      <Dialog open={Boolean(selectedDoc)} onOpenChange={(open) => !open && setSelectedDoc(null)}>
        <DialogContent className="max-w-xl">
          {selectedDoc ? (
            <>
              <DialogHeader>
                <DialogTitle>{selectedDoc.title || selectedDoc.filename}</DialogTitle>
                <DialogDescription>Document metadata & latest ingestion job</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3 text-xs">
                  <div>
                    <span className="text-[var(--muted-foreground)]">Document ID</span>
                    <p className="mt-0.5 break-all font-mono">{selectedDoc.id}</p>
                  </div>
                  <div>
                    <span className="text-[var(--muted-foreground)]">Status</span>
                    <div className="mt-0.5">{statusBadge(selectedDoc.status)}</div>
                  </div>
                  <div>
                    <span className="text-[var(--muted-foreground)]">Filename</span>
                    <p className="mt-0.5 font-medium">{selectedDoc.filename}</p>
                  </div>
                  <div>
                    <span className="text-[var(--muted-foreground)]">Chunks / Pages</span>
                    <p className="mt-0.5 font-medium">
                      {selectedDoc.chunk_count} chunks · {selectedDoc.page_count ?? "—"} pages
                    </p>
                  </div>
                  <div>
                    <span className="text-[var(--muted-foreground)]">Author</span>
                    <p className="mt-0.5">{selectedDoc.author || "—"}</p>
                  </div>
                  <div>
                    <span className="text-[var(--muted-foreground)]">SHA-256 Hash</span>
                    <p className="mt-0.5 truncate font-mono">{selectedDoc.content_hash}</p>
                  </div>
                </div>

                {selectedDoc.error_message ? (
                  <div className="rounded-lg border border-[var(--destructive)]/30 bg-[var(--destructive-light)]/50 p-3 text-xs text-[var(--destructive)]">
                    <strong>Processing Error:</strong> {selectedDoc.error_message}
                  </div>
                ) : null}

                {selectedDoc.latest_job ? (
                  <div className="rounded-lg border border-[var(--border)] p-3 text-xs">
                    <div className="font-semibold text-[var(--slate-primary)]">
                      Latest Ingestion Job
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[var(--muted-foreground)]">
                      <div>Status: {selectedDoc.latest_job.status}</div>
                      <div>Stage: {selectedDoc.latest_job.stage ?? "—"}</div>
                      <div>
                        Progress: {selectedDoc.latest_job.processed_chunks}/
                        {selectedDoc.latest_job.total_chunks} chunks
                      </div>
                      <div>Task ID: {selectedDoc.latest_job.task_id ?? "sync"}</div>
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Document?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{deleteTarget?.filename}</strong>, its stored file,
              and all {deleteTarget?.chunk_count ?? 0} indexed chunks from PostgreSQL.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={async () => {
                if (!deleteTarget) return;
                try {
                  await deleteMutation.mutateAsync(deleteTarget.id);
                  setDeleteTarget(null);
                } catch {
                  // Handled by deleteMutation toast
                }
              }}
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete Document"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
