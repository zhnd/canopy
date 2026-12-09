"use client";

import { PanelRight } from "lucide-react";
import type { CSSProperties } from "react";

import { ListContextMenu } from "@/components/list-context-menu";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
 * changed files in a resizable, collapsible panel on the right.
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
    layout,
    detailsPanel,
    detailsCollapsed,
    setDetailsCollapsed,
    toggleDetails,
  } = useService();

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={{ "--graph-date-col": dateCol } as CSSProperties}>
      <div className="flex h-10 shrink-0 items-center gap-2 border-b px-3">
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
          <span className="shrink-0 text-[12px] text-muted-foreground">
            {rows.length}
            {q.hasNextPage ? "+" : ""} 个匹配的提交
          </span>
        )}
        <div className="ml-auto flex shrink-0 items-center">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={detailsCollapsed ? "显示提交详情" : "隐藏提交详情"}
                aria-pressed={!detailsCollapsed}
                onClick={toggleDetails}
                className={cn("size-7 text-muted-foreground", !detailsCollapsed && "bg-chrome-active text-foreground")}
              >
                <PanelRight className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{detailsCollapsed ? "显示提交详情" : "隐藏提交详情"}</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <ResizablePanelGroup className="min-h-0 flex-1" {...layout}>
        <ResizablePanel id="graph" minSize="280px">
          <div className="@container flex h-full min-w-0 flex-col">
            <div
              className={cn("grid shrink-0 gap-3 border-b px-3 py-1.5 text-[11.5px] text-muted-foreground", GRAPH_COLS)}
            >
              <span>提交</span>
              <span className="hidden @[560px]:inline">作者</span>
              <span className="hidden @[420px]:inline">日期</span>
              <span className="hidden @[680px]:inline">提交号</span>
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
        </ResizablePanel>
        <ResizableHandle className="bg-border" />
        <ResizablePanel
          id="details"
          panelRef={detailsPanel}
          collapsible
          collapsedSize="0px"
          defaultSize="340px"
          minSize="240px"
          maxSize="48%"
          groupResizeBehavior="preserve-pixel-size"
          onResize={(size) => setDetailsCollapsed(size.inPixels === 0)}
        >
          <aside className="flex h-full flex-col" aria-label="提交详情">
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
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
