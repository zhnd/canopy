"use client";

import { useSearchParams } from "next/navigation";

/** The project (`p`) and worktree (`wt`) in the URL; every view works inside one worktree. */
export function useWorktree() {
  const params = useSearchParams();
  return { project: params.get("p"), wt: params.get("wt") };
}

/** The worktree of a view page: the workbench renders the views only with one open. */
export function useOpenWorktree(): string {
  const { wt } = useWorktree();
  if (!wt) throw new Error("a view rendered without a worktree");
  return wt;
}
