import type { RepoActions } from "../repo-pane/types";

export type Props = {
  wt: string;
  q: string;
  open: boolean;
  onToggle: () => void;
  actions: RepoActions;
};
