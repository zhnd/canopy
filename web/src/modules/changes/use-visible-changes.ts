import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { type Change, queries } from "@/api";
import { usePreferences } from "@/lib/state/preferences";

import { useChangesViewState } from "./changes-view-store";
import { useComments } from "./comments-store";
import { buildChangeTree, filterChanges, treeOrder } from "./libs";
import { useReviewedPaths, useStalePaths } from "./reviewed-store";

const NONE: Change[] = [];

/**
 * A worktree's changes as the side bar shows them: filtered by text and status,
 * and in tree order when it shows a tree. The review steps through `files`, so
 * ⌥↓ and "标为已阅" go to the next row of the side bar.
 */
export function useVisibleChanges(worktree: string) {
  const changes = useQuery(queries.changes(worktree));
  const { filter, statusFilter, closed } = useChangesViewState(worktree);
  const view = usePreferences((s) => s.fileView);
  const reviewedPaths = useReviewedPaths(worktree);
  const stalePaths = useStalePaths(worktree);
  const comments = useComments(worktree);
  const all = changes.data ?? NONE;

  const filtered = useMemo(() => {
    let list = filterChanges(all, filter);
    if (statusFilter === "unreviewed") {
      const reviewed = new Set(reviewedPaths);
      list = list.filter((c) => !reviewed.has(c.path));
    } else if (statusFilter === "stale") {
      const stale = new Set(stalePaths);
      list = list.filter((c) => stale.has(c.path));
    } else if (statusFilter === "commented") {
      const commented = new Set(comments.map((c) => c.path));
      list = list.filter((c) => commented.has(c.path));
    }
    return list;
  }, [all, filter, statusFilter, reviewedPaths, stalePaths, comments]);

  const tree = useMemo(() => (view === "tree" ? buildChangeTree(filtered) : null), [view, filtered]);
  const files = useMemo(() => (tree ? treeOrder(tree) : filtered), [tree, filtered]);
  return { changes, all, filter, statusFilter, closed, view, tree, filtered, files };
}
