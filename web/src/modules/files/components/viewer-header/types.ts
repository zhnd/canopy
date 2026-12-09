import type { ReactNode } from "react";

import type { LineRange } from "../../viewer";

export type Props = {
  worktree: string;
  path: string;
  line?: number | null;
  /** Selected lines: offers "history of these lines". */
  lines?: LineRange | null;
  /** No blame toggle (past revisions, diffs). */
  hideBlame?: boolean;
  /** The editor's "source / changes" switch, for a changed working file. */
  modeSwitch?: ReactNode;
  children?: ReactNode;
};
