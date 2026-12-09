"use client";

import { FileStack, GitCompareArrows } from "lucide-react";

import { TimeLabel } from "@/components/time-label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { Avatar } from "../avatar";
import { ChangedFiles } from "../changed-files";
import { FileViewToggle } from "../file-view-toggle";
import { RefBadge } from "../ref-badge";
import type { Props } from "./types";
import { useService } from "./use-service";

/** Right-hand panel: the selected commit's message, pinned actions and changed files. */
export function CommitDetails(props: Props) {
  const { openPath, actions } = props;
  const { q, view, setView, body, setBodyEl, longBody, expanded, toggleExpanded, add, del } = useService(props);
  if (q.error) return <p className="p-4 text-sm text-destructive">{q.error.message}</p>;
  if (!q.data) return <p className="p-4 text-sm text-muted-foreground">读取提交…</p>;
  const c = q.data;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex max-h-[50%] shrink-0 flex-col border-b">
        <div className="min-h-0 overflow-y-auto px-4 pt-4 pb-3">
          <p className="text-[14px] leading-snug font-bold">{c.subject}</p>
          {body && (
            <>
              <p
                ref={setBodyEl}
                className={cn(
                  "mt-2 text-[12.5px] leading-relaxed whitespace-pre-wrap text-foreground/75",
                  !expanded && "line-clamp-4",
                )}
              >
                {body}
              </p>
              {longBody && (
                <button
                  type="button"
                  onClick={toggleExpanded}
                  className="mt-1 text-[11.5px] text-signal hover:underline"
                >
                  {expanded ? "收起" : "展开全文"}
                </button>
              )}
            </>
          )}
          <div className="mt-3 flex items-center gap-2 text-[12px] text-muted-foreground">
            <Avatar name={c.author} size={20} />
            <span className="truncate text-foreground/85">{c.author}</span>
            <TimeLabel sec={c.time} className="shrink-0" />
            <span className="ml-auto shrink-0 font-mono">{c.sha.slice(0, 7)}</span>
          </div>
          {c.refs.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1">
              {c.refs.slice(0, 8).map((r) => (
                <RefBadge key={`${r.kind}:${r.name}`} r={r} />
              ))}
              {c.refs.length > 8 && <span className="text-[11px] text-muted-foreground">+{c.refs.length - 8}</span>}
            </div>
          )}
        </div>
        {/* Primary actions stay pinned below the scrollable message so they are never clipped */}
        <div className="flex shrink-0 flex-wrap gap-1.5 border-t border-border/60 bg-canvas/30 px-4 py-2.5">
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-[12px]"
            onClick={() => actions.openCommit(c.sha)}
          >
            <FileStack className="size-3.5" />
            查看全部 diff
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-[12px]"
            onClick={() => actions.compareWith(c.sha)}
          >
            <GitCompareArrows className="size-3.5" />
            与工作区对比
          </Button>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 px-3.5 pt-3 pb-1 text-[12.5px] font-bold text-muted-foreground">
        <span>{c.files.length} 个文件</span>
        <span className="font-mono text-[11.5px] font-normal">
          <span className="text-git-add">+{add}</span> <span className="text-git-del">−{del}</span>
        </span>
        <span className="ml-auto">
          <FileViewToggle view={view} onChange={setView} />
        </span>
      </div>
      <ChangedFiles
        className="px-1.5 pb-3"
        files={c.files}
        view={view}
        selectedPath={openPath}
        onOpen={(f) => actions.openFile(c.sha, f.path)}
      />
    </div>
  );
}
