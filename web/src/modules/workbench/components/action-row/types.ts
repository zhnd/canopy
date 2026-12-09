import type { ReactNode } from "react";

export type ActionRowProps = {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  children: ReactNode;
};
