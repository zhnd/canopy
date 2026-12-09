"use client";

import { PaneMessage } from "@/components/pane";
import { Switch } from "@/components/ui/switch";
import { VirtualList } from "@/components/virtual-list";

import { BasePicker } from "../base-picker";
import { ChangedFiles } from "../changed-files";
import { FileViewToggle } from "../file-view-toggle";
import { GitMainSwitch } from "../git-main-switch";
import { HistoryItem } from "../history-item";
import { useService } from "./use-service";

/**
 * "What did this branch change since it forked from X?" — the question you
 * ask when reviewing an agent's worktree (GitLens Search & Compare, WebStorm
 * Compare with Branch). Diff runs from the merge base, so other people's work
 * landing on X afterwards does not show up. Fills the Git view's main area:
 * changed files on the left, the commits on the right; both open in the
 * detail dialog.
 */
export function CompareView() {
  const {
    worktree,
    actions,
    selectedPath,
    onOpenFile,
    repoLoading,
    base,
    withUncommitted,
    error,
    d,
    view,
    setView,
    add,
    del,
    suggestions,
    onBaseChange,
    onWithUncommittedChange,
  } = useService();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-3 border-b px-3 text-[12.5px]">
        <GitMainSwitch />
        <span className="shrink-0 text-muted-foreground">基准</span>
        <div className="flex w-72 min-w-0">
          <BasePicker worktree={worktree} value={base} suggestions={suggestions} onChange={onBaseChange} />
        </div>
        <label htmlFor="compare-with-uncommitted" className="flex shrink-0 items-center gap-2 text-muted-foreground">
          <Switch
            id="compare-with-uncommitted"
            size="sm"
            checked={withUncommitted}
            onCheckedChange={onWithUncommittedChange}
          />
          包含未提交的改动
        </label>
        {d && (
          <span className="ml-auto truncate text-muted-foreground">
            领先 <span className="text-foreground tabular-nums">{d.ahead}</span>，落后{" "}
            <span className="text-foreground tabular-nums">{d.behind}</span>，从分叉点{" "}
            <button
              type="button"
              className="font-mono text-signal hover:underline"
              onClick={() => actions.openCommit(d.merge_base)}
            >
              {d.merge_base.slice(0, 7)}
            </button>{" "}
            算起
          </span>
        )}
      </div>

      {!base ? (
        <PaneMessage>{repoLoading ? "读取仓库信息…" : "选一个要对比的分支"}</PaneMessage>
      ) : error ? (
        <PaneMessage tone="error">{error.message}</PaneMessage>
      ) : !d ? (
        <PaneMessage>对比中…</PaneMessage>
      ) : (
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center gap-2 border-b px-3.5 py-1.5 text-[12.5px] font-bold text-muted-foreground">
              <span>{d.files.length} 个文件</span>
              <span className="font-mono text-[11.5px] font-normal">
                <span className="text-git-add">+{add}</span> <span className="text-git-del">−{del}</span>
              </span>
              {withUncommitted && <span className="font-normal">（含未提交的改动，蓝点标出）</span>}
              <span className="ml-auto">
                <FileViewToggle view={view} onChange={setView} />
              </span>
            </div>
            {d.files.length === 0 ? (
              <PaneMessage>和 {d.base} 没有差别</PaneMessage>
            ) : (
              <ChangedFiles
                className="px-1.5 py-1.5"
                files={d.files}
                view={view}
                selectedPath={selectedPath}
                onOpen={(f) => onOpenFile(d.base, f.path)}
                mark={(f) =>
                  /^0+$/.test(f.new_oid) && f.status !== "D" ? (
                    <span className="size-1.5 shrink-0 rounded-full bg-signal" title="含未提交的改动" />
                  ) : null
                }
              />
            )}
          </div>
          <aside className="flex w-[24rem] shrink-0 flex-col border-l" aria-label="对比的提交">
            <div className="shrink-0 border-b px-3.5 py-1.5 text-[12.5px] font-bold text-muted-foreground">
              {d.commits.length}
              {d.commits_truncated ? "+" : ""} 个提交
            </div>
            {d.commits.length === 0 ? (
              <PaneMessage>没有新提交，改动都还没提交</PaneMessage>
            ) : (
              <VirtualList
                className="px-1.5 py-1.5"
                items={d.commits}
                getKey={(c) => c.sha}
                estimateSize={56}
                renderItem={(c) => (
                  <HistoryItem commit={c} note={null} selected={false} onClick={() => actions.openCommit(c.sha)} />
                )}
              />
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
