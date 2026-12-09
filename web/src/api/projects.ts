// Projects and their worktrees. The server keeps no list: the page sends the
// paths from its own list (IndexedDB) and the server checks them.

import type { Project } from "@/generated/Project";
import type { Worktree } from "@/generated/Worktree";

import { qs, request } from "./client";

export const projectsApi = {
  /** The project at a path (any folder inside it); 404 when gone or not a git repository. */
  project: (path: string, signal?: AbortSignal) => request<Project>(`/project?${qs({ path })}`, { signal }),
  worktrees: (projectPath: string, signal?: AbortSignal) =>
    request<Worktree[]>(`/worktrees?${qs({ project: projectPath })}`, { signal }),
};
