"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Leaf, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { NAV_GROUPS } from "@/components/navigation/nav-config";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/primitives";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils/cn";

function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        "flex items-center gap-2.5 px-3 py-2 text-[var(--slate-primary)] transition-colors",
        collapsed && "justify-center px-0"
      )}
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-white">
        <Leaf className="h-4 w-4" />
      </div>
      {!collapsed ? (
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold leading-tight text-[var(--slate-primary)]">
            Advanced RAG
          </div>
          <div className="truncate text-[11px] font-medium text-[var(--muted-foreground)]">
            Intelligence Platform
          </div>
        </div>
      ) : null}
    </Link>
  );
}

function SidebarNavList({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary Navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-3">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          {!collapsed ? (
            <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--subtle-foreground)]">
              {group.title}
            </div>
          ) : (
            <div className="my-2 border-t border-[var(--sidebar-border)]" />
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              const linkNode = (
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                    collapsed && "justify-center px-0",
                    isActive
                      ? "bg-[var(--sidebar-active-bg)] text-[var(--sidebar-active-fg)]"
                      : "text-[var(--sidebar-fg)] hover:bg-[var(--muted)] hover:text-[var(--slate-primary)]"
                  )}
                >
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[var(--brand-primary)]"
                    />
                  ) : null}
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? "text-[var(--brand-primary)]"
                        : "text-[var(--muted-foreground)] group-hover:text-[var(--slate-primary)]"
                    )}
                  />
                  {!collapsed ? <span className="truncate">{item.label}</span> : null}
                </Link>
              );

              return (
                <li key={item.href}>
                  {collapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  ) : (
                    linkNode
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, mobileNavOpen, setMobileNavOpen } = useUIStore();

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          "hidden lg:flex lg:flex-col shrink-0 border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] transition-[width] duration-200",
          sidebarCollapsed ? "w-[68px]" : "w-[252px]"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--sidebar-border)] px-2">
          <SidebarBrand collapsed={sidebarCollapsed} />
          {!sidebarCollapsed ? (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              className="rounded-md p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <SidebarNavList collapsed={sidebarCollapsed} />

        {sidebarCollapsed ? (
          <div className="flex justify-center border-t border-[var(--sidebar-border)] p-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label="Expand sidebar"
                  className="rounded-md p-2 text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
          </div>
        ) : (
          <div className="border-t border-[var(--sidebar-border)] px-4 py-3 text-[11px] text-[var(--muted-foreground)]">
            FastAPI + pgvector + Ollama
          </div>
        )}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[var(--sidebar-bg)] shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-[var(--sidebar-border)] px-2">
              <SidebarBrand collapsed={false} />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <SidebarNavList collapsed={false} onNavigate={() => setMobileNavOpen(false)} />
          </aside>
        </div>
      ) : null}
    </>
  );
}
