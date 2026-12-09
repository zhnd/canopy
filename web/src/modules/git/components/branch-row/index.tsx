"use client";

import { Cloud, GitBranch } from "lucide-react";

import type { BranchInfo } from "@/api";
import { absTime, relTime } from "@/lib/time";
import { cn } from "@/lib/utils";

import { REPO_ROW } from "../../constants";
import type { RepoActions } from "../repo-pane/types";

/** One branch row (its menu is the list's shared one: `BranchMenuItems`). */
export function BranchRow({ b, remote, actions }: { b: BranchInfo; remote?: boolean; actions: RepoActions }) {
  const Icon = remote ? Cloud : GitBranch;
  return (
    <li data-menu-key={b.name}>
      <button
        type="button"
        onClick={() => actions.showInGraph(`branch:${b.name}`)}
        className={REPO_ROW}
        title={`${b.name}\n最新提交：${b.subject}\n单击在提交图中查看这个分支`}
      >
        <Icon className={cn("size-3.5 shrink-0", b.current ? "text-signal" : "text-muted-foreground")} />
        <span className={cn("min-w-0 truncate", b.current && "font-bold")}>{b.name}</span>
        {b.worktree && !b.current && (
          <span
            className="shrink-0 rounded border px-1 text-[10.5px] text-muted-foreground"
            title={`已在 ${b.worktree} 检出`}
          >
            worktree
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
          {b.gone ? (
            <span className="font-sans" title="远程分支已删除">
              上游已删
            </span>
          ) : (
            <>
              {b.ahead > 0 && (
                <span className="text-foreground" title={`${b.ahead} 个提交未推送`}>
                  ↑{b.ahead}
                </span>
              )}
              {b.behind > 0 && (
                <span className="text-foreground" title={`${b.behind} 个提交未拉取`}>
                  ↓{b.behind}
                </span>
              )}
            </>
          )}
          <span className="font-sans" title={absTime(b.time)}>
            {relTime(b.time)}
          </span>
        </span>
      </button>
    </li>
  );
}
