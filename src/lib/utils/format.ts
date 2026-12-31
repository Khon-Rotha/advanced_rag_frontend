export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatScore(score: number | null | undefined, digits = 3): string {
  if (score === null || score === undefined || !Number.isFinite(score)) return "—";
  return score.toFixed(digits);
}

export function formatPercent(score: number | null | undefined): string {
  if (score === null || score === undefined || !Number.isFinite(score)) return "—";
  return `${(score * 100).toFixed(1)}%`;
}

export function formatRelativeDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatStrategyLabel(strategy: string | null | undefined): string {
  if (!strategy) return "Auto";
  const map: Record<string, string> = {
    basic: "Basic Vector",
    vector: "Vector Search",
    keyword: "Keyword (FTS)",
    hybrid: "Hybrid (RRF)",
    hybrid_rerank: "Hybrid + Rerank",
    hyde: "HyDE",
    multi_hop: "Multi-hop",
    iterative: "Iterative",
    auto: "Auto Router",
  };
  return map[strategy] ?? strategy;
}
