import type { HTMLAttributes } from "react";

import type { CommitSummary } from "@/api";

export type Props = {
  commit: CommitSummary;
  note: string | null;
  selected: boolean;
  onClick: () => void;
} & HTMLAttributes<HTMLButtonElement>;
