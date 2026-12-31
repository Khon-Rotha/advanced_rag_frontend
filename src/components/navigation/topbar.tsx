"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { ChevronRight, Cpu, Menu, Moon, Sun, Wifi, WifiOff } from "lucide-react";
import { resolvePageBreadcrumb } from "@/components/navigation/nav-config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/primitives";
import { useHealth, useReadiness } from "@/hooks/use-health";
import { useUIStore } from "@/stores/ui-store";

export function Topbar() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const { setMobileNavOpen, toggleSidebar } = useUIStore();

  const healthQuery = useHealth();
  const readinessQuery = useReadiness();

  React.useEffect(() => setMounted(true), []);

  const breadcrumb = resolvePageBreadcrumb(pathname);
  const apiOnline = healthQuery.isSuccess && healthQuery.data?.status === "ok";
  const ollamaDep = readinessQuery.data?.dependencies?.ollama;

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--card)]/95 px-4 backdrop-blur-xs">
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="hidden lg:inline-flex"
          onClick={toggleSidebar}
          aria-label="Toggle sidebar"
        >
          <Menu className="h-4 w-4 text-[var(--muted-foreground)]" />
        </Button>

        <div className="flex min-w-0 items-center gap-1.5 text-sm">
          <span className="hidden text-[var(--muted-foreground)] sm:inline">
            {breadcrumb.group}
          </span>
          <ChevronRight className="hidden h-3.5 w-3.5 text-[var(--subtle-foreground)] sm:inline" />
          <span className="truncate font-semibold text-[var(--slate-primary)]">
            {breadcrumb.title}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Live Backend API Connection Status */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Link href="/health" className="hidden sm:inline-flex">
              {healthQuery.isLoading ? (
                <Badge variant="secondary">Checking API…</Badge>
              ) : apiOnline ? (
                <Badge variant="default">
                  <Wifi className="h-3 w-3" />
                  Backend Connected
                </Badge>
              ) : (
                <Badge variant="destructive">
                  <WifiOff className="h-3 w-3" />
                  Backend Offline
                </Badge>
              )}
            </Link>
          </TooltipTrigger>
          <TooltipContent>
            {apiOnline
              ? `Connected to ${healthQuery.data?.app_name} (${healthQuery.data?.environment})`
              : "Cannot reach FastAPI backend. Click to inspect System Health."}
          </TooltipContent>
        </Tooltip>

        {/* Live Ollama Model Status */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Link href="/health" className="hidden md:inline-flex">
              {readinessQuery.isLoading ? (
                <Badge variant="secondary">
                  <Cpu className="h-3 w-3" />
                  Model…
                </Badge>
              ) : readinessQuery.isError ? (
                <Badge variant="amber">
                  <Cpu className="h-3 w-3" />
                  Status Unknown
                </Badge>
              ) : ollamaDep?.status === "ok" ? (
                <Badge variant="default">
                  <Cpu className="h-3 w-3" />
                  Ollama Ready
                </Badge>
              ) : ollamaDep?.status === "degraded" ? (
                <Badge variant="amber">
                  <Cpu className="h-3 w-3" />
                  Models Missing
                </Badge>
              ) : (
                <Badge variant="amber">
                  <Cpu className="h-3 w-3" />
                  Ollama Offline
                </Badge>
              )}
            </Link>
          </TooltipTrigger>
          <TooltipContent>
            {readinessQuery.isError
              ? readinessQuery.error instanceof Error
                ? readinessQuery.error.message
                : "Could not check readiness status"
              : (ollamaDep?.detail ?? "Checking Ollama model status")}
          </TooltipContent>
        </Tooltip>

        {/* Light / Dark Theme Toggle */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label="Toggle light or dark theme"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            >
              {mounted && resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4 text-[var(--amber-primary)]" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--slate-secondary)]" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            Switch to {mounted && resolvedTheme === "dark" ? "Light" : "Dark"} mode
          </TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
