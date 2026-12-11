"use client";

import { Pencil, Trash2 } from "lucide-react";

import { TimeLabel } from "@/components/time-label";

import { CommentEditor } from "../comment-editor";
import type { CommentCardProps } from "./types";
import { useService } from "./use-service";

const ACTION =
  "flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-chrome-hover hover:text-foreground";

/** One saved comment under its lines: what it says, and edit or delete. */
export function CommentCard(props: CommentCardProps) {
  const { comment, outdated } = props;
  const { editing, startEditing, cancelEditing, save, remove, lines, parts } = useService(props);
  return (
    <div className="group/comment rounded-md border bg-island px-3 py-2 font-sans">
      <div className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
        <span>{comment.side === "deletions" ? `旧代码${lines}` : lines}</span>
        <TimeLabel sec={Math.floor(comment.createdAt / 1000)} />
        {outdated && (
          <span className="text-git-mod" title="写评论之后，这几行代码被改掉了，在文件里找不到原样">
            已过时
          </span>
        )}
        {!editing && (
          <span className="ml-auto flex opacity-0 transition-opacity group-hover/comment:opacity-100 focus-within:opacity-100">
            <button type="button" aria-label="编辑评论" title="编辑" onClick={startEditing} className={ACTION}>
              <Pencil className="size-3.5" />
            </button>
            <button type="button" aria-label="删除评论" title="删除" onClick={remove} className={ACTION}>
              <Trash2 className="size-3.5" />
            </button>
          </span>
        )}
      </div>
      {outdated && (
        <pre className="mt-1.5 max-h-24 overflow-hidden rounded bg-chrome-hover px-2 py-1 font-mono text-[11.5px] leading-snug text-muted-foreground">
          {comment.code.replace(/\n$/, "")}
        </pre>
      )}
      {editing ? (
        <div className="mt-1.5">
          <CommentEditor
            initial={comment.text}
            code={comment.code}
            submitLabel="保存"
            onSave={save}
            onCancel={cancelEditing}
          />
        </div>
      ) : (
        <div className="mt-1 flex flex-col gap-1.5">
          {parts.map((p, i) =>
            p.kind === "text" ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text, never reordered
              <p key={i} className="text-[13px] leading-relaxed whitespace-pre-wrap text-foreground">
                {p.text}
              </p>
            ) : (
              // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text, never reordered
              <div key={i} className="overflow-hidden rounded border-l-2 border-git-add bg-chrome-hover">
                <div className="px-2 pt-1 text-[11.5px] text-muted-foreground">建议修改为</div>
                <pre className="overflow-x-auto px-2 pb-1.5 font-mono text-[12.5px] leading-snug text-foreground">
                  {p.code === "" ? "（删掉这几行）" : p.code}
                </pre>
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}
