import type { DiffLineAnnotation, FileDiffMetadata, SelectedLineRange } from "@pierre/diffs";
import { useMemo } from "react";

import { useCommentDraft } from "./comment-draft-store";
import { type ReviewComment, useComments } from "./comments-store";
import { linesOf } from "./libs";

/**
 * Where a file's comments sit in its diff, and adding one: a thread under the
 * last line of each commented range (and of the open draft). What a thread
 * shows, it reads itself (`components/comment-thread`), so typing in it never
 * redraws the diff.
 */
const NONE: ReviewComment[] = [];

export function useReviewComments(worktree: string, path: string, outdated: ReviewComment[] = NONE) {
  const all = useComments(worktree);
  const draft = useCommentDraft((s) => s.draft);
  const openDraft = useCommentDraft((s) => s.open);
  const mine = draft && draft.worktree === worktree && draft.path === path ? draft : null;

  const annotations = useMemo(() => {
    const at = new Map<string, DiffLineAnnotation>();
    const apart = new Set(outdated.map((c) => c.id));
    for (const c of all)
      if (c.path === path && !apart.has(c.id)) at.set(`${c.side}:${c.end}`, { side: c.side, lineNumber: c.end });
    if (mine) at.set(`${mine.side}:${mine.end}`, { side: mine.side, lineNumber: mine.end });
    return [...at.values()];
  }, [all, path, mine, outdated]);
  // the diff redraws only when threads appear or go away, not when their text changes
  const signature = annotations.map((a) => `${a.side}:${a.lineNumber}`).join(",");

  const onAdd = (range: SelectedLineRange, fileDiff: FileDiffMetadata) => {
    const side = range.side ?? "additions";
    // a drag across both sides of a split diff keeps to the side it started on
    const end = (range.endSide ?? side) === side ? range.end : range.start;
    const [start, last] = range.start <= end ? [range.start, end] : [end, range.start];
    openDraft({ worktree, path, side, start, end: last, code: linesOf(fileDiff, side, start, last) });
  };

  return { annotations, signature, onAdd };
}
