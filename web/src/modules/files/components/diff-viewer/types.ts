import type { ReactNode } from "react";

import type { FileDiff } from "@/api";

/** Where the two sides of a diff come from: the worktree (vs HEAD) or a commit (vs its parent). */
export type DiffSource = {
  queryKey: readonly unknown[];
  load: (signal: AbortSignal) => Promise<FileDiff>;
};

export type Props = {
  worktree: string;
  path: string;
  oldPath: string | null;
  /** Defaults to the worktree change against HEAD. */
  source?: DiffSource;
  /** Shown above the path header (e.g. which commit this diff belongs to). */
  banner?: ReactNode;
  /** Placed before the path breadcrumb inside the single-row header. */
  leading?: ReactNode;
  /** Extra action controls placed at the end of the header. */
  actions?: ReactNode;
  /** Keep hunk stepper + whitespace toggle inside the header (used inside modal dialogs where StatusBar is covered). */
  inlineNav?: boolean;
  modeSwitch?: ReactNode;
};

/** One stop per change block, like VS Code's "Go to Next Difference". */
export type ChangeStop = { line: number; side: "additions" | "deletions" };
