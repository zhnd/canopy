import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Title row of a side pane. */
export function PaneHeader({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 px-3.5">
      <h2 className="text-[12.5px] font-semibold">{title}</h2>
      {hint && <span className="truncate text-[11.5px] text-muted-foreground">{hint}</span>}
      <div className="ml-auto flex items-center gap-1">{children}</div>
    </div>
  );
}

export function PaneMessage({ children, tone }: { children: ReactNode; tone?: "error" }) {
  return (
    <p className={cn("px-3.5 py-3 text-xs text-muted-foreground", tone === "error" && "text-destructive")}>
      {children}
    </p>
  );
}
