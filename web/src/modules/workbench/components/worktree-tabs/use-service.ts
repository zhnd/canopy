import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { queries } from "@/api";

import { useGoTo } from "../../navigation";
import { useSession } from "../../session-store";
import { useWorktree } from "../../worktree";
import type { WorktreeTabsProps } from "./types";

const NONE: string[] = [];

export function useService({ project }: WorktreeTabsProps) {
  const { wt } = useWorktree();
  const goTo = useGoTo();
  const open = useSession((s) => s.openWts[project] ?? NONE);
  const close = useSession((s) => s.close);
  // the worktree switcher refetches this list: agents add and remove worktrees out of band
  const worktrees = useQuery(queries.worktrees(project));
  const changeCount = useQuery({ ...queries.changes(wt ?? ""), enabled: !!wt }).data?.length ?? 0;

  const byPath = new Map(worktrees.data?.filter((w) => !w.bare).map((w) => [w.path, w]));
  const tabs = worktrees.data ? open.flatMap((path) => byPath.get(path) ?? []) : [];

  // a worktree removed outside Canopy loses its tab
  const gone = worktrees.data ? open.filter((path) => !byPath.has(path)) : NONE;
  useEffect(() => {
    if (gone.length > 0) close(project, gone);
  }, [gone, close, project]);

  /** Close tabs; when the open one goes, show its right neighbour, else the left. */
  const closeTabs = (paths: string[], keep = false) => {
    const closing = (path: string) => paths.includes(path) !== keep;
    const remaining = tabs.filter((t) => !closing(t.path));
    if (remaining.length === 0) return;
    if (wt && closing(wt)) {
      const i = tabs.findIndex((t) => t.path === wt);
      const next = tabs.slice(i + 1).find((t) => !closing(t.path)) ?? remaining[remaining.length - 1];
      goTo({ project, wt: next.path });
    }
    close(project, paths, keep);
  };

  return {
    tabs,
    wt,
    changeCount,
    select: (path: string) => path !== wt && goTo({ project, wt: path }),
    closeTab: (path: string) => closeTabs([path]),
    closeOthers: (path: string) => closeTabs([path], true),
  };
}
