import type { ReactNode } from "react";

export type Props = {
  label: string;
  keys?: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
};
