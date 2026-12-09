import { useQuery } from "@tanstack/react-query";

import { queries, type Worktree } from "@/api";
import { projectsQuery } from "@/modules/workbench/projects-store";
import { useWorktree } from "@/modules/workbench/worktree";

import type { Props } from "./types";

export function useService({ changes }: Props) {
  const { project, worktree } = useWorktree();
  const projects = useQuery(projectsQuery);
  const worktrees = useQuery({ ...queries.worktrees(project ?? ""), enabled: !!project });
  const projectName = projects.data?.find((p) => p.id === project)?.name ?? "";
  const current: Worktree | undefined = worktrees.data?.find((w) => w.path === worktree);
  const branch = current?.branch ?? current?.head?.slice(0, 7) ?? "";
  const shownChanges = changes.slice(0, 8);
  return { projectName, current, branch, shownChanges };
}
