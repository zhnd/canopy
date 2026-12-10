"use client";

import { CheckCircle2, RotateCcw } from "lucide-react";

import { PaneHeader, PaneMessage } from "@/components/pane";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { FileViewToggle } from "@/modules/git/components/file-view-toggle";

import { ChangeDirRow } from "../change-dir-row";
import { ChangeRow } from "../change-row";
import { ChangesFilter } from "../changes-filter";
import { CommentsPanel } from "../comments-panel";
import { ROW } from "./constants";
import { useService } from "./use-service";

/**
 * Uncommitted changes, virtualized as a flat list or compacted directory tree
 * with path filtering and per-file reviewed checkmarks.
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
    fileView,
    setFileView,
    reviewed,
    reviewedCount,
    stale,
    staleCount,
    commentCounts,
    onToggleReviewed,
    onClearReviewed,
    toggleDir,
    rows,
    scroller,
    totalSize,
    items,
  } = useService();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHeader title="改动" hint={reviewedCount > 0 || staleCount > 0 ? undefined : "相对 HEAD，含未跟踪"}>
        <CommentsPanel />
        {reviewedCount > 0 || staleCount > 0 ? (
          <>
            {staleCount > 0 && (
              <span
                className="text-[11.5px] text-git-mod tabular-nums"
                title={`${staleCount} 个文件审阅后又被修改，需要再看一遍`}
              >
                待复审 {staleCount}
              </span>
            )}
            <span
              className="text-[11.5px] text-git-add tabular-nums"
              title={`已审阅 ${reviewedCount} / ${count} 个文件`}
            >
              已阅 {reviewedCount}/{count}
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="重置已审阅标记"
                  onClick={onClearReviewed}
                  className="rounded p-0.5 text-muted-foreground hover:bg-chrome-active hover:text-foreground"
                >
                  <RotateCcw className="size-3" />
                </button>
              </TooltipTrigger>
              <TooltipContent>重置已审阅标记</TooltipContent>
            </Tooltip>
          </>
        ) : (
          count > 0 && <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
        )}
        {count > 0 && <FileViewToggle view={fileView} onChange={setFileView} />}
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
        <>
          <ChangesFilter value={filter} onChange={setFilter} />
          {rows.length === 0 ? (
            <PaneMessage>没有匹配的改动文件</PaneMessage>
          ) : (
            <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
              <div className="relative" role="listbox" aria-label="改动的文件" style={{ height: totalSize }}>
                {items.map((v) => {
                  const row = rows[v.index];
                  return (
                    <div key={v.key} className="absolute inset-x-0" style={{ top: v.start, height: ROW }}>
                      {row.kind === "dir" ? (
                        <ChangeDirRow dir={row.dir} depth={row.depth} open={row.open} onToggle={toggleDir} />
                      ) : (
                        <ChangeRow
                          change={row.change}
                          depth={row.depth}
                          showDir={row.showDir}
                          selected={row.change.path === selected}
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
