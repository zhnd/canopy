import { cn } from "@/lib/utils";

import type { PaneHeaderProps, PaneMessageProps } from "./types";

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
