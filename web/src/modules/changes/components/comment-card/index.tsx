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
  const { comment, stale } = props;
  const { editing, startEditing, cancelEditing, save, remove, lines } = useService(props);
  return (
    <div className="group/comment rounded-md border bg-island px-3 py-2 font-sans">
      <div className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
        <span>{comment.side === "deletions" ? `旧代码${lines}` : lines}</span>
        <TimeLabel sec={Math.floor(comment.createdAt / 1000)} />
        {stale && (
          <span className="text-git-mod" title="写评论之后，这几行代码又被改过了">
            代码已变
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
      {editing ? (
        <div className="mt-1.5">
          <CommentEditor initial={comment.text} submitLabel="保存" onSave={save} onCancel={cancelEditing} />
        </div>
      ) : (
        <p className="mt-1 text-[13px] leading-relaxed whitespace-pre-wrap text-foreground">{comment.text}</p>
      )}
    </div>
  );
}
