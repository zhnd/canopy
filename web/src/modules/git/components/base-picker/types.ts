export type Props = {
  worktree: string;
  value: string | null;
  suggestions: string[];
  onChange: (ref: string) => void;
};
