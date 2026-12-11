import { useQuery } from "@tanstack/react-query";

import { queries, type Worktree } from "@/api";
import { useProjectEntry } from "@/modules/workbench/projects-store";
import { useIsGit, useWorktree } from "@/modules/workbench/worktree";

import { SHORTCUTS } from "./constants";
import type { Props } from "./types";

export function useService({ changes }: Props) {
  const { project, worktree } = useWorktree();
  const entry = useProjectEntry(project);
  const worktrees = useQuery({ ...queries.worktrees(entry?.path ?? ""), enabled: !!entry && !entry.error });
  const projectName = entry?.name ?? "";
  const current: Worktree | undefined = worktrees.data?.find((w) => w.path === worktree);
  // a plain folder has no branch: its path instead
  const git = useIsGit();
  const branch = git ? (current?.branch ?? current?.head?.slice(0, 7) ?? "") : (worktree ?? "");
  const shownChanges = (changes ?? []).slice(0, 8);
  const shortcuts = git ? SHORTCUTS : SHORTCUTS.filter((s) => !s.git);
  return { projectName, current, branch, git, shownChanges, shortcuts };
}
