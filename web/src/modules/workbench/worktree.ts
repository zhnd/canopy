"use client";

import { useLocationParam } from "@/lib/state/location";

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
