"use client";

import { type ReactElement, type ReactNode, useState } from "react";

import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";

/**
 * One context menu for a whole list, instead of one per row: rows only carry
 * `data-menu-key`, and the menu shows `items(key)` for the row right-clicked.
 * Each Radix menu costs a few dozen components; a list scrolls through
 * hundreds of rows.
 */
export function ListContextMenu({
  children,
  items,
  className = "w-56",
}: {
  /** The list element (gets the trigger behavior). */
  children: ReactElement;
  /** Menu items for a row's key, or null for no menu. */
  items: (key: string) => ReactNode | null;
  className?: string;
}) {
  const [key, setKey] = useState<string | null>(null);
  return (
    <ContextMenu onOpenChange={(open) => !open && setKey(null)}>
      <ContextMenuTrigger
        asChild
        onContextMenu={(e) => {
          const row = (e.target as HTMLElement).closest<HTMLElement>("[data-menu-key]");
          // outside a row: no menu at all (preventDefault also skips Radix's handler)
          if (!row?.dataset.menuKey) return e.preventDefault();
          setKey(row.dataset.menuKey);
        }}
      >
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent className={className}>{key && items(key)}</ContextMenuContent>
    </ContextMenu>
  );
}
