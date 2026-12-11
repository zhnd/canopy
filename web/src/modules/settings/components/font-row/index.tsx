import { Check } from "lucide-react";
import { memo } from "react";

import { cn } from "@/lib/utils";

import type { FontRowProps } from "./types";

/** One choosable row of the font list: a font drawn in itself, or an action. */
export const FontRowItem = memo(function FontRowItem({ row, active, current, onHover, onPick }: FontRowProps) {
  const font = row.kind === "font" ? row : null;
  return (
    <button
      type="button"
      role="option"
      aria-selected={current}
      aria-disabled={font?.disabled}
      tabIndex={-1}
      onMouseMove={() => !active && onHover(row.key)}
      onClick={() => onPick(row)}
      className={cn(
        "flex h-[30px] w-full items-center gap-2 rounded-md px-2 text-left text-[13px]",
        active && "bg-accent text-accent-foreground",
        row.kind === "action" && "text-signal",
        font?.disabled && "cursor-default opacity-45",
      )}
    >
      <span className="min-w-0 flex-1 truncate" style={font ? { fontFamily: font.family } : undefined}>
        {row.label}
      </span>
      {font?.note && <span className="shrink-0 text-[11.5px] text-muted-foreground">{font.note}</span>}
      {current && <Check className="size-3.5 shrink-0" />}
    </button>
  );
});
