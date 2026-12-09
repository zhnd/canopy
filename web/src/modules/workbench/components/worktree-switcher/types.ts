export type WorktreeSwitcherProps = {
  project: string;
  wt: string | null;
  onWorktree: (path: string) => void;
};
