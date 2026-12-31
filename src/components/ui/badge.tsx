import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--brand-primary-light)] text-[var(--brand-primary-hover)] dark:text-[var(--brand-primary)]",
        secondary: "bg-[var(--muted)] text-[var(--slate-secondary)]",
        amber: "bg-[var(--amber-light)] text-[var(--amber-foreground)]",
        destructive: "bg-[var(--destructive-light)] text-[var(--destructive)]",
        outline: "border border-[var(--border)] text-[var(--foreground)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
