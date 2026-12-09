import type { ReactNode } from "react";

export type Props = {
  label: string;
  count?: ReactNode;
  open: boolean;
  onToggle: () => void;
  extra?: ReactNode;
};
