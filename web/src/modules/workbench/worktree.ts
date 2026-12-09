"use client";

import { useSearchParams } from "next/navigation";

/** The project (`project`) and worktree (`worktree`) in the URL; every view works inside one worktree. */
export function useWorktree() {
  const params = useSearchParams();
  return { project: params.get("project"), worktree: params.get("worktree") };
}

/** The worktree of a view page: the workbench renders the views only with one open. */
export function useOpenWorktree(): string {
  const { worktree } = useWorktree();
  if (!worktree) throw new Error("a view rendered without a worktree");
  return worktree;
}
