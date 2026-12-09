import type { ReactNode } from "react";

export type Props = {
  count?: ReactNode;
  extra?: ReactNode;
  /** The filter box, for the categories it applies to. */
  filter?: ReactNode;
};
