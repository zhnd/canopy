"use client";

import { TimeLabel } from "@/components/time-label";
import { cn } from "@/lib/utils";

import type { Props } from "./types";

export function HistoryItem({ commit, note, selected, onClick, ...rest }: Props) {
  return (
    <button
      type="button"
      {...rest}
      onClick={onClick}
      aria-current={selected || undefined}
      className={cn(
        "flex w-full flex-col gap-0.5 rounded-md px-2.5 py-1.5 text-left hover:bg-chrome-hover",
        selected && "bg-signal-soft hover:bg-signal-soft",
      )}
    >
      <span className="line-clamp-2 text-[13px] leading-snug">{commit.subject}</span>
      <span className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
        <span className="truncate">{commit.author}</span>
        <TimeLabel sec={commit.time} className="shrink-0 tabular-nums" />
        <span className="ml-auto shrink-0 font-mono">{commit.sha.slice(0, 7)}</span>
      </span>
      {note && <span className="truncate font-mono text-[11.5px] text-muted-foreground">{note}</span>}
    </button>
  );
}
