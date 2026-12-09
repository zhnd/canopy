"use client";

import { Lock, X } from "lucide-react";

import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu";
import { cn } from "@/lib/utils";

import type { WorktreeTabsProps } from "./types";
import { useService } from "./use-service";

/**
 * The project's open worktrees, one tab each. Showing a worktree opens its
 * tab; closing one forgets only the tab, not the worktree's page state.
 * A tab whose worktree turned out to be gone is struck through until
 * closed. Middle-click closes; the last tab cannot be closed (a gone one is
 * closed from its notice).
 */
export function WorktreeTabs(props: WorktreeTabsProps) {
  const { tabs, worktree, changeCount, select, closeTab, closeOthers } = useService(props);
  const closable = tabs.length > 1;

  return (
    <div
      role="tablist"
      aria-label="打开的工作区"
      className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]"
    >
      {tabs.map((w) => {
        const label = w.label;
        const isActive = w.path === worktree;
        return (
          <ContextMenu key={w.path}>
            <ContextMenuTrigger asChild>
              <div
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                title={w.gone ? `${w.path}（已删除）` : w.path}
                onClick={() => select(w.path)}
                onKeyDown={(e) => e.key === "Enter" && select(w.path)}
                onAuxClick={(e) => e.button === 1 && closable && closeTab(w.path)}
                className={cn(
                  "group flex h-8 max-w-64 shrink-0 cursor-default items-center gap-1.5 rounded-lg pl-2.5 font-mono text-[12.5px] text-muted-foreground transition-colors select-none hover:bg-black/[0.045] hover:text-foreground dark:hover:bg-white/[0.06]",
                  closable ? "pr-1" : "pr-2.5",
                  isActive &&
                    "bg-island text-foreground shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.06)] hover:bg-island dark:hover:bg-island",
                )}
              >
                <span className={cn("truncate", w.gone && "line-through decoration-muted-foreground/60")}>{label}</span>
                {w.main && <span className="shrink-0 font-sans text-[11px] text-muted-foreground">主</span>}
                {w.locked && <Lock className="size-3 shrink-0 text-muted-foreground" aria-label="已锁定" />}
                {isActive && changeCount > 0 && (
                  <span
                    className="shrink-0 rounded-full bg-git-mod/12 px-1.5 font-sans text-[11px] leading-[18px] text-git-mod tabular-nums"
                    title={`${changeCount} 个文件有改动`}
                  >
                    {changeCount}
                  </span>
                )}
                {closable && (
                  <button
                    type="button"
                    aria-label={`关闭 ${label}`}
                    title="关闭标签（不删除工作区）"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(w.path);
                    }}
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-chrome-active hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100",
                      isActive && "opacity-100",
                    )}
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>
            </ContextMenuTrigger>
            <ContextMenuContent>
              <ContextMenuItem disabled={!closable} onSelect={() => closeTab(w.path)}>
                关闭
              </ContextMenuItem>
              <ContextMenuItem disabled={!closable} onSelect={() => closeOthers(w.path)}>
                关闭其他
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        );
      })}
    </div>
  );
}
