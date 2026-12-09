"use client";

import { SectionPicker } from "../section-picker";
import type { Props } from "./types";

/** Top of the repository tab: the category picker, its count and extras, then the filter box. */
export function SectionHeader({ count, extra, filter }: Props) {
  return (
    <div className="sticky top-0 z-10 bg-island px-2.5 pb-2">
      <div className="flex h-8 items-center gap-1.5 text-[12.5px] text-muted-foreground">
        <SectionPicker />
        {count !== undefined && <span className="tabular-nums">{count}</span>}
        {extra && <span className="ml-auto">{extra}</span>}
      </div>
      {filter}
    </div>
  );
}
