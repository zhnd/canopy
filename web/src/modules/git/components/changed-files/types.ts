import type { ReactNode } from "react";

import type { CommitFile } from "@/api";

import type { FileView } from "../../use-file-view";

export type Dir = { name: string; path: string; dirs: Map<string, Dir>; files: CommitFile[] };

export type RowProps = {
  selectedPath: string | null;
  onOpen: (f: CommitFile) => void;
  /** Extra marks after the name (e.g. "uncommitted" dot). */
  mark?: (f: CommitFile) => ReactNode;
};

export type Props = RowProps & { files: CommitFile[]; view: FileView; className?: string };

/** One row of the flattened list: a folder (tree view) or a file. */
export type Row =
  | { kind: "dir"; key: string; dir: Dir; depth: number; open: boolean }
  | { kind: "file"; key: string; f: CommitFile; depth: number; showDir: boolean };
