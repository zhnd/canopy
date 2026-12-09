import { useCloseWorktreeTabs } from "../../use-close-worktree-tabs";
import type { WorktreeMissingProps } from "./types";

export function useService({ worktree }: WorktreeMissingProps) {
  const closeTabs = useCloseWorktreeTabs();
  return { close: () => closeTabs([worktree]) };
}
