"use client";

import { memo } from "react";

import { cn } from "@/lib/utils";

import { FILE_STATUS } from "../../constants";
import { FileStats } from "../file-stats";
import type { Props } from "./types";

export const FileLine = memo(function FileLine({ f, depth, showDir, selected, onOpen, mark }: Props) {
  const [letter, tone] = FILE_STATUS[f.status] ?? ["M", "text-git-mod"];
  const slash = f.path.lastIndexOf("/");
  return (
    <button
      type="button"
      onClick={() => onOpen(f)}
      aria-current={selected || undefined}
      title={f.old_path ? `${f.old_path} → ${f.path}` : f.path}
      className={cn(
        "flex h-7 w-full items-center gap-2 rounded-md pr-2 text-left text-[13px] hover:bg-chrome-hover",
        selected && "bg-signal-soft hover:bg-signal-soft",
      )}
      style={{ paddingLeft: 8 + depth * 12 }}
    >
      <span className={cn("w-3 shrink-0 font-mono text-[11.5px] font-semibold", tone)}>{letter}</span>
      {/* the folder only shows when at least a few characters of it fit: otherwise it wraps out of sight */}
      <span className="flex h-7 min-w-0 flex-1 flex-wrap content-start items-center gap-x-2 overflow-hidden leading-7">
        <span className="min-w-0 max-w-full truncate">{f.path.slice(slash + 1)}</span>
        {showDir && slash > 0 && (
          <span className="min-w-16 flex-1 basis-0 truncate text-left text-xs text-muted-foreground [direction:rtl]">
            {`‎${f.path.slice(0, slash)}`}
          </span>
        )}
      </span>
      {mark?.(f)}
      <span className="ml-auto shrink-0 pl-2 font-mono text-[11.5px] tabular-nums">
        <FileStats f={f} />
      </span>
    </button>
  );
});
