"use client";

import { ChevronLeft, ChevronRight, FileCode2, FileStack, GitCommitHorizontal, X } from "lucide-react";

import { TimeLabel } from "@/components/time-label";
import { DiffViewer } from "@/modules/files/components/diff-viewer";

import { StripButton } from "../strip-button";
import type { Props } from "./types";
import { useService } from "./use-service";

/**
 * A single file as changed by a commit, side by side against the commit's
 * first parent, with full contents (so context expands and F7 works). This is
 * what clicking a file under a commit in the graph or in File History opens.
 */
export function CommitFileDiff(props: Props) {
  const { worktree, sha, path } = props;
  const { onOpenCommit, onOpenRevision, onClose, detail, files, index, file, source, step } = useService(props);

  const banner = (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border/70 bg-muted/60 px-3 text-[13px]">
      <GitCommitHorizontal className="size-3.5 shrink-0 text-muted-foreground" />
      <button
        type="button"
        onClick={() => onOpenCommit(sha)}
        className="shrink-0 font-mono text-signal hover:underline"
        title="查看整个提交"
      >
        {sha.slice(0, 7)}
      </button>
      {detail.data && (
        <>
          <span className="min-w-0 truncate">{detail.data.subject}</span>
          <span className="shrink-0 text-muted-foreground">{detail.data.author}</span>
          <TimeLabel sec={detail.data.time} className="shrink-0 text-muted-foreground" />
        </>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {files.length > 1 && index >= 0 && (
          <>
            <StripButton label="上一个文件" keys="[" onClick={() => step(-1)} disabled={index === 0}>
              <ChevronLeft className="size-3.5" />
            </StripButton>
            <span className="min-w-14 text-center text-[11.5px] text-muted-foreground tabular-nums">
              {index + 1} / {files.length}
            </span>
            <StripButton label="下一个文件" keys="]" onClick={() => step(1)} disabled={index === files.length - 1}>
              <ChevronRight className="size-3.5" />
            </StripButton>
          </>
        )}
        {file && file.status !== "D" && (
          <StripButton label="查看这个版本的完整文件" onClick={() => onOpenRevision(sha, path)}>
            <FileCode2 className="size-3.5" />
          </StripButton>
        )}
        <StripButton label="查看整个提交" onClick={() => onOpenCommit(sha)}>
          <FileStack className="size-3.5" />
        </StripButton>
        <StripButton label="关闭" onClick={onClose}>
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
      dialog
    />
  );
}
