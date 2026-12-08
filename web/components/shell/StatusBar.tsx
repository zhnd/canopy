"use client";

import { ago, useNow, useTouches } from "@/lib/activity";
import { useQuery } from "@tanstack/react-query";

import { api, keys, type Worktree } from "@/lib/api";
import { useLineBlame } from "@/lib/state/line-blame";
import { relTime } from "@/lib/time";

/**
 * Bottom strip: who last changed the line under the pointer (or the selected
 * line), else what the agent touched last; where HEAD is.
 */
export function StatusBar({
  wt,
  worktree,
  file,
  onOpen,
  onOpenCommit,
}: {
  wt: string | null;
  worktree: Worktree | undefined;
  /** The working file shown in the editor and its selected line, if blame applies. */
  file: { path: string; line: number | null } | null;
  onOpen: (path: string) => void;
  onOpenCommit: (sha: string) => void;
}) {
  const touches = useTouches(wt);
  const now = useNow(5_000);
  const last = touches[0];
  const hoverLine = useLineBlame((s) => s.hoverLine);
  const line = file ? (hoverLine ?? file.line) : null;

  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 px-4 text-[12px] text-muted-foreground">
      {wt && file && line ? (
        <LineBlameInfo wt={wt} path={file.path} line={line} onOpenCommit={onOpenCommit} />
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
        {worktree?.head && (
          <span className="font-mono" title={worktree.head}>
            HEAD {worktree.head.slice(0, 7)}
          </span>
        )}
      </div>
    </footer>
  );
}

/** GitLens current-line blame. The file's blame is fetched once and shared with the blame gutter. */
function LineBlameInfo({
  wt,
  path,
  line,
  onOpenCommit,
}: {
  wt: string;
  path: string;
  line: number;
  onOpenCommit: (sha: string) => void;
}) {
  const q = useQuery({
    queryKey: keys.blame(wt, path),
    queryFn: ({ signal }) => api.blame(wt, path, signal),
    retry: false,
    staleTime: 60_000,
  });
  const hit = q.data?.ranges.find(([start, count]) => line >= start && line < start + count);
  const info = hit && q.data?.commits[hit[2]];
  if (!hit || !info) return null;
  return info.uncommitted ? (
    <span>
      第 {line} 行<span className="ml-2 text-foreground/80">尚未提交的改动</span>
    </span>
  ) : (
    <button
      type="button"
      onClick={() => onOpenCommit(hit[2])}
      className="flex min-w-0 items-center gap-2 hover:text-foreground"
      title="打开这次提交"
    >
      <span className="shrink-0">第 {line} 行</span>
      <span className="shrink-0 text-foreground/80">{info.author}</span>
      <span className="shrink-0">{relTime(info.time)}</span>
      <span className="min-w-0 truncate">{info.summary}</span>
      <span className="shrink-0 font-mono">{hit[2].slice(0, 7)}</span>
    </button>
  );
}
