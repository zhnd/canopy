"use client";

import { Check, CheckCircle2, ChevronLeft, ChevronRight, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { DiffViewer } from "@/modules/files/components/diff-viewer";

import { CommentThread } from "../comment-thread";
import { useService } from "./use-service";

/**
 * The Changes view's main area: one changed file's diff at a time, stepped
 * through like a review (⌥↓ / ⌥↑). File navigation sits cleanly in the single
 * top header while hunk navigation anchors in the bottom status bar.
 */
export function ChangeReview() {
  const { worktree, changes, index, current, count, isReviewed, toggleReviewed, go, onOpenFile, comments } =
    useService();

  if (!changes) return <p className="p-4 text-sm text-muted-foreground">正在读取 git status…</p>;
  if (!current)
    return (
      <Empty className="border-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CheckCircle2 />
          </EmptyMedia>
          <EmptyTitle className="text-sm">工作区是干净的</EmptyTitle>
          <EmptyDescription className="text-xs">agent 修改文件后，改动会实时出现在这里</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );

  const leading = (
    <div className="flex shrink-0 items-center gap-0.5 text-[12px] text-muted-foreground">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-6"
            aria-label="上一个改动文件"
            onClick={() => go(-1)}
            disabled={count < 2}
          >
            <ChevronLeft className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2">
          上一个改动文件
          <KbdGroup>
            <Kbd>⌥</Kbd>
            <Kbd>↑</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>
      <span className="px-1 tabular-nums">
        <span className="text-foreground">{index >= 0 ? index + 1 : "–"}</span> / {count}
      </span>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-6"
            aria-label="下一个改动文件"
            onClick={() => go(1)}
            disabled={count < 2}
          >
            <ChevronRight className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2">
          下一个改动文件
          <KbdGroup>
            <Kbd>⌥</Kbd>
            <Kbd>↓</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>
    </div>
  );

  const actions = (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={isReviewed}
            className={cn(
              "h-6 gap-1 px-2 text-[12px] text-muted-foreground hover:text-foreground",
              isReviewed && "bg-git-add/12 text-git-add hover:bg-git-add/18 hover:text-git-add",
            )}
            onClick={toggleReviewed}
          >
            <Check className="size-3.5" />
            {isReviewed ? "已审阅" : "标为已阅"}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{isReviewed ? "取消已审阅标记" : "标记为已审阅并跳到下一个未阅文件"}</TooltipContent>
      </Tooltip>
      {current.kind !== "deleted" && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 gap-1 px-2 text-[12px] text-muted-foreground hover:text-foreground"
              onClick={() => onOpenFile(current.path)}
            >
              <FileText className="size-3.5" />
              打开文件
            </Button>
          </TooltipTrigger>
          <TooltipContent>在文件视图中打开源文件</TooltipContent>
        </Tooltip>
      )}
    </>
  );

  return (
    <DiffViewer
      key={`${worktree}:${current.path}:review`}
      worktree={worktree}
      path={current.path}
      oldPath={current.old_path}
      leading={leading}
      actions={actions}
      comments={{
        ...comments,
        render: (annotation, fileDiff) => (
          <CommentThread
            worktree={worktree}
            path={current.path}
            side={annotation.side}
            line={annotation.lineNumber}
            fileDiff={fileDiff}
          />
        ),
      }}
    />
  );
}
