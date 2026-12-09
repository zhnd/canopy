import type { Change, PathList } from "@/api";

import type { ExplorerActions } from "../file-tree-pane/types";

export type Props = {
  wt: string;
  list: PathList;
  changes: Change[] | undefined;
  selected: string | null;
  reveal: { dir: string; n: number } | null;
  collapse: number;
  actions: ExplorerActions;
};
