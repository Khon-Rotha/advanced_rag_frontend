"use client";

import * as React from "react";
import { Activity, Cpu, Database, RefreshCw, Server } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/primitives";
import { ErrorState, PageHeader } from "@/components/shared/states";
import { useHealth, useReadiness } from "@/hooks/use-health";
import { API_BASE_URL } from "@/lib/api/client";

const DEP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  database: Database,
  redis: Server,
  ollama: Cpu,
};

export default function SystemHealthPage() {
  const healthQuery = useHealth();
  const readinessQuery = useReadiness();

  const handleRefresh = () => {
    healthQuery.refetch();
    readinessQuery.refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Health"
        description={`Live infrastructure diagnostics from ${API_BASE_URL}/health and /health/ready.`}
        actions={
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Status
          </Button>
        }
      />

      {healthQuery.isError ? (
        <ErrorState
          title="FastAPI Backend Offline"
          message={healthQuery.error.message}
          onRetry={handleRefresh}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>API Liveness (/api/v1/health)</CardTitle>
            <CardDescription>FastAPI process status and environment</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {healthQuery.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : healthQuery.data ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted-foreground)]">Status</span>
                  <Badge variant="default">{healthQuery.data.status}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted-foreground)]">Application</span>
                  <span className="font-medium text-[var(--slate-primary)]">
                    {healthQuery.data.app_name}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted-foreground)]">Environment</span>
                  <span className="font-mono text-xs">{healthQuery.data.environment}</span>
                </div>
              </div>
            ) : (
              <Badge variant="destructive">Unreachable</Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Platform Readiness (/api/v1/health/ready)</CardTitle>
            <CardDescription>Aggregated dependency readiness</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {readinessQuery.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : readinessQuery.data ? (
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted-foreground)]">Overall Readiness</span>
                <Badge
                  variant={
                    readinessQuery.data.status === "ready"
                      ? "default"
                      : readinessQuery.data.status === "degraded"
                        ? "amber"
                        : "destructive"
                  }
                >
                  {readinessQuery.data.status}
                </Badge>
              </div>
            ) : (
              <Badge variant="destructive">Unavailable</Badge>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Individual Dependencies */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {readinessQuery.isLoading ? (
          <>
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </>
        ) : (
          Object.entries(readinessQuery.data?.dependencies ?? {}).map(([name, dep]) => {
            const Icon = DEP_ICONS[name] ?? Activity;
            const status = dep?.status ?? "unavailable";
            return (
              <Card key={name}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <CardTitle className="capitalize">{name}</CardTitle>
                  </div>
                  <Badge
                    variant={
                      status === "ok"
                        ? "default"
                        : status === "degraded"
                          ? "amber"
                          : "destructive"
                    }
                  >
                    {status}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
                    {dep?.detail ?? "No diagnostic detail returned."}
                  </p>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
