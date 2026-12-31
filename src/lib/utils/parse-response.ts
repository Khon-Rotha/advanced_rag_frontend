export interface ParsedAssistantResponse {
  thinking: string | null;
  answer: string;
  isThinking: boolean;
}

const COMPLETE_THINK_RE = /<think>([\s\S]*?)<\/think>/gi;

/**
 * Separates model reasoning (<think>...</think> or stray leading ...</think>)
 * from the final user-facing answer.
 */
export function parseAssistantResponse(
  raw: string,
  streaming = false
): ParsedAssistantResponse {
  if (!raw) {
    return { thinking: null, answer: "", isThinking: false };
  }

  const normalized = raw.replace(/\r\n/g, "\n");
  const lower = normalized.toLowerCase();

  // Case 1: One or more complete <think>...</think> blocks
  if (lower.includes("<think>") && lower.includes("</think>")) {
    const thoughts: string[] = [];
    let remainder = normalized.replace(COMPLETE_THINK_RE, (_match, inner: string) => {
      const cleaned = inner.trim();
      if (cleaned) thoughts.push(cleaned);
      return "";
    });

    // If a trailing unclosed <think> block is still streaming in
    const openIdx = remainder.toLowerCase().indexOf("<think>");
    let isThinking = false;
    if (openIdx !== -1) {
      const partialThought = remainder.slice(openIdx + 7).trim();
      if (partialThought) thoughts.push(partialThought);
      remainder = remainder.slice(0, openIdx);
      isThinking = streaming;
    }

    return {
      thinking: thoughts.length > 0 ? thoughts.join("\n\n") : null,
      answer: remainder.trim(),
      isThinking,
    };
  }

  // Case 2: Missing opening <think> tag (e.g., qwen3 emits "...reasoning...</think>\n\nAnswer")
  const closeIdx = lower.lastIndexOf("</think>");
  if (closeIdx !== -1) {
    const before = normalized.slice(0, closeIdx).trim();
    const after = normalized.slice(closeIdx + 8).trim();
    return {
      thinking: before || null,
      answer: after,
      isThinking: false,
    };
  }

  // Case 3: In-progress <think> block with no closing </think> yet
  const openIdx = lower.indexOf("<think>");
  if (openIdx !== -1) {
    const before = normalized.slice(0, openIdx).trim();
    const thought = normalized.slice(openIdx + 7).trim();
    return {
      thinking: thought || null,
      answer: before,
      isThinking: streaming,
    };
  }

  // Case 4: Plain answer with no reasoning tags
  return {
    thinking: null,
    answer: normalized,
    isThinking: false,
  };
}
