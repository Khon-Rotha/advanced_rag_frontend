import { describe, expect, it } from "vitest";
import { parseAssistantResponse } from "@/lib/utils/parse-response";

describe("parseAssistantResponse", () => {
  it("extracts standard <think>...</think> block from the final answer", () => {
    const raw =
      "<think>\nLet me check source [1].\n</think>\n\nThere are four types of blockchain [4].";
    const parsed = parseAssistantResponse(raw);
    expect(parsed.thinking).toBe("Let me check source [1].");
    expect(parsed.answer).toBe("There are four types of blockchain [4].");
    expect(parsed.isThinking).toBe(false);
  });

  it("handles missing opening <think> tag (qwen3 leading reasoning format)", () => {
    const raw =
      "Let me analyze the retrieved context.\r\n\r\nSource [4] shows four main types.\r\n</think>\r\n\r\nAccording to the retrieved context, there are four main types: Public, Private, Consortium, and Hybrid [4].";
    const parsed = parseAssistantResponse(raw);
    expect(parsed.thinking).toContain("Let me analyze the retrieved context.");
    expect(parsed.thinking).toContain("Source [4] shows four main types.");
    expect(parsed.answer).toBe(
      "According to the retrieved context, there are four main types: Public, Private, Consortium, and Hybrid [4]."
    );
    expect(parsed.isThinking).toBe(false);
  });

  it("treats unclosed <think> as in-progress reasoning while streaming", () => {
    const raw = "<think>Checking Source [1] and Source [2]...";
    const streamingParsed = parseAssistantResponse(raw, true);
    expect(streamingParsed.thinking).toBe("Checking Source [1] and Source [2]...");
    expect(streamingParsed.answer).toBe("");
    expect(streamingParsed.isThinking).toBe(true);

    const stoppedParsed = parseAssistantResponse(raw, false);
    expect(stoppedParsed.isThinking).toBe(false);
  });

  it("returns plain answers untouched when no thinking tags exist", () => {
    const raw = "Hybrid search combines vector and keyword search [1].";
    const parsed = parseAssistantResponse(raw);
    expect(parsed.thinking).toBeNull();
    expect(parsed.answer).toBe(raw);
    expect(parsed.isThinking).toBe(false);
  });

  it("combines multiple <think>...</think> blocks cleanly", () => {
    const raw = "<think>First check.</think>Part A [1]. <think>Second check.</think>Part B [2].";
    const parsed = parseAssistantResponse(raw);
    expect(parsed.thinking).toBe("First check.\n\nSecond check.");
    expect(parsed.answer).toBe("Part A [1]. Part B [2].");
    expect(parsed.isThinking).toBe(false);
  });
});
