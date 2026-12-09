"use client";

import { PaneMessage } from "@/components/pane";
import { cn } from "@/lib/utils";

import { FileHit } from "../file-hit";
import { MatchHit } from "../match-hit";
import type { ResultsProps } from "./types";
import { useService } from "./use-service";

/** Hits grouped by file, as a virtual list: a search can return 5 000 matches. */
export function Results({ data, stale, onOpen }: ResultsProps) {
  const { rows, toggle, scroller, virtual } = useService(data);

  if (data.files.length === 0) return <PaneMessage>没有结果</PaneMessage>;

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col transition-opacity", stale && "opacity-60")}>
      <p className="flex shrink-0 items-center gap-2 px-3.5 pb-1.5 text-[11.5px] text-muted-foreground">
        <span>
          {data.files.length.toLocaleString()} 个文件，{data.total_matches.toLocaleString()} 处匹配
          {data.truncated && "（结果过多，只显示前一部分）"}
        </span>
        <span className="ml-auto tabular-nums">{data.elapsed_ms} ms</span>
      </p>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
        <ul className="relative" style={{ height: virtual.getTotalSize() }}>
          {virtual.getVirtualItems().map((v) => {
            const row = rows[v.index];
            return (
              <li key={v.key} className="absolute inset-x-0" style={{ top: v.start, height: v.size }}>
                {row.kind === "file" ? (
                  <FileHit file={row.file} open={row.open} onToggle={toggle} />
                ) : (
                  <MatchHit path={row.path} match={row.match} onOpen={onOpen} />
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
