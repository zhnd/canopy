import { queryOptions } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { api, keys, type Project } from "@/api";

import { storage } from "@/lib/state/storage";

type ProjectsStore = {
  /** Canonical paths of the registered projects, in order. */
  paths: string[];
  setPaths: (paths: string[]) => void;
};

/**
 * Registered projects. The daemon keeps nothing on disk, so this record is
 * the source of truth: it is registered with the daemon again when the page
 * loads (`loadProjects`).
 */
export const useProjects = create<ProjectsStore>()(
  persist(
    (set, get) => ({
      paths: [],
      // every `set` is a storage write: only call it when the list changed
      setPaths: (paths) => {
        const prev = get().paths;
        if (paths.length !== prev.length || paths.some((p, i) => p !== prev[i])) set({ paths });
      },
    }),
    { name: "projects", version: 1, storage },
  ),
);

let registered: Promise<void> | null = null;

/**
 * Query function for `keys.projects`: on first use registers the saved
 * projects with the daemon (one at a time, keeping their order), then saves
 * the daemon's list, which includes projects just added or removed.
 */
export async function loadProjects(signal?: AbortSignal): Promise<Project[]> {
  registered ??= useProjects
    .getState()
    .paths.reduce<Promise<unknown>>(
      // a project whose folder is gone simply drops out of the list
      (chain, path) => chain.then(() => api.addProject(path).catch(() => undefined)),
      Promise.resolve(),
    )
    .then(() => undefined);
  await registered;
  const list = await api.projects(signal);
  useProjects.getState().setPaths(list.map((p) => p.path));
  return list;
}

/**
 * Register the saved projects again and reload the list: the daemon forgets
 * them when it restarts while the page stays open.
 */
export function reregisterProjects(): Promise<Project[]> {
  registered = null;
  return loadProjects();
}

/** The project list, after the saved projects are registered with the server. */
export const projectsQuery = queryOptions({ queryKey: keys.projects, queryFn: ({ signal }) => loadProjects(signal) });
