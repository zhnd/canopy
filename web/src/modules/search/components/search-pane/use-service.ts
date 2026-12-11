import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { api, keys, type SearchOptions } from "@/api";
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

  const onToggle = (k: Flag) => onChange({ ...state, [k]: !state[k] });
  const onClearDir = () => onChange({ ...state, dir: null });

  return { worktree, onOpen, state, opts, q, result, onToggle, onClearDir };
}
