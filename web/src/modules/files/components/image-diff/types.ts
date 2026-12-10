export type Props = {
  worktree: string;
  /** The file in the worktree. */
  path: string;
  /** Its path at HEAD when it was renamed. */
  oldPath: string | null;
  /** Whether each side exists: an added file has no old side, a deleted one no new side. */
  hasOld: boolean;
  hasNew: boolean;
  /** Changes when the diff was read again, so the browser loads both images again. */
  version: number;
};

export type ImageDiffMode = "side" | "swipe" | "onion";

export type ImageSize = { w: number; h: number };
