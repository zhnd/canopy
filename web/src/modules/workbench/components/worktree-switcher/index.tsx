"use client";

import { Lock, Plus } from "lucide-react";

import type { Worktree } from "@/api";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { WIDGET } from "../../constants";
import { worktreeLabel } from "../../libs";
import { worktreeLocation } from "./libs";
import type { WorktreeSwitcherProps } from "./types";
import { useService } from "./use-service";

/** A small mark after the branch name; never shrinks, the name truncates first. */
const TAG = "shrink-0 rounded border px-1 font-sans text-[10.5px] leading-4 whitespace-nowrap text-muted-foreground";

/**
 * Every worktree of the project, to open one as a tab: the open ones first
 * (the shown one checked), then the others. Each row is the branch and,
 * below, where the worktree lives.
 */
export function WorktreeSwitcher(props: WorktreeSwitcherProps) {
  const { worktree } = props;
  const { open, setOpen, count, opened, others, mainPath, select } = useService(props);

  const row = (w: Worktree) => (
    <CommandItem
      key={w.path}
      value={`${worktreeLabel(w)} ${w.path}`}
      disabled={w.prunable}
      data-checked={w.path === worktree}
      onSelect={() => select(w.path)}
      className="gap-3 px-2.5 py-2"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className={cn("truncate font-mono text-[12.5px]", w.path === worktree && "font-semibold")}>
            {worktreeLabel(w)}
          </span>
          {w.is_main && <span className={TAG}>主</span>}
          {w.detached && !w.branch && <span className={TAG}>分离</span>}
          {w.locked && <Lock className="size-3 text-muted-foreground" aria-label="已锁定" />}
        </span>
        {/* cut from the left: the end of a path tells worktrees apart */}
        <span className="truncate text-left font-mono text-[11px] text-muted-foreground [direction:rtl]" title={w.path}>
          <bdi>{worktreeLocation(w, mainPath)}</bdi>
        </span>
      </div>
    </CommandItem>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={cn(WIDGET, "px-2")} aria-label="打开工作区" title="打开工作区">
          <Plus className="size-4 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[28rem] p-0">
        <Command>
          <CommandInput placeholder={`在 ${count} 个工作区中查找分支或目录`} />
          <CommandList className="max-h-[22rem]">
            <CommandEmpty>没有匹配的工作区</CommandEmpty>
            {opened.length > 0 && <CommandGroup heading="已打开">{opened.map(row)}</CommandGroup>}
            {others.length > 0 && <CommandGroup heading="其他工作区">{others.map(row)}</CommandGroup>}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
