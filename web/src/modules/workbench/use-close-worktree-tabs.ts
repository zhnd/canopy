import { useCallback } from "react";

import { useGoTo } from "./navigation";
import { useProjectEntry } from "./projects-store";
import { useWorktree } from "./worktree";
import { useWorktreeTabs } from "./worktree-tabs-store";

const NONE: string[] = [];

/**
 * Close worktree tabs of the shown project (`keep` true: every tab but
 * these). When the shown one closes, show its right neighbour, else the
 * left; with no tab left, the project's main worktree.
 */
export function useCloseWorktreeTabs() {
  const { project, worktree } = useWorktree();
  const goTo = useGoTo();
  const entry = useProjectEntry(project);
  const open = useWorktreeTabs((s) => (project ? (s.open[project] ?? NONE) : NONE));
  const close = useWorktreeTabs((s) => s.close);
  return useCallback(
    (targets: string[], keep = false) => {
      if (!project) return;
      const closing = (path: string) => targets.includes(path) !== keep;
      // the shown worktree always has a tab, even when another window closed it
      const tabs = worktree && !open.includes(worktree) ? [...open, worktree] : open;
      if (worktree && closing(worktree)) {
        const i = tabs.indexOf(worktree);
        const remaining = tabs.filter((t) => !closing(t));
        const next = tabs.slice(i + 1).find((t) => !closing(t)) ?? remaining[remaining.length - 1] ?? entry?.path;
        if (next) goTo({ project, worktree: next });
      }
      close(project, targets, keep);
    },
    [project, worktree, open, close, goTo, entry?.path],
  );
}
