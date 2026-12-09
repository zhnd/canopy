import type { FontRow } from "../font-list/types";

export type FontRowProps = {
  row: Exclude<FontRow, { kind: "heading" } | { kind: "note" }>;
  active: boolean;
  current: boolean;
  onHover: (key: string) => void;
  onPick: (row: FontRow) => void;
};
