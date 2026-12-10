"use client";

import { ArrowDown, ArrowUp, Pause, Pilcrow, Play } from "lucide-react";

import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { ago } from "../../activity";
import { LineBlameInfo } from "../line-blame-info";
import { useService } from "./use-service";

/**
 * Bottom strip: left shows who last changed the hovered/selected line, else
 * what the agent touched last, else live watch status. Right hosts the
 * steps between change blocks and the ignore-whitespace toggle whenever a main-area
 * diff is open.
 */
export function StatusBar() {
  const {
    worktree,
    onOpen,
    onOpenCommit,
    file,
    touches,
    now,
    last,
    line,
    live,
    diffAt,
    diffTotal,
    diffGo,
    diffReady,
    ignoreWhitespace,
    toggleIgnoreWhitespace,
    paused,
    pending,
    pendingOther,
    pause,
    resume,
  } = useService();

  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 px-4 text-[12px] text-muted-foreground">
      {worktree && file && line ? (
        <LineBlameInfo worktree={worktree} path={file.path} line={line} onOpenCommit={onOpenCommit} />
      ) : last ? (
        <button
          type="button"
          onClick={() => onOpen(last.path)}
          className="flex min-w-0 items-center gap-1.5 hover:text-foreground"
          title="打开这个文件"
        >
          <span>最近改动</span>
          <span className="truncate font-mono text-foreground/80">{last.path}</span>
          <span className="shrink-0">{ago(last.at, now)}</span>
        </button>
      ) : worktree && live ? (
        <span className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground/80">
          <span className="size-1.5 rounded-full bg-git-add/80" aria-hidden />
          实时监听
        </span>
      ) : null}
      <div className="ml-auto flex items-center gap-3">
        {touches.length > 1 && <span>本次会话改动了 {touches.length} 个文件</span>}
        {worktree &&
          (paused ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={resume}
                  className="flex h-5 items-center gap-1 rounded bg-surface-raised px-1.5 text-[11.5px] text-foreground ring-1 ring-surface-raised-border hover:text-signal"
                >
                  <Play className="size-3" />
                  {pending > 0
                    ? `已暂停 · ${pending} 个文件有新改动`
                    : pendingOther
                      ? "已暂停 · 有新的 git 变动"
                      : "已暂停更新"}
                </button>
              </TooltipTrigger>
              <TooltipContent>继续实时更新，显示暂停期间的改动</TooltipContent>
            </Tooltip>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="暂停实时更新"
                  onClick={pause}
                  className="flex size-5 items-center justify-center rounded hover:bg-black/[0.05] hover:text-foreground dark:hover:bg-white/[0.07]"
                >
                  <Pause className="size-3" />
                </button>
              </TooltipTrigger>
              <TooltipContent>暂停实时更新：页面保持不动，agent 的改动先记下，继续时再显示</TooltipContent>
            </Tooltip>
          ))}
        {diffGo && (
          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-pressed={ignoreWhitespace}
                  onClick={toggleIgnoreWhitespace}
                  className={cn(
                    "flex h-5 items-center gap-1 rounded px-1.5 text-[11.5px] transition-colors hover:bg-black/[0.05] hover:text-foreground dark:hover:bg-white/[0.07]",
                    ignoreWhitespace && "bg-surface-raised text-foreground ring-1 ring-surface-raised-border",
                  )}
                >
                  <Pilcrow className="size-3" />
                  忽略空白
                </button>
              </TooltipTrigger>
              <TooltipContent>忽略仅缩进或空格不同的行（同 git diff -w）</TooltipContent>
            </Tooltip>
            {diffTotal > 0 ? (
              <div className="flex items-center gap-0.5 rounded-md bg-black/[0.04] px-1 py-0.5 dark:bg-white/[0.05]">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="上一处改动"
                      onClick={() => diffGo(-1)}
                      className="flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-surface-raised hover:text-foreground"
                    >
                      <ArrowUp className="size-3" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="flex items-center gap-2">
                    上一处改动
                    <Kbd>⇧F7</Kbd>
                  </TooltipContent>
                </Tooltip>
                <span className="min-w-16 px-1 text-center text-[11.5px] text-foreground/85 tabular-nums">
                  {diffAt < 0 ? `${diffTotal} 处改动` : `${diffAt + 1} / ${diffTotal} 处`}
                </span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="下一处改动"
                      onClick={() => diffGo(1)}
                      className="flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-surface-raised hover:text-foreground"
                    >
                      <ArrowDown className="size-3" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="flex items-center gap-2">
                    下一处改动
                    <Kbd>F7</Kbd>
                  </TooltipContent>
                </Tooltip>
              </div>
            ) : ignoreWhitespace && diffReady ? (
              <span className="text-[11.5px]">仅空白变动</span>
            ) : null}
          </div>
        )}
      </div>
    </footer>
  );
}
