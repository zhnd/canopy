import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { api, keys, type SearchOptions, type SearchResult } from "@/api";
import { useOpenFile } from "@/modules/files/navigation";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { type SearchState, updateSearch, useSearch } from "../../search-store";
import type { Flag } from "../search-toggle/types";

export function useService() {
  const worktree = useOpenWorktree();
  const openFile = useOpenFile();
  const onOpen = (path: string, line: number) => openFile(path, line);
  // the query and options are kept per worktree, so they survive reloads
  const state = useSearch(worktree, (s) => s);
  const onChange = (next: SearchState) => updateSearch(worktree, next);
  // typing is debounced in QueryInput (only it re-renders per key); toggles apply at once

  const opts: SearchOptions = {
    regex: state.regex,
    case_sensitive: state.case_sensitive,
    whole_word: state.whole_word,
    dir: state.dir,
  };
  const q = state.q.trim();
  const result = useQuery({
    queryKey: keys.search(worktree, q, opts),
    // an aborted query cancels the search, which stops the walk (`api.search`)
    queryFn: ({ signal }) => api.search(worktree, q, opts, signal),
    enabled: q.length > 0,
    placeholderData: keepPreviousData,
    retry: false,
  });

  const [pathFilterOpen, setPathFilterOpen] = useState(false);
  const [pathFilter, setPathFilter] = useState("");

  const onToggle = (k: Flag) => onChange({ ...state, [k]: !state[k] });
  const onClearDir = () => onChange({ ...state, dir: null });
  const togglePathFilter = () => {
    if (pathFilterOpen && pathFilter) setPathFilter("");
    setPathFilterOpen((v) => !v);
  };

  // Client-side path include/exclude filter (comma/space separated; prefix "!" to exclude)
  const filteredData = useMemo((): SearchResult | undefined => {
    const data = result.data;
    if (!data) return undefined;
    const tokens = pathFilter
      .split(/[,\s]+/)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 0) return data;
    const include = tokens.filter((t) => !t.startsWith("!"));
    const exclude = tokens.filter((t) => t.startsWith("!") && t.length > 1).map((t) => t.slice(1));
    const files = data.files.filter((f) => {
      const p = f.path.toLowerCase();
      if (include.length > 0 && !include.some((inc) => p.includes(inc))) return false;
      if (exclude.some((exc) => p.includes(exc))) return false;
      return true;
    });
    const total_matches = files.reduce((sum, f) => sum + f.matches.length, 0);
    return { ...data, files, total_matches };
  }, [result.data, pathFilter]);

  return {
    worktree,
    onOpen,
    state,
    opts,
    q,
    result,
    filteredData,
    pathFilterOpen,
    pathFilter,
    setPathFilter,
    togglePathFilter,
    onToggle,
    onClearDir,
  };
}
