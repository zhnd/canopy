"use client";

import { ArrowDown, ArrowUp, CheckCircle2, FileText } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Kbd } from "@/components/ui/kbd";
import type { Change } from "@/lib/api";

import { DiffViewer, type EditorEnv } from "./Viewer";

/**
 * The Changes view's main area: one changed file's diff at a time, stepped
 * through like a review (⌥↓ / ⌥↑). The file list stays in the side bar and the
 * editor's tabs are left alone; "打开文件" goes back to the explorer.
 */
export function ChangeReview({
  env,
  changes,
  path,
  onSelect,
  onOpenFile,
}: {
  env: EditorEnv;
  changes: Change[] | undefined;
  /** The change under review (falls back to the first). */
  path: string | null;
  onSelect: (path: string) => void;
  onOpenFile: (path: string) => void;
}) {
  const index = Math.max(0, changes?.findIndex((c) => c.path === path) ?? 0);
  const current = changes?.[index] ?? null;
  const count = changes?.length ?? 0;
  const go = (dir: 1 | -1) => {
    if (!changes || count < 2) return;
    onSelect(changes[(index + dir + count) % count].path);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.metaKey || e.ctrlKey || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
      e.preventDefault();
      go(e.key === "ArrowDown" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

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
        第 <span className="text-foreground tabular-nums">{index + 1}</span> / <span className="tabular-nums">{count}</span>{" "}
        个改动
      </span>
      <Button variant="ghost" size="icon" className="size-6" aria-label="上一个改动的文件" title="上一个改动的文件（⌥↑）" onClick={() => go(-1)} disabled={count < 2}>
        <ArrowUp className="size-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="size-6" aria-label="下一个改动的文件" title="下一个改动的文件（⌥↓）" onClick={() => go(1)} disabled={count < 2}>
        <ArrowDown className="size-3.5" />
      </Button>
      <span className="hidden items-center gap-1 lg:flex">
        <Kbd>⌥</Kbd>
        <Kbd>↓</Kbd>
        切换文件
      </span>
      {current.kind !== "deleted" && (
        <Button variant="ghost" size="sm" className="ml-auto h-7 gap-1.5 text-[12px]" onClick={() => onOpenFile(current.path)}>
          <FileText className="size-3.5" />
          打开文件
        </Button>
      )}
    </div>
  );

  return (
    <DiffViewer
      key={`${env.wt}:${current.path}:review`}
      env={env}
      path={current.path}
      oldPath={current.old_path}
      banner={banner}
    />
  );
}
