import type { ReactNode } from "react";

import type { RepoActions } from "../repo-pane/types";

export type Props = {
  worktree: string;
  q: string;
  /** The filter box, shown in the header. */
  filter?: ReactNode;
  actions: RepoActions;
};
