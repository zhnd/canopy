import type { ReactNode } from "react";

import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

export function MenuItem({ children, hint, onSelect }: { children: ReactNode; hint?: string; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-6 rounded-md px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent",
      )}
    >
      <span className="flex-1">{children}</span>
      {hint && <Kbd className="bg-transparent text-[11.5px]">{hint}</Kbd>}
    </button>
  );
}
