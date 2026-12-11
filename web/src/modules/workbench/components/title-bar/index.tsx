"use client";

import { Play } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { ConnectionWarning } from "../connection-warning";
import { ProjectTabs } from "../project-tabs";
import { WorktreeSwitcher } from "../worktree-switcher";
import { WorktreeTabs } from "../worktree-tabs";
import { useService } from "./use-service";

/**
 * The top bar: the open projects as tabs, then the shown project's open
 * worktrees and the switcher to open more, ahead / behind the upstream, and,
 * at the end, marks for paused updates and a lost connection. A plain
 * folder (not a git repository) shows its project tab alone. Quick open,
 * settings and pausing are in the menu bar.
 */
export function TitleBar() {
  const { project, worktree, onWorktree, upstream, found, git, paused, pausedLabel, resume } = useService();
  return (
    <header className="title-bar flex h-12 shrink-0 items-center gap-1 px-3" data-tauri-drag-region="deep">
      <ProjectTabs />
      {project && found && git && (
        <>
          <span className="mx-1 shrink-0 text-[15px] text-muted-foreground/40 select-none" aria-hidden>
            /
          </span>
          <WorktreeTabs project={project} />
          <WorktreeSwitcher project={project} worktree={worktree} onWorktree={onWorktree} />
          {upstream && (upstream.ahead > 0 || upstream.behind > 0) && (
            <span
              className="shrink-0 font-mono text-[12.5px] text-muted-foreground"
              title={`相对 ${upstream.upstream}：${upstream.ahead} 个提交未推送，${upstream.behind} 个提交未拉取`}
            >
              {upstream.ahead > 0 && <span className="text-foreground">↑{upstream.ahead}</span>}{" "}
              {upstream.behind > 0 && <span className="text-foreground">↓{upstream.behind}</span>}
            </span>
          )}
        </>
      )}
      <div className="title-bar-spacer min-w-4 flex-1" />
      {worktree && paused && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={resume}
              className="flex h-6 shrink-0 items-center gap-1 rounded-lg bg-signal-soft px-2 text-[12.5px] text-signal hover:bg-signal/20"
            >
              <Play className="size-3" />
              {pausedLabel}
            </button>
          </TooltipTrigger>
          <TooltipContent>继续实时更新，显示暂停期间的改动（菜单「显示」里可再次暂停）</TooltipContent>
        </Tooltip>
      )}
      <ConnectionWarning />
    </header>
  );
}
