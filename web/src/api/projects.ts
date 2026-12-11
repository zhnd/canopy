// Projects and their worktrees. The page keeps the list of projects (its
// saved state); the app checks each path it is given.

import type { Project } from "@/generated/Project";
import type { Worktree } from "@/generated/Worktree";

import { call } from "./client";

export const projectsApi = {
  /** The project at a path (any folder inside it); rejects when gone or not a git repository. */
  project: (path: string) => call<Project>("project", { path }),
  worktrees: (projectPath: string) => call<Worktree[]>("worktrees", { project: projectPath }),
};
