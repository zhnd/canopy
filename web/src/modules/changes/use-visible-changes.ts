import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { type Change, queries } from "@/api";
import { usePreferences } from "@/lib/state/preferences";

import { useChangesViewState } from "./changes-view-store";
import { useComments } from "./comments-store";
import { GROUPS } from "./constants";
import { buildChangeTree, filterChanges, groupsOf, treeOrder } from "./libs";
import { useReviewedGroup, useReviewedPath } from "./navigation";
import { useReviewedPaths, useStalePaths } from "./reviewed-store";
import type { ChangeDir, ChangeEntry, ChangeGroup } from "./types";

const NONE: Change[] = [];

export type VisibleGroup = {
  group: ChangeGroup;
  /** Its files, filtered, in path order. */
  list: Change[];
  /** The same as a tree, when the side bar shows a tree. */
  tree: ChangeDir | null;
};

/**
 * A worktree's changes as the side bar shows them: filtered by text and
 * status, split into groups (conflicts, staged, unstaged), and in tree order
 * when it shows a tree. The review steps through `files`, so ⌥↓ and "标为已阅"
 * go to the next row of the side bar; `current` is the entry under review.
 */
export function useVisibleChanges(worktree: string) {
  const changes = useQuery(queries.changes(worktree));
  const { filter, statusFilter, closed, closedGroups } = useChangesViewState(worktree);
  const view = usePreferences((s) => s.fileView);
  const reviewedPaths = useReviewedPaths(worktree);
  const stalePaths = useStalePaths(worktree);
  const comments = useComments(worktree);
  const path = useReviewedPath();
  const group = useReviewedGroup();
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

  const groups = useMemo((): VisibleGroup[] => {
    const byGroup = new Map<ChangeGroup, Change[]>(GROUPS.map((g) => [g, []]));
    for (const c of filtered) for (const g of groupsOf(c)) byGroup.get(g)?.push(c);
    return GROUPS.flatMap((g) => {
      const list = byGroup.get(g) ?? NONE;
      if (list.length === 0) return [];
      return [{ group: g, list, tree: view === "tree" ? buildChangeTree(list) : null }];
    });
  }, [filtered, view]);

  const files = useMemo(
    (): ChangeEntry[] =>
      groups.flatMap((g) => (g.tree ? treeOrder(g.tree) : g.list).map((change) => ({ group: g.group, change }))),
    [groups],
  );

  // the entry under review: the one in the location (even if the filter hides it), else the side bar's first
  const current = useMemo((): ChangeEntry | null => {
    // one path can be two changes (`git rm --cached`: a staged deletion and an untracked file): match the group too
    const change = path
      ? (all.find((c) => c.path === path && group !== null && groupsOf(c).includes(group)) ??
        all.find((c) => c.path === path))
      : undefined;
    if (!change) return files[0] ?? null;
    const shownIn = groupsOf(change);
    return { change, group: group && shownIn.includes(group) ? group : shownIn[0] };
  }, [all, path, group, files]);

  return { changes, all, filter, statusFilter, closed, closedGroups, view, groups, filtered, files, current };
}
