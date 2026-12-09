import { useState } from "react";
import { toast } from "sonner";

import { useOpenWorktree } from "@/modules/workbench/worktree";

import { commentsPrompt, sortComments } from "../../comment-prompt";
import { useComments, useCommentsStore } from "../../comments-store";
import { useReview } from "../../navigation";

export function useService() {
  const worktree = useOpenWorktree();
  const comments = useComments(worktree);
  const clearAction = useCommentsStore((s) => s.clear);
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
    const text = commentsPrompt(worktree, comments);
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      // the clipboard needs a secure page: 127.0.0.1 or https, not plain http over the network
      toast.error("无法写入剪贴板", { description: e instanceof Error ? e.message : String(e) });
      return;
    }
    // copied means sent: clear them, with a way back in case the paste went nowhere
    const sent = comments;
    clearAction(worktree);
    setOpen(false);
    toast.success(`已复制 ${sent.length} 条评论，粘贴给 agent 即可`, {
      description: "评论已清空",
      action: { label: "撤销", onClick: () => restore(worktree, sent) },
    });
  };

  const show = (path: string) => {
    setOpen(false);
    review(path);
  };

  return { count: comments.length, files, open, setOpen, copy, clear, show };
}
