import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { api, isUnreachable, keys } from "@/api";

import { storage } from "@/lib/state/storage";

type ProjectsStore = {
  /** Canonical paths of the user's projects, in order. */
  paths: string[];
  /** Add a project at the end (no-op when it is already there). */
  add: (path: string) => void;
  remove: (path: string) => void;
};

/**
 * The user's projects: this browser's list, the only one. The server keeps
 * none; every request names the project or worktree path, and the server
 * checks it.
 */
export const useProjects = create<ProjectsStore>()(
  persist(
    (set, get) => ({
      paths: [],
      // every `set` is a storage write: only call it when the list changed
      add: (path) => {
        if (!get().paths.includes(path)) set({ paths: [...get().paths, path] });
      },
      remove: (path) => {
        if (get().paths.includes(path)) set({ paths: get().paths.filter((p) => p !== path) });
      },
    }),
    { name: "projects", version: 1, storage },
  ),
);

/** A saved project as the server found it: `error` says why it could not (folder gone, not a repository). */
export type ProjectEntry = {
  /** Short id of the path, the `project` location parameter. */
  id: string;
  path: string;
  name: string;
  error: string | null;
};

/**
 * Short stable id of a project path: FNV-1a over its bytes, lower 48 bits
 * in hex. Saved pages name projects by it, so it must not change.
 */
export function projectId(path: string): string {
  let h = 0xcbf29ce484222325n;
  for (const b of new TextEncoder().encode(path)) {
    h ^= BigInt(b);
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return (h & 0xffffffffffffn).toString(16).padStart(12, "0");
}

const baseName = (path: string) =>
  path
    .split("/")
    .filter(Boolean)
    .pop()
    ?.replace(/\.git$/, "") ?? path;

/**
 * Check every saved project with the server. A project it refuses stays in
 * the list with its error, for the UI to show; a server that cannot be
 * reached fails the whole query, which retries.
 */
async function checkProjects(paths: string[], signal?: AbortSignal): Promise<ProjectEntry[]> {
  return Promise.all(
    paths.map(async (path) => {
      const entry = { id: projectId(path), path, name: baseName(path) };
      try {
        const project = await api.project(path, signal);
        return { ...entry, name: project.name, error: null };
      } catch (e) {
        if (isUnreachable(e)) throw e;
        return { ...entry, error: e instanceof Error ? e.message : String(e) };
      }
    }),
  );
}

/**
 * The saved projects, checked with the server. While the server cannot be
 * reached (starting, being rebuilt) it keeps trying, every 5 seconds at most.
 */
export function useProjectList() {
  const paths = useProjects((s) => s.paths);
  return useQuery({
    queryKey: [...keys.projects, paths],
    queryFn: ({ signal }) => checkProjects(paths, signal),
    retry: (_, error) => isUnreachable(error),
    retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 5_000),
  });
}

/** A project of the list by id, or undefined. */
export function useProjectEntry(id: string | null): ProjectEntry | undefined {
  const list = useProjectList().data;
  return id ? list?.find((p) => p.id === id) : undefined;
}
