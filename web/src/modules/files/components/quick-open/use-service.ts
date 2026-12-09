import { useQuery } from "@tanstack/react-query";
import { type KeyboardEvent, useDeferredValue, useEffect, useMemo, useState } from "react";

import { queries } from "@/api";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { fuzzyFilter, splitLineSuffix } from "../../fuzzy";
import { useFileParams, useOpenFile } from "../../navigation";
import { useQuickOpenStore } from "../../quick-open-store";

export function useService() {
  const worktree = useOpenWorktree();
  const currentPath = useFileParams().path;
  const open = useQuickOpenStore((s) => s.open);
  const initialQuery = useQuickOpenStore((s) => s.prefill);
  const onOpenChange = useQuickOpenStore((s) => s.setOpen);
  const openFile = useOpenFile();
  const onOpen = (path: string, line: number | null) => {
    onOpenChange(false);
    openFile(path, line);
  };
  const paths = useQuery(queries.paths(worktree));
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

  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // ":42" must not depend on cmdk having highlighted the item yet
    if (e.key !== "Enter") return;
    const now = parse(input);
    if (now.query === "" && now.line !== null && currentPath) {
      e.preventDefault();
      onOpen(currentPath, now.line);
    }
  };

  return {
    currentPath,
    open,
    onOpen,
    paths: paths.data,
    input,
    setInput,
    query,
    line,
    gotoLineOnly,
    hits,
    close,
    onInputKeyDown,
  };
}
