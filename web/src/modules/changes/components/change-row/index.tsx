"use client";

import { memo } from "react";

import { cn } from "@/lib/utils";

import { MARK } from "./constants";
import type { ChangeRowProps } from "./types";

export const ChangeRow = memo(function ChangeRow({ change: c, selected, touchedAt: at, onOpen }: ChangeRowProps) {
  const m = MARK[c.kind];
  const slash = c.path.lastIndexOf("/");
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => onOpen(c)}
      title={c.old_path ? `${c.old_path} → ${c.path}` : c.path}
      className={cn(
        "flex h-7 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-chrome-hover",
        selected && "bg-signal-soft hover:bg-signal-soft",
      )}
    >
      <span className={cn("w-3 shrink-0 font-mono text-[11px] font-semibold", m.tone)} title={m.label}>
        {m.letter}
      </span>
      {/* the folder only shows when at least a few characters of it fit: otherwise it wraps out of sight */}
      <span className="flex h-7 min-w-0 flex-1 flex-wrap content-start items-center gap-x-2 overflow-hidden leading-7">
        <span
          className={cn("min-w-0 max-w-full truncate", c.kind === "deleted" && "text-muted-foreground line-through")}
        >
          {c.path.slice(slash + 1)}
        </span>
        {slash > 0 && (
          <span className="min-w-16 flex-1 basis-0 truncate text-left text-xs text-muted-foreground [direction:rtl]">
            {`‎${c.path.slice(0, slash)}`}
          </span>
        )}
      </span>
      {at && (
        // keyed by time so a new touch restarts the fade
        <span
          key={at}
          className="touch-dot ml-auto size-1.5 shrink-0 rounded-full bg-signal"
          title="agent 刚刚修改了这个文件"
        />
      )}
    </button>
  );
});
