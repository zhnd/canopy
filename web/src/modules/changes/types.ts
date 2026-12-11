import type { Change } from "@/api";

/**
 * The side bar's groups, as VS Code's Source Control shows them: conflicts,
 * what is staged (HEAD against the index) and what is not (the index against
 * the working tree, untracked files included). A file staged and changed
 * again since is in both.
 */
export type ChangeGroup = "merge" | "staged" | "changes";

/** A file as one group shows it: a file in two groups is two entries. */
export type ChangeEntry = { group: ChangeGroup; change: Change };

export type ChangeDir = {
  name: string;
  path: string;
  dirs: Map<string, ChangeDir>;
  files: Change[];
};

export type ChangeRowItem =
  | { kind: "group"; key: string; group: ChangeGroup; count: number; open: boolean }
  | { kind: "dir"; key: string; group: ChangeGroup; dir: ChangeDir; depth: number; open: boolean }
  | { kind: "file"; key: string; group: ChangeGroup; change: Change; depth: number; showDir: boolean };
