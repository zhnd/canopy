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
  /** No word-wrap toggle (rendered Markdown, images, PDFs). */
  hideWrap?: boolean;
  /** When word wrap is temporarily unavailable (e.g. blame gutter open), explain why. */
  wrapDisabledReason?: string;
  /** Leading control placed before the path breadcrumb (e.g. file stepper in Changes review). */
  leading?: ReactNode;
  /** The editor's "source / changes" switch, for a changed working file. */
  modeSwitch?: ReactNode;
  children?: ReactNode;
};
