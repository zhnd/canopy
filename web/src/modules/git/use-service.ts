import { useOpenWorktree } from "@/modules/workbench/worktree";

import { useGitView } from "./git-view-store";

export function useService() {
  const wt = useOpenWorktree();
  // the switch at the top of the main area picks graph or compare (kept per worktree)
  const main = useGitView(wt, (s) => s.main);
  return { wt, main };
}
