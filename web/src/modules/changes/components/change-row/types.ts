import type { Change } from "@/api";

export type ChangeRowProps = {
  change: Change;
  selected: boolean;
  touchedAt: number | undefined;
  onOpen: (change: Change) => void;
};
