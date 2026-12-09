import type { RepoActions } from "../repo-pane/types";

export type Props = {
  worktree: string;
  q: string;
  open: boolean;
  onToggle: () => void;
  actions: RepoActions;
};
