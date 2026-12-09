import { type MouseEvent, useState } from "react";

export function useService() {
  const [key, setKey] = useState<string | null>(null);
  const onOpenChange = (open: boolean) => !open && setKey(null);
  const onContextMenu = (e: MouseEvent) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>("[data-menu-key]");
    // outside a row: no menu at all (preventDefault also skips Radix's handler)
    if (!row?.dataset.menuKey) return e.preventDefault();
    setKey(row.dataset.menuKey);
  };
  return { key, onOpenChange, onContextMenu };
}
