import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { api, keys, type SearchOptions } from "@/api";
import { useOpenFile } from "@/modules/files/navigation";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { type SearchState, updateSearch, useSearch } from "../../search-store";
import type { Flag } from "../search-toggle/types";

export function useService() {
  const wt = useOpenWorktree();
  const openFile = useOpenFile();
  const onOpen = (path: string, line: number) => openFile(path, line);
  // the query and options are kept per worktree, so they survive reloads
  const state = useSearch(wt, (s) => s);
  const onChange = (next: SearchState) => updateSearch(wt, next);
  // typing is debounced in QueryInput (only it re-renders per key); toggles apply at once

  const opts: SearchOptions = {
    regex: state.regex,
    case_sensitive: state.case_sensitive,
    whole_word: state.whole_word,
    dir: state.dir,
  };
  const q = state.q.trim();
  const result = useQuery({
    queryKey: keys.search(wt, q, opts),
    // an aborted request stops the server-side walk (see api::search)
    queryFn: ({ signal }) => api.search(wt, q, opts, signal),
    enabled: q.length > 0,
    placeholderData: keepPreviousData,
    retry: false,
  });

  const onToggle = (k: Flag) => onChange({ ...state, [k]: !state[k] });
  const onClearDir = () => onChange({ ...state, dir: null });

  return { wt, onOpen, state, opts, q, result, onToggle, onClearDir };
}
