import { useQuery } from "@tanstack/react-query";
import { type KeyboardEvent, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { queries } from "@/api";
import { useOpenCommit } from "@/modules/git/navigation";
import { useIsGit, useOpenWorktree } from "@/modules/workbench/worktree";

import { useEditorStore } from "../../editor-store";
import { fuzzyFilter, splitLineSuffix } from "../../fuzzy";
import { useFileParams, useOpenFile } from "../../navigation";
import { useQuickOpenStore } from "../../quick-open-store";
import { type Command, filterCommands, useCommands } from "../../use-commands";

const EMPTY_RECENT: string[] = [];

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
  const changes = useQuery(queries.changes(worktree));
  const recent = useEditorStore((s) => s.byWorktree[worktree]?.recent ?? EMPTY_RECENT);
  const [input, setInput] = useState("");
  const deferred = useDeferredValue(input);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open || !initialQuery) return;
    setInput(initialQuery);
    // the box opens with its text selected: put the caret after the prefill, so typing goes after ">" or ":"
    const frame = requestAnimationFrame(() =>
      inputRef.current?.setSelectionRange(initialQuery.length, initialQuery.length),
    );
    return () => cancelAnimationFrame(frame);
  }, [open, initialQuery]);

  // Opened via ⌃G: bare digits mean a line, even if the ":" got typed over.
  const gotoMode = initialQuery === ":";
  const parse = (raw: string) => splitLineSuffix(gotoMode && /^\d+$/.test(raw.trim()) ? `:${raw.trim()}` : raw.trim());
  // ">" runs a command, "#" opens a commit by its id (VS Code, Tower's Quick Actions); a plain folder has no commits
  const git = useIsGit();
  const mode = input.startsWith(">") ? "command" : git && input.startsWith("#") ? "commit" : "file";
  const commands = useCommands();
  const commandHits = mode === "command" ? filterCommands(commands, input.slice(1)) : [];
  const commitId = mode === "commit" && /^[0-9a-f]{4,40}$/i.test(input.slice(1).trim()) ? input.slice(1).trim() : null;
  const openCommit = useOpenCommit();
  const runCommand = (c: Command) => {
    close(false);
    c.run();
  };
  const onOpenCommit = (sha: string) => {
    close(false);
    openCommit(sha);
  };
  const { query, line } = mode === "file" ? parse(deferred) : { query: "", line: null };
  const gotoLineOnly = query === "" && line !== null && currentPath !== null;
  // cmdk's own filter is far too slow for 30k entries: we rank, it renders
  const hits = useMemo(
    () => (paths.data && query ? fuzzyFilter(paths.data.paths, query, 60) : []),
    [paths.data, query],
  );

  // When the input is empty, show recently opened files first, then changed files.
  const recentChanged = useMemo(() => {
    if (query || !changes.data) return [];
    const seen = new Set(recent);
    return changes.data.filter((c) => c.kind !== "deleted" && !seen.has(c.path)).slice(0, 8);
  }, [query, changes.data, recent]);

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
    inputRef,
    mode,
    commandHits,
    runCommand,
    commitId,
    onOpenCommit,
    currentPath,
    open,
    onOpen,
    paths: paths.data,
    recent,
    recentChanged,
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
