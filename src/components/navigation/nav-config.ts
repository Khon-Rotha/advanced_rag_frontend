import {
  Activity,
  ArrowUpDown,
  BarChart3,
  FileText,
  FlaskConical,
  GitBranch,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Network,
  RefreshCcw,
  Settings,
  Sparkles,
  Split,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Main",
    items: [
      { label: "Overview", href: "/", icon: LayoutDashboard },
      { label: "AI Chat", href: "/chat", icon: MessageSquare },
      { label: "Documents", href: "/documents", icon: FileText },
    ],
  },
  {
    title: "RAG Playground",
    items: [
      { label: "Pipeline Explorer", href: "/playground", icon: FlaskConical },
      { label: "Query Rewriting", href: "/playground/query-rewriting", icon: RefreshCcw },
      { label: "Query Decomposition", href: "/playground/query-decomposition", icon: Split },
      { label: "HyDE", href: "/playground/hyde", icon: Sparkles },
      { label: "Hybrid Search", href: "/playground/hybrid-search", icon: Layers },
      { label: "Multi-hop Retrieval", href: "/playground/multi-hop", icon: Network },
      { label: "Reranking", href: "/playground/reranking", icon: ArrowUpDown },
    ],
  },
  {
    title: "Evaluation",
    items: [
      { label: "Evaluation Dashboard", href: "/evaluations", icon: BarChart3 },
      { label: "Benchmark Comparisons", href: "/evaluations/benchmarks", icon: GitBranch },
    ],
  },
  {
    title: "System",
    items: [
      { label: "System Health", href: "/health", icon: Activity },
      { label: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

export function resolvePageBreadcrumb(pathname: string): { group: string; title: string } {
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.href === pathname) {
        return { group: group.title, title: item.label };
      }
    }
  }
  return { group: "Platform", title: "Advanced RAG Intelligence Platform" };
}
