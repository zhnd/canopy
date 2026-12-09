import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { queries } from "@/api";

import type { WorktreeSwitcherProps } from "./types";

export function useService({ project, wt, onWorktree }: WorktreeSwitcherProps) {
  const [open, setOpen] = useState(false);
  // agents add / remove worktrees out of band
  const worktrees = useQuery({ ...queries.worktrees(project), refetchInterval: 10_000 });
  const list = worktrees.data?.filter((w) => !w.bare) ?? [];
  const current = list.find((w) => w.path === wt);
  const select = (path: string) => {
    onWorktree(path);
    setOpen(false);
  };
  return { open, setOpen, list, current, select };
}
