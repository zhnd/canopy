import type { RowActions } from "../../navigation";

export type Props = {
  worktree: string;
  sha: string;
  openPath: string | null;
  actions: RowActions;
};
