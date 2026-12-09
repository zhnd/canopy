import type { ReactElement, ReactNode } from "react";

export type ListContextMenuProps = {
  /** The list element (gets the trigger behavior). */
  children: ReactElement;
  /** Menu items for a row's key, or null for no menu. */
  items: (key: string) => ReactNode | null;
  className?: string;
};
