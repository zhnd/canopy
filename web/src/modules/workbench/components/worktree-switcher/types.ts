export type WorktreeSwitcherProps = {
  project: string;
  worktree: string | null;
  onWorktree: (path: string) => void;
};
