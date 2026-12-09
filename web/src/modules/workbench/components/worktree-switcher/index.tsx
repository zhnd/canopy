"use client";

import { ChevronsUpDown, GitBranch, Lock } from "lucide-react";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { WIDGET } from "../../constants";
import { worktreeLabel } from "./libs";
import type { WorktreeSwitcherProps } from "./types";
import { useService } from "./use-service";

export function WorktreeSwitcher(props: WorktreeSwitcherProps) {
  const { wt, changeCount } = props;
  const { open, setOpen, list, current, select } = useService(props);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={cn(WIDGET, "max-w-[24rem]")}>
          <GitBranch className="size-4 text-muted-foreground" />
          <span className="truncate">{current ? worktreeLabel(current) : "选择工作区"}</span>
          {changeCount > 0 && (
            <span
              className="rounded-full bg-git-mod/12 px-1.5 text-[11px] leading-[18px] text-git-mod tabular-nums"
              title={`${changeCount} 个文件有改动`}
            >
              {changeCount}
            </span>
          )}
          <ChevronsUpDown className="size-3 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[26rem] p-0">
        <Command>
          <CommandInput placeholder="查找分支或目录" />
          <CommandList>
            <CommandEmpty>没有匹配的工作区</CommandEmpty>
            <CommandGroup heading={`工作区（${list.length}）`}>
              {list.map((w) => (
                <CommandItem
                  key={w.path}
                  value={`${worktreeLabel(w)} ${w.path}`}
                  disabled={w.prunable}
                  onSelect={() => select(w.path)}
                  className="items-start"
                >
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      w.path === wt ? "bg-signal" : "bg-transparent",
                    )}
                    aria-hidden
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-1.5 font-mono text-[12.5px]">
                      <span className="truncate">{worktreeLabel(w)}</span>
                      {w.is_main && <span className="font-sans text-[11px] text-muted-foreground">主工作区</span>}
                      {w.locked && <Lock className="size-3 text-muted-foreground" aria-label="已锁定" />}
                    </span>
                    <span className="truncate font-mono text-[11px] text-muted-foreground" title={w.path}>
                      {w.path}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
