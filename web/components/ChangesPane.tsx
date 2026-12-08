"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, useEffect, useMemo, useRef } from "react";

import { PaneHeader, PaneMessage } from "@/components/shell/Pane";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { useTouches } from "@/lib/activity";
import { api, type Change, type ChangeKind, keys } from "@/lib/api";
import { cn } from "@/lib/utils";

/** One-letter marks, git-style. Colour lives on the letter only. */
const MARK: Record<ChangeKind, { letter: string; tone: string; label: string }> = {
  added: { letter: "A", tone: "text-git-add", label: "新增（已暂存）" },
  untracked: { letter: "U", tone: "text-git-add", label: "新文件" },
  modified: { letter: "M", tone: "text-git-mod", label: "修改" },
  type_changed: { letter: "T", tone: "text-git-mod", label: "类型变更" },
  renamed: { letter: "R", tone: "text-git-mod", label: "重命名" },
  copied: { letter: "C", tone: "text-git-mod", label: "复制" },
  deleted: { letter: "D", tone: "text-git-del", label: "删除" },
  conflicted: { letter: "!", tone: "text-git-del", label: "冲突" },
};

/** How long a file counts as "just touched" (matches the dot's fade). */
const FRESH_MS = 12_000;
const ROW = 28;

type Props = {
  wt: string;
  selected: string | null;
  onOpen: (change: Change) => void;
};

/** Uncommitted changes, as a virtual list: a repo can have tens of thousands of untracked files. */
export function ChangesPane({ wt, selected, onOpen }: Props) {
  const changes = useQuery({ queryKey: keys.changes(wt), queryFn: ({ signal }) => api.changes(wt, signal) });
  const touches = useTouches(wt);

  // path -> touch time, for files touched recently
  const touched = useMemo(() => {
    const m = new Map<string, number>();
    const cutoff = Date.now() - FRESH_MS;
    for (const t of touches) if (t.at > cutoff) m.set(t.path, t.at);
    return m;
  }, [touches]);

  const list = changes.data ?? NONE;
  const count = list.length;
  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    getItemKey: (i) => list[i].path,
    overscan: 12,
  });
  // keep the reviewed file in view when it is stepped to from the main area
  const selectedIndex = list.findIndex((c) => c.path === selected);
  useEffect(() => {
    if (selectedIndex >= 0) virtual.scrollToIndex(selectedIndex, { align: "auto" });
  }, [selectedIndex, virtual]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHeader title="改动" hint="相对 HEAD，含未跟踪文件">
        {count > 0 && <span className="text-xs text-muted-foreground tabular-nums">{count}</span>}
      </PaneHeader>
      {changes.error ? (
        <PaneMessage tone="error">读取改动失败：{changes.error.message}</PaneMessage>
      ) : !changes.data ? (
        <PaneMessage>正在读取 git status…</PaneMessage>
      ) : count === 0 ? (
        <Empty className="flex-none border-0 py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CheckCircle2 />
            </EmptyMedia>
            <EmptyTitle className="text-sm">工作区是干净的</EmptyTitle>
            <EmptyDescription className="text-xs">agent 修改文件后，会实时出现在这里</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
          <ul className="relative" role="listbox" aria-label="改动的文件" style={{ height: virtual.getTotalSize() }}>
            {virtual.getVirtualItems().map((v) => {
              const c = list[v.index];
              return (
                <li key={v.key} className="absolute inset-x-0" style={{ top: v.start, height: ROW }}>
                  <ChangeRow change={c} selected={c.path === selected} touchedAt={touched.get(c.path)} onOpen={onOpen} />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

const NONE: Change[] = [];

const ChangeRow = memo(function ChangeRow({
  change: c,
  selected,
  touchedAt: at,
  onOpen,
}: {
  change: Change;
  selected: boolean;
  touchedAt: number | undefined;
  onOpen: (change: Change) => void;
}) {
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
        <span className={cn("min-w-0 max-w-full truncate", c.kind === "deleted" && "text-muted-foreground line-through")}>
        {c.path.slice(slash + 1)}
      </span>
        {slash > 0 && (
          <span className="min-w-16 flex-1 basis-0 truncate text-left text-xs text-muted-foreground [direction:rtl]">
            {`\u200e${c.path.slice(0, slash)}`}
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
