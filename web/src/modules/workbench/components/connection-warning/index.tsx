"use client";

import { useService } from "./use-service";

/** Shown only while the change stream is down: the page is not updating. */
export function ConnectionWarning() {
  const { live } = useService();
  if (live) return null;
  return (
    <div
      className="flex items-center gap-2 pr-1.5 text-muted-foreground"
      title="与 Canopy 服务的连接断开了，文件改动不会自动刷新。服务恢复后会自动重连"
    >
      <span className="size-2 rounded-full bg-git-del" aria-hidden />
      <span className="text-xs">已断开，正在重连</span>
    </div>
  );
}
