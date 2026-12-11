"use client";

import { useLocationParam } from "@/lib/state/location";

import { useProjectEntry } from "./projects-store";

/** The project (`project`) and worktree (`worktree`) this window shows; every view works inside one worktree. */
export function useWorktree() {
  return { project: useLocationParam("project"), worktree: useLocationParam("worktree") };
}

/** The worktree of a view page: the workbench renders the views only with one open. */
export function useOpenWorktree(): string {
  const { worktree } = useWorktree();
  if (!worktree) throw new Error("a view rendered without a worktree");
  return worktree;
}

/**
 * Whether the shown project is a git repository. A plain folder (false) has
 * its files only: the views and actions about changes and history hide.
 * True until the project list has loaded, as nothing renders before it.
 */
export function useIsGit(): boolean {
  return useProjectEntry(useLocationParam("project"))?.git ?? true;
}
