"use client";

import { useService } from "./use-service";

/** Shown only while the change stream is down: the page is not updating. */
export function ConnectionWarning() {
  const { live } = useService();
  if (live) return null;
  return (
    <div
      className="flex items-center gap-2 pr-1.5 text-muted-foreground"
      title="暂时无法监听这个工作树的文件改动，改动不会自动刷新。会自动重试"
    >
      <span className="size-2 rounded-full bg-git-del" aria-hidden />
      <span className="text-xs">未在监听改动，正在重试</span>
    </div>
  );
}
