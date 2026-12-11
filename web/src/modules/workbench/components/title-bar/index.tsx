"use client";

import { Search, Settings } from "lucide-react";

import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { ConnectionWarning } from "../connection-warning";
import { ProjectSwitcher } from "../project-switcher";
import { Wordmark } from "../wordmark";
import { WorktreeSwitcher } from "../worktree-switcher";
import { WorktreeTabs } from "../worktree-tabs";
import { useService } from "./use-service";

/** The top bar: project switcher, open worktree tabs and the switcher to open more, ahead / behind the upstream, the connection state, quick open and settings. */
export function TitleBar() {
  const { project, worktree, onProject, onWorktree, upstream, found, showQuickOpen, showSettings } = useService();
  return (
    <header className="title-bar flex h-12 shrink-0 items-center gap-1 px-3" data-tauri-drag-region="deep">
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
      {worktree && found && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label="快速打开文件"
              onClick={showQuickOpen}
              className="flex h-7 shrink-0 items-center gap-2 rounded-lg border border-border/80 bg-island/70 px-2.5 text-[12px] text-muted-foreground transition-colors hover:bg-island hover:text-foreground dark:bg-surface-raised/60 dark:hover:bg-surface-raised"
            >
              <Search className="size-3.5 stroke-[1.7]" />
              <span className="hidden sm:inline">快速打开</span>
              <KbdGroup className="hidden sm:inline-flex">
                <Kbd className="h-4 min-w-4 px-1 text-[10px]">⌘</Kbd>
                <Kbd className="h-4 min-w-4 px-1 text-[10px]">P</Kbd>
              </KbdGroup>
            </button>
          </TooltipTrigger>
          <TooltipContent className="flex items-center gap-2">
            快速打开文件
            <KbdGroup>
              <Kbd>⌘</Kbd>
              <Kbd>P</Kbd>
            </KbdGroup>
          </TooltipContent>
        </Tooltip>
      )}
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
