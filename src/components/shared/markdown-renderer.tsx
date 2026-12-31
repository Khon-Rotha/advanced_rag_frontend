"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { codeToHtml } from "shiki";
import { useTheme } from "next-themes";
import { Brain, ChevronDown, ChevronUp } from "lucide-react";
import { CopyButton } from "@/components/shared/states";
import type { CitationSchema } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { parseAssistantResponse } from "@/lib/utils/parse-response";

const INLINE_CITATION_RE = /(\[\d+\])/g;

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function renderInlineCitations(
  children: React.ReactNode,
  citations?: CitationSchema[],
  onCitationClick?: (citationNumber: number) => void
): React.ReactNode {
  return React.Children.map(children, (child, idx) => {
    if (typeof child === "string") {
      const parts = child.split(INLINE_CITATION_RE);
      if (parts.length === 1) return child;
      return parts.map((part, partIdx) => {
        const match = /^\[(\d+)\]$/.exec(part);
        if (!match) return part;
        const num = Number(match[1]);
        const matched = citations?.find((c) => c.citation_number === num);
        const tooltip = matched
          ? `Source [${num}]: ${matched.document_title || matched.document_filename}${
              matched.page_number !== null ? ` (p.${matched.page_number})` : ""
            }`
          : `Source [${num}]`;

        return (
          <button
            key={`cit-${idx}-${partIdx}`}
            type="button"
            title={tooltip}
            aria-label={tooltip}
            onClick={() => onCitationClick?.(num)}
            className={cn(
              "inline-flex items-center rounded bg-[var(--brand-primary-soft)] px-1.5 py-0.5 mx-0.5 text-[11px] font-semibold text-[var(--brand-primary)] transition-colors align-baseline",
              onCitationClick
                ? "hover:bg-[var(--brand-primary)] hover:text-white cursor-pointer"
                : "cursor-default"
            )}
          >
            {part}
          </button>
        );
      });
    }

    if (React.isValidElement<{ children?: React.ReactNode }>(child)) {
      if (child.type === "code" || child.type === "pre") {
        return child;
      }
      if (child.props.children !== undefined) {
        return React.cloneElement(
          child,
          undefined,
          renderInlineCitations(child.props.children, citations, onCitationClick)
        );
      }
    }

    return child;
  });
}

function ThoughtProcessAccordion({
  thinking,
  isThinking,
}: {
  thinking: string | null;
  isThinking: boolean;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const words = thinking ? countWords(thinking) : 0;

  return (
    <div className="mb-3 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--muted)]/40">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)]/70 cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <Brain
            className={cn(
              "h-3.5 w-3.5 text-[var(--brand-primary)]",
              isThinking && "animate-pulse"
            )}
          />
          {isThinking ? (
            <span>Thinking…</span>
          ) : (
            <span>
              Thought Process
              {words > 0 ? (
                <span className="font-normal text-[var(--subtle-foreground)]">
                  {" "}
                  · {words} {words === 1 ? "word" : "words"}
                </span>
              ) : null}
            </span>
          )}
        </span>
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
        )}
      </button>

      {expanded && thinking ? (
        <div className="max-h-60 overflow-y-auto border-t border-[var(--border)] px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap text-[var(--muted-foreground)]">
          {thinking}
        </div>
      ) : null}
    </div>
  );
}

function HighlightedCodeBlock({ code, language }: { code: string; language: string }) {
  const { resolvedTheme } = useTheme();
  const [html, setHtml] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    const lang = language || "text";
    const theme = resolvedTheme === "dark" ? "github-dark" : "github-light";

    codeToHtml(code, { lang, theme })
      .then((rendered) => {
        if (active) setHtml(rendered);
      })
      .catch(() => {
        codeToHtml(code, { lang: "text", theme })
          .then((fallback) => {
            if (active) setHtml(fallback);
          })
          .catch(() => {
            if (active) setHtml(null);
          });
      });

    return () => {
      active = false;
    };
  }, [code, language, resolvedTheme]);

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--muted)]/40">
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--muted)]/70 px-3 py-1.5">
        <span className="font-mono text-xs text-[var(--muted-foreground)]">
          {language || "code"}
        </span>
        <CopyButton text={code} size="sm" label="Copy code" className="h-6 px-2 text-xs" />
      </div>
      {html ? (
        <div
          className="overflow-x-auto p-3 text-xs leading-relaxed [&>pre]:!bg-transparent [&>pre]:!m-0 [&>pre]:!p-0"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-[var(--foreground)]">
          <code>{code}</code>
        </pre>
      )}
    </div>
  );
}

export function MarkdownRenderer({
  content,
  className,
  citations,
  streaming = false,
  onCitationClick,
}: {
  content: string;
  className?: string;
  citations?: CitationSchema[];
  streaming?: boolean;
  onCitationClick?: (citationNumber: number) => void;
}) {
  const { thinking, answer, isThinking } = React.useMemo(
    () => parseAssistantResponse(content, streaming),
    [content, streaming]
  );

  return (
    <div
      className={cn(
        "prose-rag text-sm leading-relaxed text-[var(--foreground)] space-y-2.5",
        className
      )}
    >
      {thinking !== null || isThinking ? (
        <ThoughtProcessAccordion thinking={thinking} isThinking={isThinking} />
      ) : null}

      {answer ? (
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            h1: ({ children }) => (
              <h3 className="text-base font-semibold text-[var(--slate-primary)] pt-2">
                {children}
              </h3>
            ),
            h2: ({ children }) => (
              <h4 className="text-sm font-semibold text-[var(--slate-primary)] pt-1.5">
                {children}
              </h4>
            ),
            h3: ({ children }) => (
              <h5 className="text-sm font-medium text-[var(--slate-primary)] pt-1">
                {children}
              </h5>
            ),
            p: ({ children }) => (
              <p className="leading-relaxed">
                {renderInlineCitations(children, citations, onCitationClick)}
              </p>
            ),
            strong: ({ children }) => (
              <strong className="font-semibold text-[var(--slate-primary)]">
                {children}
              </strong>
            ),
            ul: ({ children }) => <ul className="list-disc space-y-1.5 pl-5">{children}</ul>,
            ol: ({ children }) => <ol className="list-decimal space-y-1.5 pl-5">{children}</ol>,
            li: ({ children }) => (
              <li className="leading-relaxed">
                {renderInlineCitations(children, citations, onCitationClick)}
              </li>
            ),
            blockquote: ({ children }) => (
              <blockquote className="border-l-2 border-[var(--brand-primary)] pl-3 text-[var(--muted-foreground)] italic">
                {renderInlineCitations(children, citations, onCitationClick)}
              </blockquote>
            ),
            table: ({ children }) => (
              <div className="my-2 overflow-x-auto rounded-lg border border-[var(--border)]">
                <table className="w-full border-collapse text-left text-xs">{children}</table>
              </div>
            ),
            th: ({ children }) => (
              <th className="border-b border-[var(--border)] bg-[var(--muted)] px-3 py-2 font-medium text-[var(--slate-primary)]">
                {children}
              </th>
            ),
            td: ({ children }) => (
              <td className="border-b border-[var(--border)] px-3 py-2">
                {renderInlineCitations(children, citations, onCitationClick)}
              </td>
            ),
            code: ({ className: codeClassName, children }) => {
              const match = /language-(\w+)/.exec(codeClassName || "");
              const raw = String(children).replace(/\n$/, "");
              const isBlock = Boolean(match) || raw.includes("\n");
              if (isBlock) {
                return <HighlightedCodeBlock code={raw} language={match?.[1] ?? "text"} />;
              }
              return (
                <code className="rounded bg-[var(--muted)] px-1.5 py-0.5 font-mono text-xs text-[var(--slate-primary)]">
                  {children}
                </code>
              );
            },
            a: ({ href, children }) => (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[var(--brand-primary)] underline underline-offset-2 hover:text-[var(--brand-primary-hover)]"
              >
                {children}
              </a>
            ),
          }}
        >
          {answer}
        </ReactMarkdown>
      ) : isThinking ? (
        <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <span className="h-2 w-2 animate-ping rounded-full bg-[var(--brand-primary)]" />
          Formulating final grounded answer…
        </div>
      ) : null}
    </div>
  );
}
