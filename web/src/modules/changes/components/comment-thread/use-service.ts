import { useCommentDraft } from "../../comment-draft-store";
import { useComments, useCommentsStore } from "../../comments-store";
import { stillReads } from "../../libs";
import type { CommentThreadProps } from "./types";

export function useService({ worktree, path, side, line, fileDiff }: CommentThreadProps) {
  const all = useComments(worktree);
  const draft = useCommentDraft((s) => s.draft);
  const closeDraft = useCommentDraft((s) => s.close);
  const add = useCommentsStore((s) => s.add);

  // comments whose lines changed are outdated: the review lists them apart (`use-comment-anchors.ts`)
  const here = all.filter((c) => c.path === path && c.side === side && c.end === line && stillReads(fileDiff, side, c));
  const writing =
    draft && draft.worktree === worktree && draft.path === path && draft.side === side && draft.end === line
      ? draft
      : null;

  const saveDraft = (text: string) => {
    if (!writing) return;
    const { worktree: _, ...where } = writing;
    add(worktree, { ...where, id: crypto.randomUUID(), text, createdAt: Date.now() });
    closeDraft();
  };
  const draftLines = writing
    ? writing.start === writing.end
      ? `第 ${writing.start} 行`
      : `第 ${writing.start}–${writing.end} 行`
    : "";

  return { here, writing, draftLines, saveDraft, closeDraft };
}
