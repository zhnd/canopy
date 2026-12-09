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
  changes: (wt: string) =>
    queryOptions({ queryKey: keys.changes(wt), queryFn: ({ signal }) => filesApi.changes(wt, signal) }),
  paths: (wt: string) =>
    queryOptions({ queryKey: keys.paths(wt), queryFn: ({ signal }) => filesApi.paths(wt, signal) }),
  repo: (wt: string) =>
    queryOptions({ queryKey: keys.repo(wt), queryFn: ({ signal }) => gitApi.repo(wt, signal), staleTime: 5 * 60_000 }),
};
