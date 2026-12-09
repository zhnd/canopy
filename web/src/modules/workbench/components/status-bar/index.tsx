"use client";

import { ago } from "../../activity";
import { LineBlameInfo } from "../line-blame-info";
import { useService } from "./use-service";

/**
 * Bottom strip: who last changed the line under the pointer (or the selected
 * line), else what the agent touched last.
 */
export function StatusBar() {
  const { worktree, onOpen, onOpenCommit, file, touches, now, last, line } = useService();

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
      ) : null}
      <div className="ml-auto flex items-center gap-4">
        {touches.length > 1 && <span>本次会话改动了 {touches.length} 个文件</span>}
      </div>
    </footer>
  );
}
