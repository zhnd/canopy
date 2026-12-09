"use client";

import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";

import type { ListContextMenuProps } from "./types";
import { useService } from "./use-service";

/**
 * One context menu for a whole list, instead of one per row: rows only carry
 * `data-menu-key`, and the menu shows `items(key)` for the row right-clicked.
 * Each Radix menu costs a few dozen components; a list scrolls through
 * hundreds of rows.
 */
export function ListContextMenu({ children, items, className = "w-56" }: ListContextMenuProps) {
  const { key, onOpenChange, onContextMenu } = useService();
  return (
    <ContextMenu onOpenChange={onOpenChange}>
      <ContextMenuTrigger asChild onContextMenu={onContextMenu}>
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent className={className}>{key && items(key)}</ContextMenuContent>
    </ContextMenu>
  );
}
