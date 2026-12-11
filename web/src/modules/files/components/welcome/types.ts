import type { Change } from "@/api";

export type Props = {
  /** Undefined while `git status` is still loading. */
  changes: Change[] | undefined;
  recent: string[];
  onOpen: (path: string) => void;
  onOpenChange: (c: Change) => void;
};
