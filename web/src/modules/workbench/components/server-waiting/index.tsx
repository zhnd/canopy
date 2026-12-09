import type { ServerWaitingProps } from "./types";

/** Shown instead of the workbench while the project list cannot be loaded. */
export function ServerWaiting({ error }: ServerWaitingProps) {
  return (
    <div className="flex h-screen items-center justify-center bg-canvas text-sm text-muted-foreground" role="status">
      {error ? `连接 Canopy 服务失败：${error}` : "正在连接 Canopy 服务…"}
    </div>
  );
}
