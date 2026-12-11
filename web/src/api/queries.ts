import { queryOptions } from "@tanstack/react-query";

import { filesApi } from "./files";
import { gitApi } from "./git";
import { keys } from "./keys";
import { projectsApi } from "./projects";

/**
 * Queries several components read (TanStack Query's `queryOptions`): each
 * component asks for what it shows, and the cache serves one request to all
 * of them. The project list is `useProjectList` in modules/workbench.
 */
export const queries = {
  /** The worktrees of the project at `projectPath`. */
  worktrees: (projectPath: string) =>
    queryOptions({
      queryKey: keys.worktrees(projectPath),
      queryFn: () => projectsApi.worktrees(projectPath),
    }),
  changes: (worktree: string) =>
    queryOptions({ queryKey: keys.changes(worktree), queryFn: () => filesApi.changes(worktree) }),
  paths: (worktree: string) =>
    queryOptions({ queryKey: keys.paths(worktree), queryFn: () => filesApi.paths(worktree) }),
  repo: (worktree: string) =>
    queryOptions({
      queryKey: keys.repo(worktree),
      queryFn: () => gitApi.repo(worktree),
      staleTime: 5 * 60_000,
    }),
};
