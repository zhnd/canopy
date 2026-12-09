"use client";

import { Settings } from "lucide-react";

import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { ConnectionWarning } from "../connection-warning";
import { ProjectSwitcher } from "../project-switcher";
import { Wordmark } from "../wordmark";
import { WorktreeSwitcher } from "../worktree-switcher";
import { WorktreeTabs } from "../worktree-tabs";
import { useService } from "./use-service";

/** The top bar: project switcher, open worktree tabs and the switcher to open more, ahead / behind the upstream, the connection state, the settings. */
export function TitleBar() {
  const { project, worktree, onProject, onWorktree, upstream, found, showSettings } = useService();
  return (
    <header className="title-bar flex h-12 shrink-0 items-center gap-1 px-3">
      <Wordmark />
      <ProjectSwitcher project={project} onProject={onProject} />
      {project && found && (
        <>
          <span className="mx-1 h-4 w-px shrink-0 bg-border" aria-hidden />
          <WorktreeTabs project={project} />
          <WorktreeSwitcher project={project} worktree={worktree} onWorktree={onWorktree} />
          {upstream && (upstream.ahead > 0 || upstream.behind > 0) && (
            <span
              className="shrink-0 font-mono text-[12px] text-muted-foreground"
              title={`相对 ${upstream.upstream}：${upstream.ahead} 个提交未推送，${upstream.behind} 个提交未拉取`}
            >
              {upstream.ahead > 0 && <span className="text-foreground">↑{upstream.ahead}</span>}{" "}
              {upstream.behind > 0 && <span className="text-foreground">↓{upstream.behind}</span>}
            </span>
          )}
        </>
      )}
      <div className="title-bar-spacer flex-1" />
      <ConnectionWarning />
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label="设置"
            onClick={showSettings}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-black/[0.045] hover:text-foreground dark:hover:bg-white/[0.06]"
          >
            <Settings className="size-4 stroke-[1.6]" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2">
          设置
          <KbdGroup>
            <Kbd>⌘</Kbd>
            <Kbd>,</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>
    </header>
  );
}
