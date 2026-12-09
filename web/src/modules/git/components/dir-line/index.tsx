"use client";

import { ChevronDown, ChevronRight, Folder } from "lucide-react";
import { memo } from "react";

import type { Props } from "./types";

export const DirLine = memo(function DirLine({ dir, depth, open, onToggle }: Props) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <button
      type="button"
      onClick={() => onToggle(dir.path)}
      className="flex h-7 w-full items-center gap-1.5 rounded-md pr-2 text-left text-[13px] text-muted-foreground hover:bg-chrome-hover hover:text-foreground"
      style={{ paddingLeft: 4 + depth * 12 }}
      title={dir.path}
    >
      <Chevron className="size-3.5 shrink-0" />
      <Folder className="size-3.5 shrink-0" />
      <span className="truncate">{dir.name}</span>
    </button>
  );
});
