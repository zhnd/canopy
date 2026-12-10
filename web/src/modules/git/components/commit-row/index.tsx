"use client";

import { GitFork } from "lucide-react";
import { memo } from "react";

import { TimeLabel } from "@/components/time-label";
import { cn } from "@/lib/utils";

import { GRAPH_COLS, GRAPH_ROW_HEIGHT } from "../../constants";
import { Avatar } from "../avatar";
import { GraphSvg } from "../graph-svg";
import { RefBadge } from "../ref-badge";
import type { Props } from "./types";

/**
 * One commit row. Memoized: scrolling (new virtual positions) and selection
 * changes re-render only the rows whose position or selection changed.
 */
export const CommitRow = memo(function CommitRow({ row, xs, top, selected, dim, forkPoint, onSelect, actions }: Props) {
  const c = row.commit;
  return (
    // biome-ignore lint/a11y/useFocusableInteractive: the listbox around the rows has the focus and the keys (↑↓, Enter)
    // biome-ignore lint/a11y/useKeyWithClickEvents: same
    <div
      role="option"
      data-menu-key={c.sha}
      aria-selected={selected}
      onClick={() => onSelect(c.sha)}
      onDoubleClick={() => actions.openCommit(c.sha)}
      className={cn(
        "absolute inset-x-0 grid cursor-default items-center gap-3 px-3 text-[13px] hover:bg-chrome-hover",
        GRAPH_COLS,
        selected && "bg-signal-soft hover:bg-signal-soft",
        dim && !selected && "opacity-45",
      )}
      style={{ top, height: GRAPH_ROW_HEIGHT }}
    >
      {/* Stays inside its column. When narrow, the ref badges give way first
          (they shrink, then are cut off); the message keeps at least 6rem. */}
      <span className="flex min-w-0 items-center gap-1.5 overflow-hidden">
        <GraphSvg row={row} xs={xs} />
        <span className={cn("min-w-24 truncate", row.isHead && "font-bold")}>{c.subject}</span>
        {forkPoint && (
          <span
            className="flex shrink-0 items-center gap-1 rounded-full border px-1.5 text-[11px] leading-[18px] text-muted-foreground"
            title="当前分支从这里分出：之后的提交是它自己的"
          >
            <GitFork className="size-3" />
            分叉点
          </span>
        )}
        {c.refs.length > 0 && (
          <span className="flex min-w-0 shrink-[999] items-center gap-1 overflow-hidden">
            {c.refs.slice(0, 3).map((r) => (
              <span key={`${r.kind}:${r.name}`} className="flex min-w-0 max-w-48">
                <RefBadge r={r} short />
              </span>
            ))}
            {c.refs.length > 3 && (
              <span className="shrink-0 text-[11px] text-muted-foreground">+{c.refs.length - 3}</span>
            )}
          </span>
        )}
      </span>
      <span className="hidden min-w-0 items-center gap-1.5 text-muted-foreground @[560px]:flex">
        <Avatar name={c.author} size={16} />
        <span className="truncate" title={c.email}>
          {c.author}
        </span>
      </span>
      <TimeLabel sec={c.time} className="hidden truncate text-muted-foreground tabular-nums @[420px]:block" />
      <span className="hidden font-mono text-[12px] text-muted-foreground @[680px]:inline">{c.sha.slice(0, 7)}</span>
    </div>
  );
});
