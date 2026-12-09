import type { ReactNode } from "react";

export type Props = {
  label: string;
  keys?: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
};
