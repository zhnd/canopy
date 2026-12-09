import type { Change } from "@/api";

export type ChangeDir = {
  name: string;
  path: string;
  dirs: Map<string, ChangeDir>;
  files: Change[];
};

export type ChangeRowItem =
  | { kind: "dir"; key: string; dir: ChangeDir; depth: number; open: boolean }
  | { kind: "file"; key: string; change: Change; depth: number; showDir: boolean };
