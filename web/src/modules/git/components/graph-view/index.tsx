"use client";

import type { CSSProperties } from "react";

import { ListContextMenu } from "@/components/list-context-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

import { GRAPH_COLS } from "../../constants";
import { CommitDetails } from "../commit-details";
import { CommitMenuItems } from "../commit-menu-items";
import { CommitRow } from "../commit-row";
import { GitMainSwitch } from "../git-main-switch";
import { GraphSearch } from "../graph-search";
import { useService } from "./use-service";

/**
 * The Git view's main area (GitLens Commit Graph / WebStorm Log): graph +
 * message, author, date and id in columns; the selected commit's message and
 * changed files on the right. Files open in the detail dialog, so the graph
 * keeps its place.
 */
export function GraphView() {
  const {
    worktree,
    actions,
    openCommit,
    openPath,
    query,
    scope,
    onScopeChange,
    q,
    rows,
    selected,
    setSelected,
    scroller,
    totalSize,
    visible,
    laneXs,
    onKeyDown,
    dateCol,
  } = useService();

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={{ "--graph-date-col": dateCol } as CSSProperties}>
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <GitMainSwitch />
        <Select value={scope} onValueChange={onScopeChange}>
          <SelectTrigger size="sm" className="h-7 w-auto gap-1 border-0 bg-transparent px-2 text-[12.5px] shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            <SelectItem value="current">当前分支</SelectItem>
            <SelectItem value="local">本地分支</SelectItem>
            <SelectItem value="all">全部分支</SelectItem>
          </SelectContent>
        </Select>
        <GraphSearch worktree={worktree} />
        {query && q.data && (
          <span className="text-[12px] text-muted-foreground">
            {rows.length}
            {q.hasNextPage ? "+" : ""} 个匹配的提交
          </span>
        )}
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className={cn("grid shrink-0 gap-3 border-b px-3 py-1.5 text-[11.5px] text-muted-foreground", GRAPH_COLS)}
          >
            <span>提交</span>
            <span>作者</span>
            <span>日期</span>
            <span>提交号</span>
          </div>
          {q.error ? (
            <p className="p-4 text-sm text-destructive">读取提交历史失败：{q.error.message}</p>
          ) : !q.data ? (
            <p className="p-4 text-sm text-muted-foreground">正在读取提交历史…</p>
          ) : rows.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">没有匹配的提交</p>
          ) : (
            <ListContextMenu
              items={(sha) => {
                const c = rows.find((r) => r.commit.sha === sha)?.commit;
                return c ? <CommitMenuItems commit={c} actions={actions} /> : null;
              }}
            >
              <div
                ref={scroller}
                className="min-h-0 flex-1 overflow-y-auto outline-none"
                tabIndex={0}
                role="listbox"
                aria-label="提交"
                onKeyDown={onKeyDown}
              >
                <div className="relative" style={{ height: totalSize }}>
                  {visible.map((v) => {
                    const row = rows[v.index];
                    return (
                      <CommitRow
                        key={row.commit.sha}
                        row={row}
                        xs={laneXs}
                        top={v.start}
                        selected={row.commit.sha === selected}
                        onSelect={setSelected}
                        actions={actions}
                      />
                    );
                  })}
                </div>
              </div>
            </ListContextMenu>
          )}
        </div>
        <aside className="flex w-[24rem] shrink-0 flex-col border-l" aria-label="提交详情">
          {selected ? (
            <CommitDetails
              key={selected}
              worktree={worktree}
              sha={selected}
              openPath={openCommit === selected ? openPath : null}
              actions={actions}
            />
          ) : null}
        </aside>
      </div>
    </div>
  );
}
