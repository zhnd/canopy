import { useEffect } from "react";

import { useOpenFile } from "@/modules/files/navigation";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { useChangesView } from "../../changes-view-store";
import { useReview, useReviewedPath } from "../../navigation";
import { useReviewedPaths, useReviewedStore } from "../../reviewed-store";
import { useReviewComments } from "../../use-review-comments";
import { useVisibleChanges } from "../../use-visible-changes";

export function useService() {
  const worktree = useOpenWorktree();
  // stepping follows the side bar: its filter, and tree order when it shows a tree
  const { changes, all, files } = useVisibleChanges(worktree);
  // the change under review: the one in the URL (even if the filter hides it), else the side bar's first
  const path = useReviewedPath();
  const select = useReview();
  const reveal = useChangesView((s) => s.reveal);
  const onOpenFile = useOpenFile();
  const current = (path ? all.find((c) => c.path === path) : files[0]) ?? files[0] ?? null;
  const index = current ? files.findIndex((c) => c.path === current.path) : -1;
  const count = files.length;
  const reviewedList = useReviewedPaths(worktree);
  const isReviewed = current ? reviewedList.includes(current.path) : false;
  const markReviewed = useReviewedStore((s) => s.mark);

  /** Review another file, opening the folders that hold it so its row shows. */
  const onSelect = (next: string) => {
    reveal(worktree, next);
    select(next);
  };

  const go = (dir: 1 | -1) => {
    if (count === 0) return;
    // from a file the filter hides, ↓ goes to the first shown and ↑ to the last
    const from = index >= 0 ? index : dir === 1 ? -1 : count;
    const next = files[(from + dir + count) % count];
    if (next.path !== current?.path) onSelect(next.path);
  };

  /** Toggle the current file's reviewed mark; marking it moves on to the next unreviewed file the side bar shows. */
  const toggleReviewed = () => {
    if (!current) return;
    if (isReviewed) {
      markReviewed(worktree, current.path, false);
      return;
    }
    markReviewed(worktree, current.path, true);
    const done = new Set([...reviewedList, current.path]);
    for (let step = 1; step <= count; step++) {
      const next = files[(Math.max(index, -1) + step + count) % count];
      if (!done.has(next.path)) {
        onSelect(next.path);
        return;
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.metaKey || e.ctrlKey || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
      e.preventDefault();
      go(e.key === "ArrowDown" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const comments = useReviewComments(worktree, current?.path ?? "");

  return {
    worktree,
    changes: changes.data,
    index,
    current,
    count,
    isReviewed,
    toggleReviewed,
    go,
    onOpenFile,
    comments,
  };
}
