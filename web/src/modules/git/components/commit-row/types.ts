import type { GraphRow } from "../../graph";
import type { RowActions } from "../../navigation";

export type Props = {
  row: GraphRow;
  xs: number[];
  top: number;
  selected: boolean;
  /** Shared with the base branch, before the fork point: drawn faint. */
  dim?: boolean;
  /** Where the current branch forked from its base. */
  forkPoint?: boolean;
  onSelect: (sha: string) => void;
  actions: RowActions;
};
