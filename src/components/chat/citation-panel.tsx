"use client";

import * as React from "react";
import { BookOpen, ChevronDown, ChevronUp, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CitationSchema } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { formatScore } from "@/lib/utils/format";

export function CitationPanel({
  citations,
  highlightedCitation = null,
  expandedSignal = 0,
}: {
  citations: CitationSchema[];
  highlightedCitation?: number | null;
  expandedSignal?: number;
}) {
  const [expanded, setExpanded] = React.useState(false);

  React.useEffect(() => {
    if (highlightedCitation !== null && expandedSignal > 0) {
      setExpanded(true);
    }
  }, [highlightedCitation, expandedSignal]);

  if (!citations || citations.length === 0) {
    return null;
  }

  return (
    <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--background)]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium text-[var(--slate-primary)] hover:bg-[var(--muted)]/50 cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <BookOpen className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
          Sources & Citations ({citations.length})
        </span>
        {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {!expanded ? (
        <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] px-3 py-2">
          {citations.map((c) => (
            <button
              key={`${c.chunk_id}-${c.citation_number}`}
              type="button"
              onClick={() => setExpanded(true)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--card)] px-2 py-0.5 text-[11px] text-[var(--slate-secondary)] hover:border-[var(--brand-primary)] cursor-pointer",
                highlightedCitation === c.citation_number &&
                  "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/30"
              )}
            >
              <span className="font-semibold text-[var(--brand-primary)]">
                [{c.citation_number}]
              </span>
              <span className="max-w-[160px] truncate">{c.document_filename}</span>
              {c.page_number !== null ? (
                <span className="text-[var(--muted-foreground)]">p.{c.page_number}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
          {citations.map((c) => (
            <div
              key={`${c.chunk_id}-${c.citation_number}`}
              className={cn(
                "p-3 text-xs transition-colors",
                highlightedCitation === c.citation_number &&
                  "ring-1 ring-inset ring-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/30"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-medium text-[var(--slate-primary)]">
                  <Badge variant="default">[{c.citation_number}]</Badge>
                  <FileText className="h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                  <span>{c.document_title || c.document_filename}</span>
                  {c.page_number !== null ? (
                    <span className="text-[var(--muted-foreground)]">· Page {c.page_number}</span>
                  ) : null}
                  <span className="text-[var(--muted-foreground)]">· Chunk #{c.chunk_index}</span>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[11px]">
                  <Badge variant="secondary">Score: {formatScore(c.score, 4)}</Badge>
                  {c.rerank_score !== null ? (
                    <Badge variant="amber">Rerank: {formatScore(c.rerank_score, 3)}</Badge>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 rounded-md bg-[var(--card)] p-2.5 leading-relaxed text-[var(--muted-foreground)] border border-[var(--border)]">
                {c.snippet}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
