import * as React from "react";
import { EvaluationDashboard } from "@/features/evaluation/evaluation-dashboard";
import { Skeleton } from "@/components/ui/primitives";

export default function EvaluationsPage() {
  return (
    <React.Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
      <EvaluationDashboard />
    </React.Suspense>
  );
}
