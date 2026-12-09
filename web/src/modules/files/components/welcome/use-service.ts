import { useQuery } from "@tanstack/react-query";

import { queries, type Worktree } from "@/api";
import { useProjectEntry } from "@/modules/workbench/projects-store";
import { useWorktree } from "@/modules/workbench/worktree";

import type { Props } from "./types";

export function useService({ changes }: Props) {
  const { project, worktree } = useWorktree();
  const entry = useProjectEntry(project);
  const worktrees = useQuery({ ...queries.worktrees(entry?.path ?? ""), enabled: !!entry && !entry.error });
  const projectName = entry?.name ?? "";
  const current: Worktree | undefined = worktrees.data?.find((w) => w.path === worktree);
  const branch = current?.branch ?? current?.head?.slice(0, 7) ?? "";
  const shownChanges = changes.slice(0, 8);
  return { projectName, current, branch, shownChanges };
}
