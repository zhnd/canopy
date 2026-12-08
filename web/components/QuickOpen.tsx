"use client";

import { useQuery } from "@tanstack/react-query";
import { CornerDownLeft, FileCode2 } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import { api, keys } from "@/lib/api";
import { fuzzyFilter, splitLineSuffix } from "@/lib/fuzzy";

type Props = {
  open: boolean;
  /** Prefill, e.g. ":" for Go to Line (⌃G). */
  initialQuery?: string;
  wt: string;
  currentPath: string | null;
  onOpen: (path: string, line: number | null) => void;
  onOpenChange: (open: boolean) => void;
};

/** Cmd/Ctrl+P. Fuzzy file finder; `name:42` opens at a line, `:42` jumps in the current file. */
export function QuickOpen({ open, initialQuery, wt, currentPath, onOpen, onOpenChange }: Props) {
  const paths = useQuery({ queryKey: keys.paths(wt), queryFn: ({ signal }) => api.paths(wt, signal) });
  const [input, setInput] = useState("");
  const deferred = useDeferredValue(input);
  useEffect(() => {
    if (open && initialQuery) setInput(initialQuery);
  }, [open, initialQuery]);

  // Opened via ⌃G: bare digits mean a line, even if the ":" got typed over.
  const gotoMode = initialQuery === ":";
  const parse = (raw: string) => splitLineSuffix(gotoMode && /^\d+$/.test(raw.trim()) ? `:${raw.trim()}` : raw.trim());
  const { query, line } = parse(deferred);
  const gotoLineOnly = query === "" && line !== null && currentPath !== null;
  // cmdk's own filter is far too slow for 30k entries: we rank, it renders
  const hits = useMemo(
    () => (paths.data && query ? fuzzyFilter(paths.data.paths, query, 60) : []),
    [paths.data, query],
  );

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setInput("");
  };

  return (
    <CommandDialog open={open} onOpenChange={close} title="快速打开文件" description="按文件名查找" className="sm:max-w-2xl">
      <Command shouldFilter={false} loop>
        <CommandInput
          value={input}
          onValueChange={setInput}
          onKeyDown={(e) => {
            // ":42" must not depend on cmdk having highlighted the item yet
            if (e.key !== "Enter") return;
            const now = parse(input);
            if (now.query === "" && now.line !== null && currentPath) {
              e.preventDefault();
              onOpen(currentPath, now.line);
            }
          }}
          placeholder="按文件名查找　name:42 打开到行　:42 跳到当前文件的行" />
        <CommandList className="max-h-[min(60vh,28rem)]">
          {gotoLineOnly ? (
            <CommandGroup>
              <CommandItem value="goto-line" onSelect={() => onOpen(currentPath, line)}>
                <CornerDownLeft className="text-muted-foreground" />
                跳到第 {line} 行
                <span className="ml-auto truncate font-mono text-xs text-muted-foreground">{currentPath}</span>
              </CommandItem>
            </CommandGroup>
          ) : !paths.data ? (
            <div className="py-6 text-center text-sm text-muted-foreground">正在读取文件列表…</div>
          ) : !query ? (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
              输入文件名的一部分，比如 <span className="font-mono text-foreground">btn</span> 能找到 button.tsx
            </div>
          ) : (
            <>
              <CommandEmpty>没有匹配的文件</CommandEmpty>
              <CommandGroup heading={`${hits.length >= 60 ? "前 60 个" : hits.length + " 个"}匹配`}>
                {hits.map((h) => (
                  <CommandItem key={h.path} value={h.path} onSelect={() => onOpen(h.path, line)} className="gap-2.5">
                    <FileCode2 className="text-muted-foreground" />
                    <Highlighted path={h.path} positions={h.positions} />
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
        </CommandList>
        <div className="flex items-center gap-3 border-t px-3 py-2 text-[11.5px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
            选择
          </span>
          <span className="flex items-center gap-1">
            <Kbd>↵</Kbd>
            打开
          </span>
          <span className="flex items-center gap-1">
            <Kbd>esc</Kbd>
            关闭
          </span>
          <span className="ml-auto">{paths.data && `${paths.data.paths.length.toLocaleString()} 个文件`}</span>
        </div>
      </Command>
    </CommandDialog>
  );
}

function Highlighted({ path, positions }: { path: string; positions: number[] }) {
  const slash = path.lastIndexOf("/");
  const set = new Set(positions);
  const render = (from: number, to: number) => {
    const out = [];
    for (let i = from; i < to; i++) {
      out.push(
        set.has(i) ? (
          <span key={i} className="font-semibold text-signal">
            {path[i]}
          </span>
        ) : (
          path[i]
        ),
      );
    }
    return out;
  };
  return (
    <span className="flex min-w-0 flex-1 items-baseline gap-2">
      <span className="shrink-0">{render(slash + 1, path.length)}</span>
      {slash > 0 && (
        <span className="min-w-0 truncate font-mono text-[11.5px] text-muted-foreground">{render(0, slash)}</span>
      )}
    </span>
  );
}
