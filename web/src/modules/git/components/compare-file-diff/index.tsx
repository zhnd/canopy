"use client";

import { ChevronLeft, ChevronRight, GitCompareArrows, X } from "lucide-react";

import { DiffViewer } from "@/modules/files/components/diff-viewer";

import { StripButton } from "../strip-button";
import type { Props } from "./types";
import { useService } from "./use-service";

/**
 * One file of "this branch (+ worktree) vs base since the fork point", side by
 * side. Old side: the merge-base blob. New side: HEAD's blob, or the working
 * tree file when uncommitted changes are included.
 */
export function CompareFileDiff(props: Props) {
  const { worktree, base, path } = props;
  const { onOpenCommit, onClose, withUncommitted, comparison, files, index, file, source, step } = useService(props);

  const banner = (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b bg-canvas/50 px-3 text-[12.5px]">
      <GitCompareArrows className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="shrink-0 font-mono">{/^[0-9a-f]{7,40}$/i.test(base) ? base.slice(0, 7) : base}</span>
      <span className="shrink-0 text-muted-foreground">→</span>
      <span className="shrink-0">{withUncommitted ? "工作区" : "HEAD"}</span>
      {comparison.data && (
        <span className="min-w-0 truncate text-muted-foreground">
          从分叉点{" "}
          <button
            type="button"
            className="font-mono text-signal hover:underline"
            onClick={() => onOpenCommit(comparison.data!.merge_base)}
          >
            {comparison.data.merge_base.slice(0, 7)}
          </button>{" "}
          算起
        </span>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {files.length > 1 && index >= 0 && (
          <>
            <StripButton label="上一个文件" onClick={() => step(-1)} disabled={index === 0}>
              <ChevronLeft className="size-3.5" />
            </StripButton>
            <span className="min-w-14 text-center text-[11.5px] text-muted-foreground tabular-nums">
              {index + 1} / {files.length}
            </span>
            <StripButton label="下一个文件" onClick={() => step(1)} disabled={index === files.length - 1}>
              <ChevronRight className="size-3.5" />
            </StripButton>
          </>
        )}
        <StripButton label="关闭对比" onClick={onClose}>
          <X className="size-3.5" />
        </StripButton>
      </div>
    </div>
  );

  return (
    <DiffViewer
      worktree={worktree}
      path={path}
      oldPath={file?.old_path ?? null}
      source={source}
      banner={banner}
      inlineNav
    />
  );
}
