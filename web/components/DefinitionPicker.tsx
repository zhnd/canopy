"use client";

import { Braces } from "lucide-react";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export type DefinitionCandidate = { path: string; line: number; text: string };

type Props = {
  name: string | null;
  candidates: DefinitionCandidate[] | null; // null = still searching
  onOpen: (path: string, line: number) => void;
  onClose: () => void;
};

/** Shown when Cmd/Ctrl+click finds zero or several candidate definitions. */
export function DefinitionPicker({ name, candidates, onOpen, onClose }: Props) {
  return (
    <CommandDialog
      open={name !== null}
      onOpenChange={(o) => !o && onClose()}
      title={`${name ?? ""} 的定义`}
      description="选择要跳转的定义"
      className="sm:max-w-2xl"
    >
      <Command shouldFilter={false} loop>
        <div className="flex items-center gap-2 border-b px-3 py-2.5">
          <Braces className="size-4 text-muted-foreground" />
          <span className="font-mono text-[13px]">{name}</span>
          <span className="text-xs text-muted-foreground">
            {candidates === null ? "查找定义中…" : `${candidates.length} 个可能的定义`}
          </span>
        </div>
        <CommandList className="max-h-[min(60vh,28rem)]">
          {candidates !== null && <CommandEmpty>没有找到定义</CommandEmpty>}
          {candidates && candidates.length > 0 && (
            <CommandGroup>
              {candidates.map((c) => (
                <CommandItem
                  key={`${c.path}:${c.line}`}
                  value={`${c.path}:${c.line}`}
                  onSelect={() => onOpen(c.path, c.line)}
                  className="flex-col items-stretch gap-0.5"
                >
                  <span className="flex items-baseline gap-2">
                    <span className="shrink-0">{c.path.split("/").pop()}</span>
                    <span className="min-w-0 truncate font-mono text-[11.5px] text-muted-foreground">
                      {c.path}:{c.line}
                    </span>
                  </span>
                  <code className="truncate font-mono text-[12px] text-foreground/70">{c.text.trim()}</code>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
