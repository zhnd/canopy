import type { GraphRow } from "../../graph";
import type { RowActions } from "../../navigation";

export type Props = {
  row: GraphRow;
  xs: number[];
  top: number;
  selected: boolean;
  onSelect: (sha: string) => void;
  actions: RowActions;
};
