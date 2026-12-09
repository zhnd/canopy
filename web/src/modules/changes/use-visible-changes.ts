import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { type Change, queries } from "@/api";
import { usePreferences } from "@/lib/state/preferences";

import { useChangesViewState } from "./changes-view-store";
import { buildChangeTree, filterChanges, treeOrder } from "./libs";

const NONE: Change[] = [];

/**
 * A worktree's changes as the side bar shows them: filtered, and in tree
 * order when it shows a tree. The review steps through `files`, so ⌥↓ and
 * "标为已阅" go to the next row of the side bar.
 */
export function useVisibleChanges(worktree: string) {
  const changes = useQuery(queries.changes(worktree));
  const { filter, closed } = useChangesViewState(worktree);
  const view = usePreferences((s) => s.fileView);
  const all = changes.data ?? NONE;
  const filtered = useMemo(() => filterChanges(all, filter), [all, filter]);
  const tree = useMemo(() => (view === "tree" ? buildChangeTree(filtered) : null), [view, filtered]);
  const files = useMemo(() => (tree ? treeOrder(tree) : filtered), [tree, filtered]);
  return { changes, all, filter, closed, view, tree, filtered, files };
}
