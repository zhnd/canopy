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
      queryFn: ({ signal }) => projectsApi.worktrees(projectPath, signal),
    }),
  changes: (worktree: string) =>
    queryOptions({ queryKey: keys.changes(worktree), queryFn: ({ signal }) => filesApi.changes(worktree, signal) }),
  paths: (worktree: string) =>
    queryOptions({ queryKey: keys.paths(worktree), queryFn: ({ signal }) => filesApi.paths(worktree, signal) }),
  repo: (worktree: string) =>
    queryOptions({
      queryKey: keys.repo(worktree),
      queryFn: ({ signal }) => gitApi.repo(worktree, signal),
      staleTime: 5 * 60_000,
    }),
};
