"use client";

import type { BranchInfo } from "@/api";
import { TimeLabel } from "@/components/time-label";
import { cn } from "@/lib/utils";

import { REPO_ROW } from "../../constants";
import type { RepoActions } from "../repo-pane/types";

/**
 * One branch row (its menu is the list's shared one: `BranchMenuItems`). No
 * icon per row: the section says what the rows are; the checked-out branch
 * has a dot and its name in bold.
 */
export function BranchRow({ b, actions }: { b: BranchInfo; remote?: boolean; actions: RepoActions }) {
  return (
    <li data-menu-key={b.name}>
      <button
        type="button"
        onClick={() => actions.showInGraph(`branch:${b.name}`)}
        className={REPO_ROW}
        title={`${b.name}\n最新提交：${b.subject}\n单击在提交图中查看这个分支`}
      >
        <span
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            b.current ? "bg-signal" : b.worktree && "bg-muted-foreground/40",
          )}
          title={b.current ? "当前检出的分支" : b.worktree ? `已在 ${b.worktree} 检出` : undefined}
          aria-hidden={!b.current && !b.worktree}
        />
        <span className={cn("min-w-0 truncate", b.current ? "font-semibold" : "text-foreground/85")}>{b.name}</span>
        <span className="ml-auto flex shrink-0 items-center gap-2 pl-2 text-[12.5px] text-muted-foreground tabular-nums">
          {b.gone ? (
            <span className="text-git-del/80" title="远程分支已删除">
              上游已删
            </span>
          ) : (
            <>
              {b.ahead > 0 && (
                <span className="font-mono text-[11.5px]" title={`${b.ahead} 个提交未推送`}>
                  ↑{b.ahead}
                </span>
              )}
              {b.behind > 0 && (
                <span className="font-mono text-[11.5px]" title={`${b.behind} 个提交未拉取`}>
                  ↓{b.behind}
                </span>
              )}
            </>
          )}
          <TimeLabel sec={b.time} className="min-w-12 text-right" />
        </span>
      </button>
    </li>
  );
}
