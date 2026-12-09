import { queryOptions } from "@tanstack/react-query";

import { filesApi } from "./files";
import { gitApi } from "./git";
import { keys } from "./keys";
import { projectsApi } from "./projects";

/**
 * Queries several components read (TanStack Query's `queryOptions`): each
 * component asks for what it shows, and the cache serves one request to all
 * of them. The project list is `projectsQuery` in modules/workbench (it
 * registers the saved projects first).
 */
export const queries = {
  worktrees: (project: string) =>
    queryOptions({
      queryKey: keys.worktrees(project),
      queryFn: ({ signal }) => projectsApi.worktrees(project, signal),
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
