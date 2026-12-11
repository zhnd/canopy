"use client";

import { RotateCcw } from "lucide-react";

import { PaneHeader, PaneMessage, PaneSkeleton } from "@/components/pane";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { FileViewToggle } from "@/modules/git/components/file-view-toggle";

import type { ChangeStatusFilter } from "../../changes-view-store";
import { kindIn } from "../../libs";
import { ChangeDirRow } from "../change-dir-row";
import { ChangeGroupRow } from "../change-group-row";
import { ChangeRow } from "../change-row";
import { ChangesFilter } from "../changes-filter";
import { ROW } from "./constants";
import { useService } from "./use-service";

const CHIP_BTN =
  "flex h-5 shrink-0 items-center gap-1 rounded px-1.5 text-[11.5px] tabular-nums transition-colors hover:bg-chrome-hover";

/**
 * Uncommitted changes in VS Code's groups (conflicts, staged, unstaged), each
 * virtualized as a flat list or compacted directory tree, with path & status
 * filtering, review progress bar and undoable reset.
 */
export function ChangesPane() {
  const {
    changes,
    onOpen,
    selected,
    touched,
    count,
    filter,
    setFilter,
    statusFilter,
    setStatusFilter,
    fileView,
    setFileView,
    reviewed,
    reviewedCount,
    unreviewedCount,
    stale,
    staleCount,
    commentedFileCount,
    commentCounts,
    onToggleReviewed,
    onClearReviewed,
    toggleDir,
    toggleGroup,
    rows,
    noMatch,
    scroller,
    totalSize,
    items,
  } = useService();

  const toggleStatus = (next: ChangeStatusFilter) => setStatusFilter(statusFilter === next ? "all" : next);
  const showStatusStrip =
    count > 0 && (reviewedCount > 0 || staleCount > 0 || commentedFileCount > 0 || statusFilter !== "all");
  const progress = count > 0 ? Math.round((reviewedCount / count) * 100) : 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHeader title="改动" hint={count === 0 ? "相对 HEAD，含未跟踪" : undefined}>
        {count > 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {reviewedCount > 0 ? (
              <span className="text-git-add" title={`已审阅 ${reviewedCount} / ${count} 个文件`}>
                {reviewedCount}/{count}
              </span>
            ) : (
              count
            )}
          </span>
        )}
        {count > 0 && <FileViewToggle view={fileView} onChange={setFileView} />}
      </PaneHeader>
      {changes.error ? (
        <PaneMessage tone="error">读取改动失败：{changes.error.message}</PaneMessage>
      ) : !changes.data ? (
        <PaneSkeleton rows={7} />
      ) : count === 0 ? (
        // the main area says it in full; here one quiet line
        <PaneMessage>没有改动</PaneMessage>
      ) : (
        <>
          <ChangesFilter value={filter} onChange={setFilter} />
          {showStatusStrip && (
            <div className="px-2.5 pb-2">
              {reviewedCount > 0 && (
                <div className="mb-1.5 h-[2px] w-full overflow-hidden rounded-full bg-chrome-hover" aria-hidden>
                  <div
                    className="h-full rounded-full bg-git-add transition-[width] duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1 text-muted-foreground">
                <button
                  type="button"
                  onClick={() => setStatusFilter("all")}
                  aria-pressed={statusFilter === "all"}
                  className={cn(CHIP_BTN, statusFilter === "all" && "bg-chrome-active font-medium text-foreground")}
                >
                  全部 {count}
                </button>
                {unreviewedCount > 0 && unreviewedCount < count && (
                  <button
                    type="button"
                    onClick={() => toggleStatus("unreviewed")}
                    aria-pressed={statusFilter === "unreviewed"}
                    className={cn(
                      CHIP_BTN,
                      statusFilter === "unreviewed" && "bg-chrome-active font-medium text-foreground",
                    )}
                  >
                    未阅 {unreviewedCount}
                  </button>
                )}
                {staleCount > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleStatus("stale")}
                    aria-pressed={statusFilter === "stale"}
                    className={cn(CHIP_BTN, "text-caution", statusFilter === "stale" && "bg-caution-soft font-medium")}
                  >
                    待复审 {staleCount}
                  </button>
                )}
                {commentedFileCount > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleStatus("commented")}
                    aria-pressed={statusFilter === "commented"}
                    className={cn(
                      CHIP_BTN,
                      "text-signal",
                      statusFilter === "commented" && "bg-signal-soft font-medium",
                    )}
                  >
                    有评论 {commentedFileCount}
                  </button>
                )}
                {(reviewedCount > 0 || staleCount > 0) && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label="重置已审阅标记"
                        onClick={onClearReviewed}
                        className="ml-auto flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-chrome-active hover:text-foreground"
                      >
                        <RotateCcw className="size-3" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>重置已审阅标记（可撤销）</TooltipContent>
                  </Tooltip>
                )}
              </div>
            </div>
          )}
          {noMatch ? (
            <div className="flex flex-col items-start gap-1.5 px-3 py-3 text-[13px] text-muted-foreground">
              <span>没有匹配的改动文件</span>
              {(filter || statusFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter("");
                    setStatusFilter("all");
                  }}
                  className="text-[12.5px] text-signal hover:underline"
                >
                  显示全部改动
                </button>
              )}
            </div>
          ) : (
            <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
              <div className="relative" role="listbox" aria-label="改动的文件" style={{ height: totalSize }}>
                {items.map((v) => {
                  const row = rows[v.index];
                  return (
                    <div key={v.key} className="absolute inset-x-0" style={{ top: v.start, height: ROW }}>
                      {row.kind === "group" ? (
                        <ChangeGroupRow group={row.group} count={row.count} open={row.open} onToggle={toggleGroup} />
                      ) : row.kind === "dir" ? (
                        <ChangeDirRow
                          dir={row.dir}
                          group={row.group}
                          depth={row.depth}
                          open={row.open}
                          onToggle={toggleDir}
                        />
                      ) : (
                        <ChangeRow
                          change={row.change}
                          group={row.group}
                          kind={kindIn(row.change, row.group)}
                          depth={row.depth}
                          showDir={row.showDir}
                          selected={row.key === selected}
                          reviewed={reviewed.has(row.change.path)}
                          stale={stale.has(row.change.path)}
                          comments={commentCounts.get(row.change.path) ?? 0}
                          touchedAt={touched.get(row.change.path)}
                          onOpen={onOpen}
                          onToggleReviewed={onToggleReviewed}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
