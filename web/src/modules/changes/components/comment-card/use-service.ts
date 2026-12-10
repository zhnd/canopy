import { useState } from "react";

import { useCommentsStore } from "../../comments-store";
import { splitSuggestions } from "../../libs";
import type { CommentCardProps } from "./types";

export function useService({ worktree, comment }: CommentCardProps) {
  const [editing, setEditing] = useState(false);
  const edit = useCommentsStore((s) => s.edit);
  const remove = useCommentsStore((s) => s.remove);
  return {
    editing,
    startEditing: () => setEditing(true),
    cancelEditing: () => setEditing(false),
    save: (text: string) => {
      edit(worktree, comment.id, text);
      setEditing(false);
    },
    remove: () => remove(worktree, comment.id),
    parts: splitSuggestions(comment.text),
    lines: comment.start === comment.end ? `第 ${comment.start} 行` : `第 ${comment.start}–${comment.end} 行`,
  };
}
