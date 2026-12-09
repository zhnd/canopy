import type { ReactNode } from "react";

import type { CommitFile } from "@/api";

export type Props = {
  f: CommitFile;
  depth: number;
  showDir: boolean;
  selected: boolean;
  onOpen: (f: CommitFile) => void;
  mark?: (f: CommitFile) => ReactNode;
};
