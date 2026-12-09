import type { RowActions } from "../../navigation";

export type Props = {
  wt: string;
  sha: string;
  openPath: string | null;
  actions: RowActions;
};
