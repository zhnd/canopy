// Registered projects and their worktrees.

import type { Project } from "@/generated/Project";
import type { Worktree } from "@/generated/Worktree";

import { request } from "./client";

export const projectsApi = {
  projects: (signal?: AbortSignal) => request<Project[]>("/projects", { signal }),
  addProject: (path: string) => request<Project>("/projects", { method: "POST", body: JSON.stringify({ path }) }),
  removeProject: (id: string) => request<void>(`/projects/${id}`, { method: "DELETE" }),
  worktrees: (projectId: string, signal?: AbortSignal) =>
    request<Worktree[]>(`/projects/${projectId}/worktrees`, { signal }),
};
