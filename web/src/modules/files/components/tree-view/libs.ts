import type { GitStatusEntry } from "@pierre/trees";

import type { Change } from "@/api";

import { STATUS } from "./constants";

export function toGitStatus(changes: Change[] | undefined): GitStatusEntry[] {
  const out: GitStatusEntry[] = [];
  for (const c of changes ?? []) {
    const status = STATUS[c.kind];
    if (status) out.push({ path: c.path, status });
  }
  return out;
}

export function ancestors(path: string | null): string[] {
  if (!path) return [];
  const parts = path.split("/");
  return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join("/"));
}

/** The folder a path is in; `""` for the root. */
export const parentDir = (path: string) => path.split("/").slice(0, -1).join("/");
