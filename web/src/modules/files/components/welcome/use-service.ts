import { useQuery } from "@tanstack/react-query";

import { queries, type Worktree } from "@/api";
import { projectsQuery } from "@/modules/workbench/projects-store";
import { useWorktree } from "@/modules/workbench/worktree";

import type { Props } from "./types";

export function useService({ changes }: Props) {
  const { project, wt } = useWorktree();
  const projects = useQuery(projectsQuery);
  const worktrees = useQuery({ ...queries.worktrees(project ?? ""), enabled: !!project });
  const projectName = projects.data?.find((p) => p.id === project)?.name ?? "";
  const worktree: Worktree | undefined = worktrees.data?.find((w) => w.path === wt);
  const branch = worktree?.branch ?? worktree?.head?.slice(0, 7) ?? "";
  const shownChanges = changes.slice(0, 8);
  return { projectName, worktree, branch, shownChanges };
}
