export type Props = {
  worktree: string;
  sha: string;
  /** Scroll to this file's diff. */
  focusPath: string | null;
};
