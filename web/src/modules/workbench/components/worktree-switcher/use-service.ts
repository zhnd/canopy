import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { queries } from "@/api";
import { useCommentsStore } from "@/modules/changes/comments-store";
import { useReviewedStore } from "@/modules/changes/reviewed-store";

import { useProjectEntry } from "../../projects-store";
import { useWorktreeTabs } from "../../worktree-tabs-store";
import type { WorktreeSwitcherProps } from "./types";

const NONE: string[] = [];

export function useService({ project, worktree, onWorktree }: WorktreeSwitcherProps) {
  const [open, setOpenState] = useState(false);
  const entry = useProjectEntry(project);
  const worktrees = useQuery({ ...queries.worktrees(entry?.path ?? ""), enabled: !!entry && !entry.error });
  // agents add and remove worktrees out of band: read the list again when the picker opens (no polling)
  const setOpen = (next: boolean) => {
    setOpenState(next);
    if (next) worktrees.refetch();
  };
  const list = worktrees.data?.filter((w) => !w.bare) ?? [];
  const mainPath = list.find((w) => w.is_main)?.path ?? null;

  // open ones in tab order (the shown one always among them), then the rest in git's order
  const tabs = useWorktreeTabs((s) => s.open[project] ?? NONE);
  const openPaths = worktree && !tabs.includes(worktree) ? [...tabs, worktree] : tabs;
  const opened = openPaths.flatMap((path) => list.find((w) => w.path === path) ?? []);
  const others = list.filter((w) => !openPaths.includes(w.path));

  // what the reader left in each worktree, from the browser's own stores (no git call per worktree)
  const comments = useCommentsStore((s) => s.byWorktree);
  const reviewed = useReviewedStore((s) => s.byWorktree);
  const pending = (path: string) => ({
    comments: comments[path]?.comments.length ?? 0,
    stale: reviewed[path]?.stale?.length ?? 0,
  });

  const select = (path: string) => {
    onWorktree(path);
    setOpen(false);
  };
  return { open, setOpen, count: list.length, opened, others, mainPath, select, pending };
}
