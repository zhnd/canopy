"use client";

import { TimeLabel } from "@/components/time-label";

import type { LineBlameInfoProps } from "./types";
import { useService } from "./use-service";

/** GitLens current-line blame. The file's blame is fetched once and shared with the blame gutter. */
export function LineBlameInfo(props: LineBlameInfoProps) {
  const { line, onOpenCommit } = props;
  const { hit, info } = useService(props);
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
      <TimeLabel sec={info.time} className="shrink-0" />
      <span className="min-w-0 truncate">{info.summary}</span>
      <span className="shrink-0 font-mono">{hit[2].slice(0, 7)}</span>
    </button>
  );
}
