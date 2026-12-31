import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatMs,
  formatPercent,
  formatScore,
  formatStrategyLabel,
} from "@/lib/utils/format";
import { parseSseBlock } from "@/services/chat.service";

describe("format utilities", () => {
  it("formats bytes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(2 * 1024 * 1024)).toBe("2.0 MB");
  });

  it("formats latency and metrics", () => {
    expect(formatMs(42.4)).toBe("42 ms");
    expect(formatMs(1850)).toBe("1.85 s");
    expect(formatMs(null)).toBe("—");
    expect(formatPercent(0.875)).toBe("87.5%");
    expect(formatScore(0.91234, 3)).toBe("0.912");
    expect(formatStrategyLabel("hybrid_rerank")).toBe("Hybrid + Rerank");
  });
});

describe("SSE block parser", () => {
  it("parses event and JSON data frames accurately", () => {
    const parsed = parseSseBlock('event: token\ndata: {"delta":"Hello RAG"}');
    expect(parsed).toEqual({
      event: "token",
      data: '{"delta":"Hello RAG"}',
    });
  });

  it("returns null for empty frames", () => {
    expect(parseSseBlock("event: ping")).toBeNull();
  });
});
