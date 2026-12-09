import { useOpenWorktree } from "@/modules/workbench/worktree";

import { type GitMain, updateGitView, useGitView } from "../../git-view-store";

export function useService() {
  const wt = useOpenWorktree();
  const value = useGitView(wt, (s) => s.main);
  const onValueChange = (v: string) => v && updateGitView(wt, { main: v as GitMain });
  return { value, onValueChange };
}
