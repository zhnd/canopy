// Query keys in one place, so the live updates invalidate exactly what changed.

import type { LogFilter } from "@/generated/LogFilter";
import type { LogScope } from "@/generated/LogScope";

import type { SearchOptions } from "./search";

export const keys = {
  projects: ["projects"] as const,
  worktrees: (projectId: string) => ["worktrees", projectId] as const,
  paths: (wt: string) => ["paths", wt] as const,
  file: (wt: string, path: string) => ["file", wt, path] as const,
  changes: (wt: string) => ["changes", wt] as const,
  diff: (wt: string, path: string) => ["diff", wt, path] as const,
  search: (wt: string, q: string, o: SearchOptions) => ["search", wt, q, o] as const,
  log: (wt: string, scope: LogScope, filter: LogFilter = {}) => ["log", wt, scope, filter] as const,
  compare: (wt: string, base: string, worktree: boolean) => ["compare", wt, base, worktree] as const,
  refs: (wt: string, q: string) => ["refs", wt, q] as const,
  repo: (wt: string) => ["repo", wt] as const,
  lineHistory: (wt: string, path: string, start: number, end: number) => ["lineHistory", wt, path, start, end] as const,
  branches: (wt: string) => ["branches", wt] as const,
  remoteBranches: (wt: string, q: string) => ["remoteBranches", wt, q] as const,
  tags: (wt: string, q: string) => ["tags", wt, q] as const,
  stashes: (wt: string) => ["stashes", wt] as const,
  contributors: (wt: string, days: number | null) => ["contributors", wt, days] as const,
  show: (wt: string, rev: string, path: string) => ["show", wt, rev, path] as const,
  commit: (wt: string, sha: string) => ["commit", wt, sha] as const,
  patch: (wt: string, sha: string) => ["patch", wt, sha] as const,
  fileHistory: (wt: string, path: string) => ["fileHistory", wt, path] as const,
  blame: (wt: string, path: string) => ["blame", wt, path] as const,
};
