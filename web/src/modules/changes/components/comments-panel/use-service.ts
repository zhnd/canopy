import { useState } from "react";
import { toast } from "sonner";

import { useDiffNav } from "@/modules/files/diff-nav-store";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { commentsPrompt, sortComments } from "../../comment-prompt";
import { type ReviewComment, useComments, useCommentsStore } from "../../comments-store";
import { useReview } from "../../navigation";

export function useService() {
  const worktree = useOpenWorktree();
  const comments = useComments(worktree);
  const clearAction = useCommentsStore((s) => s.clear);
  const removeMany = useCommentsStore((s) => s.removeMany);
  // comments left out of the next copy; all go by default
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const chosen = comments.filter((c) => !skipped.has(c.id));
  const toggle = (id: string) => {
    const next = new Set(skipped);
    if (!next.delete(id)) next.add(id);
    setSkipped(next);
  };
  const restore = useCommentsStore((s) => s.restore);
  const review = useReview();
  const [open, setOpen] = useState(false);

  const sorted = sortComments(comments);
  const files = [...new Set(sorted.map((c) => c.path))].map((path) => ({
    path,
    comments: sorted.filter((c) => c.path === path),
  }));

  /** Clear them all; the toast can put them back. */
  const clear = () => {
    const was = comments;
    clearAction(worktree);
    toast(`已删除 ${was.length} 条评论`, { action: { label: "撤销", onClick: () => restore(worktree, was) } });
  };

  const copy = async () => {
    if (chosen.length === 0) return;
    const text = commentsPrompt(worktree, chosen);
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      // the clipboard needs a secure page: 127.0.0.1 or https, not plain http over the network
      toast.error("无法写入剪贴板", { description: e instanceof Error ? e.message : String(e) });
      return;
    }
    // copied means sent: remove them, with a way back in case the paste went nowhere; the skipped ones stay
    const sent = chosen;
    removeMany(
      worktree,
      sent.map((c) => c.id),
    );
    setOpen(false);
    toast.success(`已复制 ${sent.length} 条评论，粘贴给 agent 即可`, {
      description: sent.length === comments.length ? "评论已清空" : `未勾选的 ${comments.length - sent.length} 条留着`,
      action: { label: "撤销", onClick: () => restore(worktree, sent) },
    });
  };

  const showFile = (path: string) => {
    setOpen(false);
    review(path);
  };

  const showComment = (comment: ReviewComment) => {
    setOpen(false);
    useDiffNav.getState().jumpTo(comment.path, comment.start, comment.side);
    // a file with staged and unstaged changes shows the working tree's lines in "changes", HEAD's in "staged"
    review(comment.path, comment.side === "additions" ? "changes" : "staged");
  };

  return {
    count: comments.length,
    chosen: chosen.length,
    skipped,
    toggle,
    files,
    open,
    setOpen,
    copy,
    clear,
    showFile,
    showComment,
  };
}
