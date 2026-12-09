export type LineBlameInfoProps = {
  worktree: string;
  path: string;
  line: number;
  onOpenCommit: (sha: string) => void;
};
