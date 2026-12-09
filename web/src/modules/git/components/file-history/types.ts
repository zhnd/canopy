export type Props = {
  worktree: string;
  path: string;
  range: { start: number; end: number } | null;
  onClearRange: () => void;
  selected: string | null;
  onOpen: (sha: string, path: string) => void;
  onOpenRevision: (sha: string, path: string) => void;
};
