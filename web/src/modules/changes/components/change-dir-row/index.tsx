"use client";

import { ChevronDown, ChevronRight, Folder } from "lucide-react";
import { memo } from "react";

import type { ChangeDir, ChangeGroup } from "../../types";

type Props = {
  dir: ChangeDir;
  group: ChangeGroup;
  depth: number;
  open: boolean;
  onToggle: (group: ChangeGroup, path: string) => void;
};

/** One collapsible folder row in the Changes tree view. */
export const ChangeDirRow = memo(function ChangeDirRow({ dir, group, depth, open, onToggle }: Props) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <button
      type="button"
      onClick={() => onToggle(group, dir.path)}
      title={dir.path}
      style={{ paddingLeft: 8 + depth * 12 }}
      className="flex h-7 w-full items-center gap-1.5 rounded-md pr-2 text-left text-[13px] text-muted-foreground hover:bg-chrome-hover hover:text-foreground"
    >
      <Chevron className="size-3.5 shrink-0 opacity-70" />
      <Folder className="size-3.5 shrink-0 opacity-70" />
      <span className="truncate">{dir.name}</span>
    </button>
  );
});
