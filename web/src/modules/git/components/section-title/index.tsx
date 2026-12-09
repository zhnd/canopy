"use client";

import { ChevronDown, ChevronRight } from "lucide-react";

import type { Props } from "./types";

export function SectionTitle({ label, count, open, onToggle, extra }: Props) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <div className="sticky top-0 z-10 flex items-center gap-1.5 bg-island px-3 py-1.5 text-[12.5px] font-bold text-muted-foreground">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex items-center gap-1.5 hover:text-foreground"
      >
        <Chevron className="size-3.5" />
        {label}
      </button>
      {count !== undefined && <span className="font-normal tabular-nums">{count}</span>}
      {extra && <span className="ml-auto font-normal">{extra}</span>}
    </div>
  );
}
