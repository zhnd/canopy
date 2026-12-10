import type { Change } from "@/api";

export type ChangeRowProps = {
  change: Change;
  depth?: number;
  showDir?: boolean;
  selected: boolean;
  reviewed: boolean;
  /** Reviewed once, changed since. */
  stale: boolean;
  /** Review comments on the file. */
  comments: number;
  touchedAt: number | undefined;
  onOpen: (change: Change) => void;
  onToggleReviewed: (change: Change) => void;
};
