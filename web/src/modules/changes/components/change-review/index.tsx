"use client";

import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  FoldVertical,
  History,
  MessageSquareWarning,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { relTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { DiffViewer } from "@/modules/files/components/diff-viewer";

import { CommentCard } from "../comment-card";
import { CommentThread } from "../comment-thread";
import { useService } from "./use-service";

/**
 * The Changes view's main area: one changed file's diff at a time, stepped
 * through like a review (⌥↓ / ⌥↑ or ] / [); n / p step through the diff's
 * change blocks, as do the stepper in its header and F7 / ⇧F7. A file changed since it was reviewed shows only what changed since (V for the
 * whole change); lock files and generated code start folded.
 */
export function ChangeReview() {
  const {
    worktree,
    changes,
    index,
    current,
    count,
    isReviewed,
    isStale,
    reviewedAt,
    sinceReview,
    source,
    setWholeChange,
    fold,
    unfold,
    toggleReviewed,
    go,
    onOpenFile,
    comments,
    outdated,
  } = useService();

  if (!changes) return <p className="p-4 text-sm text-muted-foreground">正在读取 git status…</p>;
  if (!current)
    return (
      <Empty className="border-0">
        <EmptyHeader className="gap-3">
          <CheckCircle2 className="size-11 stroke-[1.1] text-muted-foreground/45" aria-hidden />
          <EmptyTitle className="mt-2 text-[18px] font-semibold tracking-tight">工作区是干净的</EmptyTitle>
          <EmptyDescription className="text-[13.5px]">agent 修改文件后，改动会实时出现在这里</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );

  const leading = (
    <div className="flex shrink-0 items-center gap-0.5 text-[12.5px] text-muted-foreground">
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
            <Kbd>[</Kbd>
            <Kbd>⌥↑</Kbd>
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
            <Kbd>]</Kbd>
            <Kbd>⌥↓</Kbd>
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
              "h-6 gap-1 px-2 text-[12.5px] text-muted-foreground hover:text-foreground",
              isReviewed && "bg-git-add/12 text-git-add hover:bg-git-add/18 hover:text-git-add",
            )}
            onClick={toggleReviewed}
          >
            <Check className="size-3.5" />
            {isReviewed ? "已审阅" : "标为已阅"}
          </Button>
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2">
          {isReviewed ? "取消已审阅标记" : "标记为已审阅并跳到下一个未阅文件"}
          <Kbd>R</Kbd>
        </TooltipContent>
      </Tooltip>
      {current.kind !== "deleted" && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 gap-1 px-2 text-[12.5px] text-muted-foreground hover:text-foreground"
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

  const outdatedList = outdated.length > 0 && (
    <details className="group shrink-0 px-4 py-1 text-[12.5px] text-muted-foreground" open>
      <summary className="flex h-6 cursor-pointer list-none items-center gap-2 select-none hover:text-foreground">
        <MessageSquareWarning className="size-3.5 shrink-0 text-git-mod" />
        {outdated.length} 条评论已过时：评论的代码被 agent 改掉了，找不到原样
      </summary>
      <div className="flex max-h-56 flex-col gap-2 overflow-y-auto pt-1 pb-2">
        {outdated.map((c) => (
          <CommentCard key={c.id} worktree={worktree} comment={c} outdated />
        ))}
      </div>
    </details>
  );

  const staleBanner = isStale && (
    <div className="flex h-7 shrink-0 items-center gap-2 px-4 text-[12.5px] text-muted-foreground">
      <History className="size-3.5 shrink-0 text-git-mod" />
      <span className="truncate">
        {reviewedAt === null
          ? "审阅后 agent 又改过这个文件"
          : sinceReview
            ? `只显示审阅（${relTime(reviewedAt / 1000)}）之后 agent 的修改`
            : `审阅（${relTime(reviewedAt / 1000)}）后 agent 又改过这个文件`}
      </span>
      {reviewedAt !== null && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => setWholeChange(sinceReview)}
              className="shrink-0 rounded px-1 text-signal hover:bg-chrome-hover"
            >
              {sinceReview ? "查看相对 HEAD 的全部改动" : "只看审阅后的修改"}
            </button>
          </TooltipTrigger>
          <TooltipContent className="flex items-center gap-2">
            切换
            <Kbd>V</Kbd>
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );

  const placeholder = fold && (
    <Empty className="border-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FoldVertical />
        </EmptyMedia>
        <EmptyTitle className="text-sm">{fold}，diff 默认折叠</EmptyTitle>
        <EmptyDescription className="text-xs">通常由工具生成，很少需要逐行阅读</EmptyDescription>
      </EmptyHeader>
      <Button variant="outline" size="sm" className="h-7 text-[12.5px]" onClick={unfold}>
        显示 diff
      </Button>
    </Empty>
  );

  return (
    <DiffViewer
      key={`${worktree}:${current.path}:${sinceReview ? "since-review" : "review"}`}
      worktree={worktree}
      path={current.path}
      oldPath={sinceReview ? null : current.old_path}
      source={source}
      banner={
        staleBanner || outdatedList ? (
          <>
            {staleBanner}
            {outdatedList}
          </>
        ) : undefined
      }
      placeholder={placeholder || undefined}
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
