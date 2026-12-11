import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import type { PaneHeaderProps, PaneMessageProps, PaneSkeletonProps } from "./types";

/** Title row of a side pane. */
export function PaneHeader({ title, hint, children }: PaneHeaderProps) {
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 px-3">
      <h2 className="text-[14px] font-semibold tracking-tight">{title}</h2>
      {hint && <span className="truncate text-[12.5px] text-muted-foreground">{hint}</span>}
      <div className="ml-auto flex items-center gap-1.5">{children}</div>
    </div>
  );
}

export function PaneMessage({ children, tone }: PaneMessageProps) {
  return (
    <p className={cn("px-3 py-3 text-[13px] text-muted-foreground", tone === "error" && "text-destructive")}>
      {children}
    </p>
  );
}

const DEFAULT_WIDTHS = [68, 48, 76, 54, 42, 62];

/** Skeleton rows for side panes and panels while data is loading. */
export function PaneSkeleton({ rows = 6, className }: PaneSkeletonProps) {
  return (
    <div className={cn("space-y-2.5 px-3.5 py-3", className)} role="status" aria-label="加载中">
      {Array.from({ length: rows }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder list
        <Skeleton key={i} className="h-3" style={{ width: `${DEFAULT_WIDTHS[i % DEFAULT_WIDTHS.length]}%` }} />
      ))}
    </div>
  );
}
