import type { FileDiffMetadata } from "@pierre/diffs";

import type { DiffComments } from "../diff-viewer/types";

export type Props = {
  worktree: string;
  path: string;
  /** The file's name on the old side (a rename's old path). */
  oldName: string;
  /** A diff of whole files: its deletion and addition lines are the two files. */
  diff: FileDiffMetadata;
  /** Changes whenever the diff's content does, for the highlight workers' caches. */
  version: string;
  /** The only side that exists, for a file added or deleted: shown alone, with nothing to join. */
  only?: "old" | "new";
  /** The change the stepper is on (-1: none), drawn stronger. */
  at: number;
  /** A change to bring into view; `seq` repeats a request for the same one. */
  target: { index: number; seq: number } | null;
  /** A specific line to bring into view (e.g. clicking a review comment). */
  lineTarget?: { line: number; side: "additions" | "deletions"; seq: number } | null;
  /**
   * Line comments, on the new column only (the new file's lines, as in the
   * unified view); without them the diff takes none.
   */
  comments?: DiffComments;
};
