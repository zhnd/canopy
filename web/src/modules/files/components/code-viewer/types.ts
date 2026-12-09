import type { ReactNode } from "react";

import type { FileContent } from "@/api";

import type { LineRange } from "../../viewer";

export type Props = {
  worktree: string;
  path: string;
  /** Lines to reveal + highlight (from the URL). */
  lines?: LineRange | null;
  /** The user selected lines by clicking line numbers (shift extends). */
  onSelectLines?: (range: LineRange | null) => void;
  /** Read the file from somewhere else (a past revision); default: the worktree. */
  source?: FileSource;
  /** Shown above the path header (e.g. which revision this is). */
  banner?: ReactNode;
  modeSwitch?: ReactNode;
};

/** Where a file's contents come from; `null` = the file does not exist there. */
export type FileSource = {
  queryKey: readonly unknown[];
  load: (signal: AbortSignal) => Promise<FileContent | null>;
};
