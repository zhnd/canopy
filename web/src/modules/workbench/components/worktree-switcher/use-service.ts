import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { queries } from "@/api";

import { useProjectEntry } from "../../projects-store";
import { useWorktreeTabs } from "../../worktree-tabs-store";
import type { WorktreeSwitcherProps } from "./types";

const NONE: string[] = [];

export function useService({ project, worktree, onWorktree }: WorktreeSwitcherProps) {
  const [open, setOpen] = useState(false);
  // agents add / remove worktrees out of band
  const entry = useProjectEntry(project);
  const worktrees = useQuery({
    ...queries.worktrees(entry?.path ?? ""),
    enabled: !!entry && !entry.error,
    refetchInterval: 10_000,
  });
  const list = worktrees.data?.filter((w) => !w.bare) ?? [];
  const mainPath = list.find((w) => w.is_main)?.path ?? null;

  // open ones in tab order (the shown one always among them), then the rest in git's order
  const tabs = useWorktreeTabs((s) => s.open[project] ?? NONE);
  const openPaths = worktree && !tabs.includes(worktree) ? [...tabs, worktree] : tabs;
  const opened = openPaths.flatMap((path) => list.find((w) => w.path === path) ?? []);
  const others = list.filter((w) => !openPaths.includes(w.path));

  const select = (path: string) => {
    onWorktree(path);
    setOpen(false);
  };
  return { open, setOpen, count: list.length, opened, others, mainPath, select };
}
