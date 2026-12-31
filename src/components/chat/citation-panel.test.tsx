import * as React from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CitationPanel } from "@/components/chat/citation-panel";

describe("CitationPanel", () => {
  it("renders collapsed citation chips and expands to show full chunk metadata", () => {
    render(
      <CitationPanel
        citations={[
          {
            citation_number: 1,
            chunk_id: "chunk-1",
            document_id: "doc-1",
            document_filename: "rag_guide.pdf",
            document_title: "RAG Architecture Guide",
            page_number: 3,
            chunk_index: 2,
            snippet: "Hybrid search fuses pgvector cosine similarity with PostgreSQL FTS.",
            score: 0.8842,
            rerank_score: 0.961,
          },
        ]}
      />
    );

    expect(screen.getByText(/Sources & Citations \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText("rag_guide.pdf")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Sources & Citations/i }));

    expect(screen.getByText("RAG Architecture Guide")).toBeInTheDocument();
    expect(
      screen.getByText(/Hybrid search fuses pgvector cosine similarity/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Rerank: 0.961/i)).toBeInTheDocument();
  });
});
