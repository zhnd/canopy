import { useOpenWorktree } from "@/modules/workbench/worktree";

import { type GitMain, updateGitView, useGitView } from "../../git-view-store";

export function useService() {
  const worktree = useOpenWorktree();
  const value = useGitView(worktree, (s) => s.main);
  const onValueChange = (v: string) => v && updateGitView(worktree, { main: v as GitMain });
  return { value, onValueChange };
}
