import type { Dir } from "../changed-files/types";

export type Props = {
  dir: Dir;
  depth: number;
  open: boolean;
  onToggle: (path: string) => void;
};
