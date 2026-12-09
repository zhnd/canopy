import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { queries } from "@/api";

import { useGoTo } from "../../navigation";
import { useProjectEntry } from "../../projects-store";
import { useWorktree } from "../../worktree";
import { useWorktreeTabs } from "../../worktree-tabs-store";
import type { WorktreeTabsProps } from "./types";

const NONE: string[] = [];

export function useService({ project }: WorktreeTabsProps) {
  const { worktree } = useWorktree();
  const goTo = useGoTo();
  const open = useWorktreeTabs((s) => s.open[project] ?? NONE);
  const add = useWorktreeTabs((s) => s.add);
  const close = useWorktreeTabs((s) => s.close);
  // the worktree switcher refetches this list: agents add and remove worktrees out of band
  const entry = useProjectEntry(project);
  const worktrees = useQuery({ ...queries.worktrees(entry?.path ?? ""), enabled: !!entry && !entry.error });
  const changeCount = useQuery({ ...queries.changes(worktree ?? ""), enabled: !!worktree }).data?.length ?? 0;

  const byPath = new Map(worktrees.data?.filter((w) => !w.bare).map((w) => [w.path, w]));
  // the shown worktree always has a tab, even just after another window closed it
  const paths = worktree && !open.includes(worktree) ? [...open, worktree] : open;
  const tabs = worktrees.data ? paths.flatMap((path) => byPath.get(path) ?? []) : [];

  // showing a worktree opens its tab
  useEffect(() => {
    if (worktree) add(project, worktree);
  }, [worktree, add, project]);

  // a worktree removed outside Canopy loses its tab
  const gone = worktrees.data ? open.filter((path) => !byPath.has(path)) : NONE;
  useEffect(() => {
    if (gone.length > 0) close(project, gone);
  }, [gone, close, project]);

  /** Close tabs; when the open one goes, show its right neighbour, else the left. */
  const closeTabs = (targets: string[], keep = false) => {
    const closing = (path: string) => targets.includes(path) !== keep;
    const remaining = tabs.filter((t) => !closing(t.path));
    if (remaining.length === 0) return;
    if (worktree && closing(worktree)) {
      const i = tabs.findIndex((t) => t.path === worktree);
      const next = tabs.slice(i + 1).find((t) => !closing(t.path)) ?? remaining[remaining.length - 1];
      goTo({ project, worktree: next.path });
    }
    close(project, targets, keep);
  };

  return {
    tabs,
    worktree,
    changeCount,
    select: (path: string) => path !== worktree && goTo({ project, worktree: path }),
    closeTab: (path: string) => closeTabs([path]),
    closeOthers: (path: string) => closeTabs([path], true),
  };
}
