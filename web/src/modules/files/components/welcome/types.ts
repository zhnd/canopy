import type { Change } from "@/api";

export type Props = {
  changes: Change[];
  recent: string[];
  onOpen: (path: string) => void;
  onOpenChange: (c: Change) => void;
};
