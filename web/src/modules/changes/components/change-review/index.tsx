"use client";

import { ArrowDown, ArrowUp, CheckCircle2, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Kbd } from "@/components/ui/kbd";
import { DiffViewer } from "@/modules/files/components/diff-viewer";

import { useService } from "./use-service";

/**
 * The Changes view's main area: one changed file's diff at a time, stepped
 * through like a review (⌥↓ / ⌥↑). The file list stays in the side bar and the
 * editor's tabs are left alone; "打开文件" goes back to the explorer.
 */
export function ChangeReview() {
  const { worktree, changes, index, current, count, go, onOpenFile } = useService();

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

  const banner = (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b px-3 text-[12.5px] text-muted-foreground">
      <span>
        第 <span className="text-foreground tabular-nums">{index + 1}</span> /{" "}
        <span className="tabular-nums">{count}</span> 个改动
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-6"
        aria-label="上一个改动的文件"
        title="上一个改动的文件（⌥↑）"
        onClick={() => go(-1)}
        disabled={count < 2}
      >
        <ArrowUp className="size-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-6"
        aria-label="下一个改动的文件"
        title="下一个改动的文件（⌥↓）"
        onClick={() => go(1)}
        disabled={count < 2}
      >
        <ArrowDown className="size-3.5" />
      </Button>
      <span className="hidden items-center gap-1 lg:flex">
        <Kbd>⌥</Kbd>
        <Kbd>↓</Kbd>
        切换文件
      </span>
      {current.kind !== "deleted" && (
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto h-7 gap-1.5 text-[12px]"
          onClick={() => onOpenFile(current.path)}
        >
          <FileText className="size-3.5" />
          打开文件
        </Button>
      )}
    </div>
  );

  return (
    <DiffViewer
      key={`${worktree}:${current.path}:review`}
      worktree={worktree}
      path={current.path}
      oldPath={current.old_path}
      banner={banner}
    />
  );
}
