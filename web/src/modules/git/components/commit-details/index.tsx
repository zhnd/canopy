"use client";

import { FileStack, GitCompareArrows } from "lucide-react";

import { Button } from "@/components/ui/button";
import { absTime, relTime } from "@/lib/time";

import { Avatar } from "../avatar";
import { ChangedFiles } from "../changed-files";
import { FileViewToggle } from "../file-view-toggle";
import { RefBadge } from "../ref-badge";
import type { Props } from "./types";
import { useService } from "./use-service";

/** Right-hand panel: the selected commit's message and changed files. */
export function CommitDetails(props: Props) {
  const { openPath, actions } = props;
  const { q, view, setView, body, add, del } = useService(props);
  if (q.error) return <p className="p-4 text-sm text-destructive">{q.error.message}</p>;
  if (!q.data) return <p className="p-4 text-sm text-muted-foreground">读取提交…</p>;
  const c = q.data;
  return (
    // the message keeps its place; the file list (possibly thousands) scrolls on its own
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="max-h-[45%] shrink-0 overflow-y-auto border-b p-4">
        <p className="text-[14px] leading-snug font-bold">{c.subject}</p>
        {body && (
          <p className="mt-2 line-clamp-[12] text-[12.5px] leading-relaxed whitespace-pre-wrap text-foreground/75">
            {body}
          </p>
        )}
        <div className="mt-3 flex items-center gap-2 text-[12px] text-muted-foreground">
          <Avatar name={c.author} size={20} />
          <span className="text-foreground/85">{c.author}</span>
          <span title={absTime(c.time)}>{relTime(c.time)}</span>
          <span className="ml-auto font-mono">{c.sha.slice(0, 7)}</span>
        </div>
        {c.refs.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {c.refs.slice(0, 8).map((r) => (
              <RefBadge key={`${r.kind}:${r.name}`} r={r} />
            ))}
            {c.refs.length > 8 && <span className="text-[11px] text-muted-foreground">+{c.refs.length - 8}</span>}
          </div>
        )}
        <div className="mt-3 flex gap-1.5">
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
