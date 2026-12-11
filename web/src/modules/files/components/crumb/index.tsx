"use client";

import { File as FileIcon, Folder } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import type { Props } from "./types";
import { useService } from "./use-service";

/** One breadcrumb segment with a VS Code-style picker of its folder's contents. */
export function Crumb(props: Props) {
  const { dir, label, current, last, onReveal, onOpen } = props;
  const { open, setOpen, children } = useService(props);
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "truncate rounded px-1 py-0.5 hover:bg-chrome-hover data-[state=open]:bg-chrome-active",
            last ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-64 overflow-y-auto">
        <DropdownMenuLabel className="truncate font-mono text-[11.5px] font-normal text-muted-foreground">
          {dir ? `${dir}/` : "./"}
        </DropdownMenuLabel>
        {children === null ? (
          <div className="px-2 py-1.5 text-xs text-muted-foreground">读取中…</div>
        ) : (
          children.map((c) => (
            <DropdownMenuItem
              key={c.path}
              onSelect={() => (c.isDir ? onReveal(c.path) : onOpen(c.path))}
              className={cn("gap-2 text-[13px]", c.path === current && "font-medium text-signal")}
            >
              {c.isDir ? (
                <Folder className="size-3.5 text-muted-foreground" />
              ) : (
                <FileIcon className="size-3.5 text-muted-foreground" />
              )}
              <span className="truncate">{c.name}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
