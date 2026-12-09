export type WorktreeSwitcherProps = {
  project: string;
  wt: string | null;
  changeCount: number;
  onWorktree: (path: string) => void;
};
