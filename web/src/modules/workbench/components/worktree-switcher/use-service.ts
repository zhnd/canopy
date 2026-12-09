import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { queries } from "@/api";

import { useWorktreeTabs } from "../../worktree-tabs-store";

import type { WorktreeSwitcherProps } from "./types";

export function useService({ project, onWorktree }: WorktreeSwitcherProps) {
  const [open, setOpen] = useState(false);
  // agents add / remove worktrees out of band
  const worktrees = useQuery({ ...queries.worktrees(project), refetchInterval: 10_000 });
  const list = worktrees.data?.filter((w) => !w.bare) ?? [];
  const openTabs = useWorktreeTabs((s) => s.open[project]);
  const isOpen = (path: string) => openTabs?.includes(path) ?? false;
  const select = (path: string) => {
    onWorktree(path);
    setOpen(false);
  };
  return { open, setOpen, list, isOpen, select };
}
