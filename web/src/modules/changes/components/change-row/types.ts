import type { Change } from "@/api";

export type ChangeRowProps = {
  change: Change;
  depth?: number;
  showDir?: boolean;
  selected: boolean;
  reviewed: boolean;
  touchedAt: number | undefined;
  onOpen: (change: Change) => void;
  onToggleReviewed: (path: string) => void;
};
